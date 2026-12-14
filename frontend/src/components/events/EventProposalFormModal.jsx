import { useEffect, useState } from 'react';
import { CalendarDays, Upload } from 'lucide-react';
import { Modal } from '../common';
import { useLanguage } from '../../context/LanguageContext';
import {
  getCommunities,
  getDistricts,
  getStates,
  submitEventProposal,
  updateEventProposal,
} from '../../services/userFeatures';

const toLocalDateTime = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
};

const emptyForm = {
  title: '',
  description: '',
  category: '',
  state_id: '',
  district_id: '',
  community_id: '',
  venue: '',
  starts_at: '',
  ends_at: '',
};

export default function EventProposalFormModal({
  isOpen,
  onClose,
  user,
  initialProposal = null,
  onSubmitted,
}) {
  const { t } = useLanguage();
  const [form, setForm] = useState(emptyForm);
  const [states, setStates] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [communities, setCommunities] = useState([]);
  const [image, setImage] = useState(null);
  const [imageName, setImageName] = useState('');
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    if (!isOpen) return undefined;
    let active = true;
    setLoadingOptions(true);
    Promise.all([getStates(), getCommunities({ per_page: 100 })])
      .then(([stateResponse, communityResponse]) => {
        if (!active) return;
        setStates(stateResponse.data?.data || []);
        setCommunities(communityResponse.data?.data || []);
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.response?.data?.message || t('Unable to load event locations.'));
        }
      })
      .finally(() => {
        if (active) setLoadingOptions(false);
      });

    const source = initialProposal || {};
    setForm({
      ...emptyForm,
      title: source.title || '',
      description: source.description || '',
      category: source.category || '',
      state_id: source.state_id ? String(source.state_id) : (!initialProposal && user?.profile?.state_id ? String(user.profile.state_id) : ''),
      district_id: source.district_id ? String(source.district_id) : (!initialProposal && user?.profile?.district_id ? String(user.profile.district_id) : ''),
      community_id: source.community_id ? String(source.community_id) : '',
      venue: source.venue || '',
      starts_at: toLocalDateTime(source.starts_at),
      ends_at: toLocalDateTime(source.ends_at),
    });
    setImage(null);
    setImageName('');
    setError('');
    setFieldErrors({});

    return () => {
      active = false;
    };
  }, [isOpen, initialProposal, user, t]);

  useEffect(() => {
    if (!isOpen || !form.state_id) {
      setDistricts([]);
      return undefined;
    }
    let active = true;
    getDistricts(form.state_id)
      .then(({ data }) => {
        if (active) setDistricts(data.data || []);
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || t('Unable to load districts.'));
      });
    return () => {
      active = false;
    };
  }, [isOpen, form.state_id, t]);

  const updateField = (field, value) => {
    setForm((current) => ({
      ...current,
      [field]: value,
      ...(field === 'state_id' ? { district_id: '', community_id: '' } : {}),
    }));
    setFieldErrors((current) => ({ ...current, [field]: '' }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setFieldErrors({});

    const payload = new FormData();
    Object.entries(form).forEach(([key, value]) => {
      payload.append(key, value || '');
    });
    if (image) payload.append('image', image);

    try {
      if (initialProposal?.id) {
        await updateEventProposal(initialProposal.id, payload);
      } else {
        await submitEventProposal(payload);
      }
      onSubmitted?.();
      onClose();
    } catch (requestError) {
      setError(requestError.response?.data?.message || t('Unable to submit event proposal.'));
      const errors = requestError.response?.data?.errors;
      if (errors && typeof errors === 'object') {
        const mapped = {};
        Object.entries(errors).forEach(([key, messages]) => {
          mapped[key] = Array.isArray(messages) ? messages[0] : String(messages);
        });
        setFieldErrors(mapped);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialProposal?.id ? t('Update Event Proposal') : t('Propose a New Event')}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="rounded-xl border border-saffron-100 bg-saffron-50/70 p-3 text-xs leading-relaxed text-navy-700">
          {t('Your event will remain private until the administrator responsible for its selected scope approves it.')}
        </div>

        {error && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}

        <label className="block text-sm font-semibold text-navy-700">
          {t('Event Title')} *
          <input
            required
            maxLength={255}
            value={form.title}
            onChange={(event) => updateField('title', event.target.value)}
            className="input-field mt-1"
          />
          {fieldErrors.title && <span className="mt-1 block text-xs text-red-600">{fieldErrors.title}</span>}
        </label>

        <label className="block text-sm font-semibold text-navy-700">
          {t('Description')} *
          <textarea
            required
            rows={4}
            maxLength={60000}
            value={form.description}
            onChange={(event) => updateField('description', event.target.value)}
            className="input-field mt-1 resize-y"
          />
          {fieldErrors.description && <span className="mt-1 block text-xs text-red-600">{fieldErrors.description}</span>}
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-semibold text-navy-700">
            {t('Category')}
            <select value={form.category} onChange={(event) => updateField('category', event.target.value)} className="input-field mt-1">
              <option value="">{t('Select category')}</option>
              {['Community', 'Education', 'Health', 'Environment', 'Social', 'Cultural', 'Political Awareness', 'Other'].map((item) => (
                <option key={item} value={item}>{t(item)}</option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-semibold text-navy-700">
            {t('Community (optional)')}
            <select
              value={form.community_id}
              onChange={(event) => {
                const selected = communities.find((item) => String(item.id) === event.target.value);
                setForm((current) => ({
                  ...current,
                  community_id: event.target.value,
                  ...(selected?.state_id ? { state_id: String(selected.state_id) } : {}),
                  district_id: selected?.district_id ? String(selected.district_id) : '',
                }));
              }}
              className="input-field mt-1"
              disabled={loadingOptions}
            >
              <option value="">{t('No community / General event')}</option>
              {communities.map((community) => (
                <option key={community.id} value={community.id}>{community.name}</option>
              ))}
            </select>
            <span className="mt-1 block text-[11px] font-normal text-navy-500">
              {t('You must be an active member of a selected community.')}
            </span>
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-semibold text-navy-700">
            {t('State / Scope')}
            <select value={form.state_id} onChange={(event) => updateField('state_id', event.target.value)} className="input-field mt-1">
              <option value="">{t('All India / National')}</option>
              {states.map((state) => <option key={state.id} value={state.id}>{state.name}</option>)}
            </select>
            {fieldErrors.state_id && <span className="mt-1 block text-xs text-red-600">{fieldErrors.state_id}</span>}
          </label>
          <label className="block text-sm font-semibold text-navy-700">
            {t('District (optional)')}
            <select
              value={form.district_id}
              onChange={(event) => updateField('district_id', event.target.value)}
              className="input-field mt-1"
              disabled={!form.state_id}
            >
              <option value="">{t('State-level event')}</option>
              {districts.map((district) => <option key={district.id} value={district.id}>{district.name}</option>)}
            </select>
            {fieldErrors.district_id && <span className="mt-1 block text-xs text-red-600">{fieldErrors.district_id}</span>}
          </label>
        </div>

        <label className="block text-sm font-semibold text-navy-700">
          {t('Venue / Address')}
          <input value={form.venue} onChange={(event) => updateField('venue', event.target.value)} className="input-field mt-1" maxLength={255} />
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-semibold text-navy-700">
            <span className="inline-flex items-center gap-1"><CalendarDays size={14} /> {t('Starts at')} *</span>
            <input required type="datetime-local" value={form.starts_at} onChange={(event) => updateField('starts_at', event.target.value)} className="input-field mt-1" />
            {fieldErrors.starts_at && <span className="mt-1 block text-xs text-red-600">{fieldErrors.starts_at}</span>}
          </label>
          <label className="block text-sm font-semibold text-navy-700">
            {t('Ends at')}
            <input type="datetime-local" min={form.starts_at || undefined} value={form.ends_at} onChange={(event) => updateField('ends_at', event.target.value)} className="input-field mt-1" />
            {fieldErrors.ends_at && <span className="mt-1 block text-xs text-red-600">{fieldErrors.ends_at}</span>}
          </label>
        </div>

        <label className="block text-sm font-semibold text-navy-700">
          <span className="inline-flex items-center gap-1"><Upload size={14} /> {t('Event Image (optional)')}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="input-field mt-1"
            onChange={(event) => {
              const file = event.target.files?.[0] || null;
              if (file && file.size > 5 * 1024 * 1024) {
                setError(t('Image size must be 5 MB or less.'));
                event.target.value = '';
                return;
              }
              setImage(file);
              setImageName(file?.name || '');
              setError('');
            }}
          />
          <span className="mt-1 block text-[11px] font-normal text-navy-500">
            {imageName || t('JPG, PNG or WEBP · Maximum 5 MB')}
          </span>
        </label>

        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <button type="button" onClick={onClose} className="flex-1 rounded-xl border border-navy-200 px-4 py-3 text-sm font-bold text-navy-700 hover:bg-navy-50">
            {t('Cancel')}
          </button>
          <button type="submit" disabled={saving} className="flex-1 rounded-xl bg-navy-900 px-4 py-3 text-sm font-bold text-white hover:bg-navy-800 disabled:opacity-50">
            {saving ? t('Submitting...') : initialProposal?.id ? t('Resubmit for Approval') : t('Submit for Approval')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
