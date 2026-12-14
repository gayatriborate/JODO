import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, RefreshCw, XCircle, MessageSquareText } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import {
  getAdminEventProposals,
  reviewAdminEventProposal,
} from '../../services/auth';

export default function AdminEventApprovalsPanel() {
  const { t, intlLocale } = useLanguage();
  const [proposals, setProposals] = useState([]);
  const [feedback, setFeedback] = useState({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadProposals = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await getAdminEventProposals();
      setProposals(response.data?.data || []);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
        t('Unable to load event proposals for your assigned scope.')
      );
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadProposals();
  }, [loadProposals]);

  const handleReview = async (proposal, action) => {
    const note = String(feedback[proposal.id] || '').trim();
    if (action !== 'approved' && !note) {
      setError(t('Please add feedback before requesting changes or rejecting this proposal.'));
      return;
    }

    setBusyId(proposal.id);
    setError('');
    setNotice('');
    try {
      const response = await reviewAdminEventProposal(proposal.id, action, note);
      setNotice(response.data?.message || t('Event proposal review saved.'));
      setProposals((current) => current.filter((item) => item.id !== proposal.id));
      setFeedback((current) => {
        const next = { ...current };
        delete next[proposal.id];
        return next;
      });
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
        t('Unable to update this event proposal.')
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="mb-6 overflow-hidden rounded-2xl border border-saffron-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-saffron-100 bg-saffron-50/70 px-5 py-4">
        <div>
          <h3 className="font-bold text-navy-900">{t('Event Proposals Awaiting Review')}</h3>
          <p className="mt-1 text-xs text-navy-500">
            {t('Only proposals assigned to your role and geographic scope appear here.')}
          </p>
        </div>
        <button
          type="button"
          onClick={loadProposals}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-navy-200 bg-white px-3 py-2 text-xs font-semibold text-navy-700 hover:bg-navy-50 disabled:opacity-50"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          {t('Refresh')}
        </button>
      </div>

      {error && (
        <p role="alert" className="mx-5 mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="mx-5 mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
          {notice}
        </p>
      )}

      {loading ? (
        <p className="p-6 text-center text-sm text-navy-500">{t('Loading event proposals...')}</p>
      ) : proposals.length === 0 ? (
        <p className="p-6 text-center text-sm text-navy-500">
          {t('There are no event proposals awaiting review in your assigned scope.')}
        </p>
      ) : (
        <div className="divide-y divide-navy-100">
          {proposals.map((proposal) => (
            <article key={proposal.id} className="space-y-3 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h4 className="font-bold text-navy-900">{proposal.title}</h4>
                  <p className="mt-1 text-xs text-navy-500">
                    {t('Submitted by')} {proposal.creator?.name || t('Citizen')}
                    {proposal.creator?.email ? ` · ${proposal.creator.email}` : ''}
                  </p>
                  <p className="mt-1 text-xs text-navy-500">
                    {[proposal.community?.name, proposal.district, proposal.state, proposal.approval_scope]
                      .filter(Boolean)
                      .filter((value, index, values) => values.indexOf(value) === index)
                      .join(' · ')}
                  </p>
                </div>
                <span className="rounded-full bg-amber-100 px-3 py-1 text-[11px] font-bold text-amber-800">
                  {t(proposal.approval_status || 'Pending')}
                </span>
              </div>

              <div className="grid gap-2 text-xs text-navy-600 sm:grid-cols-2">
                <p>{t('Category')}: {proposal.category || t('Not specified')}</p>
                <p>{t('Venue')}: {proposal.venue || t('Not specified')}</p>
                <p>{t('Starts')}: {proposal.starts_at ? new Date(proposal.starts_at).toLocaleString(intlLocale) : t('Not specified')}</p>
                <p>{t('Submitted')}: {proposal.submitted_at ? new Date(proposal.submitted_at).toLocaleString(intlLocale) : t('Not specified')}</p>
              </div>

              <p className="whitespace-pre-wrap rounded-lg bg-navy-50 p-3 text-sm leading-relaxed text-navy-700">
                {proposal.description}
              </p>

              <label className="block text-xs font-semibold text-navy-700">
                {t('Review feedback (required for reject / request changes)')}
                <textarea
                  rows={2}
                  value={feedback[proposal.id] || ''}
                  onChange={(event) => setFeedback((current) => ({
                    ...current,
                    [proposal.id]: event.target.value,
                  }))}
                  className="input-field mt-1 resize-y"
                  placeholder={t('Write a clear reason or requested changes...')}
                />
              </label>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleReview(proposal, 'approved')}
                  disabled={busyId === proposal.id}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  <CheckCircle2 size={14} />
                  {busyId === proposal.id ? t('Saving...') : t('Approve & Publish')}
                </button>
                <button
                  type="button"
                  onClick={() => handleReview(proposal, 'changes_requested')}
                  disabled={busyId === proposal.id}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 px-3 py-2 text-xs font-bold text-amber-800 hover:bg-amber-50 disabled:opacity-50"
                >
                  <MessageSquareText size={14} />
                  {t('Request Changes')}
                </button>
                <button
                  type="button"
                  onClick={() => handleReview(proposal, 'rejected')}
                  disabled={busyId === proposal.id}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-50 disabled:opacity-50"
                >
                  <XCircle size={14} />
                  {t('Reject')}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
