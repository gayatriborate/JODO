import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Eye,
  Mail,
  MailOpen,
  Phone,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { Modal } from '../common';
import { useLanguage } from '../../context/LanguageContext';
import {
  deleteAdminContactMessage,
  getAdminContactMessages,
  markAdminContactMessageRead,
  updateAdminContactMessageStatus,
} from '../../services/auth';

const STATUS_BADGE_MAP = {
  new: 'bg-saffron-100 text-saffron-800 border-saffron-200',
  in_progress: 'bg-sky-100 text-sky-800 border-sky-200',
  resolved: 'bg-emerald-100 text-emerald-800 border-emerald-200',
};

const STATUS_LABELS = {
  new: 'New',
  in_progress: 'In Progress',
  resolved: 'Resolved',
};

export default function AdminContactMessagesPanel() {
  const navigate = useNavigate();
  const { t, intlLocale } = useLanguage();

  const [messages, setMessages] = useState([]);
  const [counts, setCounts] = useState({ total: 0, unread: 0, new: 0, in_progress: 0, resolved: 0 });
  const [statusFilter, setStatusFilter] = useState('all');
  const [readFilter, setReadFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [selectedMessage, setSelectedMessage] = useState(null);
  const [actionBusyId, setActionBusyId] = useState(null);

  const loadMessages = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { per_page: 30 };
      if (statusFilter !== 'all') params.status = statusFilter;
      if (readFilter !== 'all') params.is_read = readFilter;
      if (search.trim()) params.search = search.trim();

      const response = await getAdminContactMessages(params);
      setMessages(response.data?.data || []);
      if (response.data?.counts) {
        setCounts(response.data.counts);
      }
    } catch (requestError) {
      if (requestError.response?.status === 401) {
        navigate('/admin/login', { replace: true });
        return;
      }
      setError(requestError.response?.data?.message || t('Unable to load contact messages.'));
    } finally {
      setLoading(false);
    }
  }, [navigate, readFilter, search, statusFilter, t]);

  useEffect(() => {
    void loadMessages();
  }, [loadMessages]);

  const handleToggleRead = async (msg, nextRead) => {
    setActionBusyId(msg.id);
    setError('');
    try {
      const response = await markAdminContactMessageRead(msg.id, nextRead);
      const updated = response.data?.contact_message;
      if (updated) {
        setMessages((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
        if (selectedMessage?.id === updated.id) {
          setSelectedMessage(updated);
        }
        setCounts((prev) => ({
          ...prev,
          unread: Math.max(0, prev.unread + (nextRead ? -1 : 1)),
        }));
      }
    } catch (requestError) {
      setError(requestError.response?.data?.message || t('Unable to update message read status.'));
    } finally {
      setActionBusyId(null);
    }
  };

  const handleOpenDetail = (msg) => {
    setSelectedMessage(msg);
    if (!msg.is_read) {
      void handleToggleRead(msg, true);
    }
  };

  const handleStatusChange = async (msg, nextStatus) => {
    setActionBusyId(msg.id);
    setError('');
    setNotice('');
    try {
      const response = await updateAdminContactMessageStatus(msg.id, nextStatus);
      const updated = response.data?.contact_message;
      if (updated) {
        setMessages((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
        if (selectedMessage?.id === updated.id) {
          setSelectedMessage(updated);
        }
        setNotice(t('Contact message status updated.'));
        void loadMessages();
      }
    } catch (requestError) {
      setError(requestError.response?.data?.message || t('Unable to update contact message status.'));
    } finally {
      setActionBusyId(null);
    }
  };

  const handleDelete = async (msg) => {
    if (!window.confirm(t('Are you sure you want to delete this contact message?'))) {
      return;
    }

    setActionBusyId(msg.id);
    setError('');
    setNotice('');
    try {
      await deleteAdminContactMessage(msg.id);
      if (selectedMessage?.id === msg.id) {
        setSelectedMessage(null);
      }
      setNotice(t('Contact message deleted successfully.'));
      void loadMessages();
    } catch (requestError) {
      setError(requestError.response?.data?.message || t('Unable to delete contact message.'));
    } finally {
      setActionBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Counts Row */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: t('Total Messages'), value: counts.total },
          { label: t('Unread'), value: counts.unread },
          { label: t('New'), value: counts.new },
          { label: t('In Progress'), value: counts.in_progress },
          { label: t('Resolved'), value: counts.resolved },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-navy-100 bg-white px-4 py-3 shadow-xs"
          >
            <p className="text-[11px] font-semibold uppercase tracking-wide text-navy-400">
              {stat.label}
            </p>
            <p className="mt-1 text-xl font-extrabold text-navy-900 tabular-nums">
              {Number(stat.value || 0).toLocaleString(intlLocale)}
            </p>
          </div>
        ))}
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-navy-100 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('Search name, email, or subject...')}
            className="input-field pl-9 text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label={t('Filter by status')}
            className="input-field text-xs py-2"
          >
            <option value="all">{t('All Statuses')}</option>
            <option value="new">{t('New')}</option>
            <option value="in_progress">{t('In Progress')}</option>
            <option value="resolved">{t('Resolved')}</option>
          </select>

          <select
            value={readFilter}
            onChange={(e) => setReadFilter(e.target.value)}
            aria-label={t('Filter by read status')}
            className="input-field text-xs py-2"
          >
            <option value="all">{t('All Messages')}</option>
            <option value="0">{t('Unread Only')}</option>
            <option value="1">{t('Read Only')}</option>
          </select>

          <button
            type="button"
            onClick={() => void loadMessages()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-navy-200 bg-warm-50 px-3 py-2 text-xs font-semibold text-navy-700 hover:bg-navy-50 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{t('Refresh')}</span>
          </button>
        </div>
      </div>

      {notice && (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-700">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-700">
          {error}
        </p>
      )}

      {/* Messages List */}
      <div className="overflow-hidden rounded-2xl border border-navy-100 bg-white shadow-sm">
        {loading ? (
          <p className="p-8 text-center text-sm text-navy-500">{t('Loading contact messages...')}</p>
        ) : messages.length === 0 ? (
          <p className="p-8 text-center text-sm text-navy-500">
            {t('No contact messages match the selected filters.')}
          </p>
        ) : (
          <div className="divide-y divide-navy-100">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between transition-colors hover:bg-warm-50/70 ${
                  !msg.is_read ? 'bg-saffron-50/30' : ''
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {!msg.is_read && (
                      <span
                        title={t('Unread')}
                        className="h-2 w-2 shrink-0 rounded-full bg-saffron-600"
                      />
                    )}
                    <p className={`truncate text-sm ${!msg.is_read ? 'font-extrabold text-navy-900' : 'font-semibold text-navy-800'}`}>
                      {msg.subject}
                    </p>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${
                        STATUS_BADGE_MAP[msg.status] || STATUS_BADGE_MAP.new
                      }`}
                    >
                      {t(STATUS_LABELS[msg.status] || 'New')}
                    </span>
                  </div>

                  <p className="mt-1 text-xs text-navy-600 line-clamp-1">{msg.message}</p>

                  <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-navy-500">
                    <span className="font-semibold text-navy-700">{msg.name}</span>
                    <span>{msg.email}</span>
                    {msg.phone && <span>{msg.phone}</span>}
                    <span>{new Date(msg.created_at).toLocaleString(intlLocale)}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleOpenDetail(msg)}
                    className="inline-flex items-center gap-1 rounded-lg border border-navy-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-navy-800 hover:bg-navy-50 cursor-pointer"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>{t('View')}</span>
                  </button>

                  <button
                    type="button"
                    disabled={actionBusyId === msg.id}
                    onClick={() => void handleToggleRead(msg, !msg.is_read)}
                    title={msg.is_read ? t('Mark as unread') : t('Mark as read')}
                    className="inline-flex items-center gap-1 rounded-lg border border-navy-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-navy-700 hover:bg-warm-50 disabled:opacity-50 cursor-pointer"
                  >
                    {msg.is_read ? <Mail className="h-3.5 w-3.5" /> : <MailOpen className="h-3.5 w-3.5" />}
                  </button>

                  <button
                    type="button"
                    disabled={actionBusyId === msg.id}
                    onClick={() => void handleDelete(msg)}
                    title={t('Delete')}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Full Message Detail Modal */}
      <Modal
        isOpen={Boolean(selectedMessage)}
        onClose={() => setSelectedMessage(null)}
        title={selectedMessage?.subject || t('Contact Message')}
      >
        {selectedMessage && (
          <div className="space-y-4">
            <div className="rounded-xl border border-navy-100 bg-warm-50/70 p-4 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-bold text-navy-900">{selectedMessage.name}</span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                    STATUS_BADGE_MAP[selectedMessage.status] || STATUS_BADGE_MAP.new
                  }`}
                >
                  {t(STATUS_LABELS[selectedMessage.status] || 'New')}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-navy-600">
                <span className="inline-flex items-center gap-1">
                  <Mail className="h-3.5 w-3.5 text-saffron-600" />
                  {selectedMessage.email}
                </span>
                {selectedMessage.phone && (
                  <span className="inline-flex items-center gap-1">
                    <Phone className="h-3.5 w-3.5 text-saffron-600" />
                    {selectedMessage.phone}
                  </span>
                )}
              </div>

              <p className="text-[11px] text-navy-400">
                {t('Submitted {datetime}', {
                  datetime: new Date(selectedMessage.created_at).toLocaleString(intlLocale),
                })}
              </p>
            </div>

            <div className="rounded-xl border border-navy-100 bg-white p-4">
              <p className="whitespace-pre-line text-sm leading-relaxed text-navy-800">
                {selectedMessage.message}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-navy-100 pt-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {['new', 'in_progress', 'resolved'].map((statusValue) => (
                  <button
                    key={statusValue}
                    type="button"
                    disabled={actionBusyId === selectedMessage.id || selectedMessage.status === statusValue}
                    onClick={() => void handleStatusChange(selectedMessage, statusValue)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                      selectedMessage.status === statusValue
                        ? 'bg-navy-900 text-white'
                        : 'border border-navy-200 bg-white text-navy-700 hover:bg-warm-50'
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{t(STATUS_LABELS[statusValue])}</span>
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={`mailto:${selectedMessage.email}?subject=${encodeURIComponent(`Re: ${selectedMessage.subject}`)}`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-saffron-500 px-3 py-1.5 text-xs font-bold text-navy-950 hover:bg-saffron-400"
                >
                  <Mail className="h-3.5 w-3.5" />
                  <span>{t('Reply via Email')}</span>
                </a>
                <button
                  type="button"
                  disabled={actionBusyId === selectedMessage.id}
                  onClick={() => void handleDelete(selectedMessage)}
                  className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{t('Delete')}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
