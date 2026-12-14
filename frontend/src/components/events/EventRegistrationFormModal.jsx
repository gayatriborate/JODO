import { useEffect, useState } from 'react';
import { Modal } from '../common';
import { useLanguage } from '../../context/LanguageContext';
import { registerForEvent } from '../../services/userFeatures';

export default function EventRegistrationFormModal({
  isOpen,
  onClose,
  event,
  user,
  onSuccess,
}) {
  const { t, intlLocale } = useLanguage();
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    mobile: '',
    city: '',
    notes: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setForm({
      full_name: user?.name || '',
      email: user?.email || '',
      mobile: user?.mobile || '',
      city: user?.profile?.city || '',
      notes: '',
    });
    setError('');
  }, [isOpen, user, event?.id]);

  const handleSubmit = async (submitEvent) => {
    submitEvent.preventDefault();
    if (!event) return;

    setSaving(true);
    setError('');
    try {
      await registerForEvent(event.id, {
        full_name: form.full_name.trim(),
        email: form.email.trim(),
        mobile: form.mobile.trim(),
        city: form.city.trim() || null,
        notes: form.notes.trim() || null,
      });
      onSuccess?.(event);
      onClose();
    } catch (requestError) {
      setError(requestError.response?.data?.message || t('Unable to register for this event.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t('Event Registration')}>
      {event && (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="rounded-xl bg-navy-50 p-3">
            <p className="font-bold text-navy-900">{event.title}</p>
            {event.starts_at && (
              <p className="mt-1 text-xs text-navy-500">
                {new Date(event.starts_at).toLocaleString(intlLocale)}
              </p>
            )}
          </div>

          {error && (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}

          <label className="block text-sm font-semibold text-navy-700">
            {t('Full Name')} *
            <input required maxLength={255} value={form.full_name} onChange={(inputEvent) => setForm((current) => ({ ...current, full_name: inputEvent.target.value }))} className="input-field mt-1" />
          </label>

          <label className="block text-sm font-semibold text-navy-700">
            {t('Email Address')} *
            <input required type="email" maxLength={255} value={form.email} onChange={(inputEvent) => setForm((current) => ({ ...current, email: inputEvent.target.value }))} className="input-field mt-1" />
          </label>

          <label className="block text-sm font-semibold text-navy-700">
            {t('Mobile Number (10 digits)')} *
            <input
              required
              type="tel"
              inputMode="numeric"
              pattern="[0-9]{10}"
              maxLength={10}
              value={form.mobile}
              onChange={(inputEvent) => {
                const value = inputEvent.target.value;
                if (/^\d{0,10}$/.test(value)) {
                  setForm((current) => ({ ...current, mobile: value }));
                }
              }}
              className="input-field mt-1"
            />
          </label>

          <label className="block text-sm font-semibold text-navy-700">
            {t('City (optional)')}
            <input maxLength={150} value={form.city} onChange={(inputEvent) => setForm((current) => ({ ...current, city: inputEvent.target.value }))} className="input-field mt-1" />
          </label>

          <label className="block text-sm font-semibold text-navy-700">
            {t('Additional Notes (optional)')}
            <textarea rows={3} maxLength={2000} value={form.notes} onChange={(inputEvent) => setForm((current) => ({ ...current, notes: inputEvent.target.value }))} className="input-field mt-1 resize-y" />
          </label>

          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <button type="button" onClick={onClose} className="flex-1 rounded-xl border border-navy-200 px-4 py-3 text-sm font-bold text-navy-700 hover:bg-navy-50">
              {t('Cancel')}
            </button>
            <button type="submit" disabled={saving} className="flex-1 rounded-xl bg-orange-500 px-4 py-3 text-sm font-bold text-navy-950 hover:bg-orange-400 disabled:opacity-50">
              {saving ? t('Submitting...') : t('Confirm Registration')}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
