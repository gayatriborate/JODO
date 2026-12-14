import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Save, X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { getAdminContactInfo, updateAdminContactInfo } from '../../services/auth';
import { EMPTY_CONTACT_INFO, normalizeContactInfoResponse } from '../../utils/contactInfo';

export default function AdminContactInfoPanel() {
  const navigate = useNavigate();
  const { t } = useLanguage();

  const [form, setForm] = useState(EMPTY_CONTACT_INFO);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    getAdminContactInfo()
      .then((response) => {
        if (active) {
          setForm(normalizeContactInfoResponse(response.data?.contact_info));
        }
      })
      .catch((requestError) => {
        if (!active) return;
        if (requestError.response?.status === 401) {
          navigate('/admin/login', { replace: true });
          return;
        }
        setError(requestError.response?.data?.message || t('Unable to load contact information.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [navigate, t]);

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setNotice('');
    if (fieldErrors[key]) {
      setFieldErrors((prev) => ({ ...prev, [key]: '' }));
    }
  };

  const addOtherSocial = () => {
    setForm((prev) => ({
      ...prev,
      other_social_urls: [...(prev.other_social_urls || []), { label: '', url: '' }],
    }));
    setNotice('');
  };

  const updateOtherSocial = (index, key, value) => {
    setForm((prev) => {
      const next = [...(prev.other_social_urls || [])];
      next[index] = { ...next[index], [key]: value };
      return { ...prev, other_social_urls: next };
    });
    setNotice('');
  };

  const removeOtherSocial = (index) => {
    setForm((prev) => ({
      ...prev,
      other_social_urls: (prev.other_social_urls || []).filter((_, i) => i !== index),
    }));
    setNotice('');
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    setFieldErrors({});

    const phoneValue = form.phone.trim();
const whatsappValue = form.whatsapp.trim();

const newFieldErrors = {};

if (phoneValue && !/^[0-9]{10}$/.test(phoneValue)) {
  newFieldErrors.phone = 'Contact phone number must be exactly 10 digits.';
}

if (
  whatsappValue &&
  !/^[0-9]{10}$/.test(whatsappValue) &&
  !/^https:\/\/wa\.me\/[1-9][0-9]{7,14}(?:\?.*)?$/i.test(whatsappValue)
) {
  newFieldErrors.whatsapp = 'Enter a 10-digit WhatsApp number or valid wa.me link.';
}

if (Object.keys(newFieldErrors).length > 0) {
  setFieldErrors(newFieldErrors);
  setSaving(false);
  return;
}

    const cleanedOtherSocials = (form.other_social_urls || [])
      .map((item) => ({
        label: (item.label || '').trim(),
        url: (item.url || '').trim(),
      }))
      .filter((item) => item.label || item.url);

    const payload = {
      official_email: form.official_email.trim() || null,
      phone: form.phone.trim() || null,
      whatsapp: form.whatsapp.trim() || null,
      office_address: form.office_address.trim() || null,
      website_url: form.website_url.trim() || null,
      working_hours: form.working_hours.trim() || null,
      google_maps_url: form.google_maps_url.trim() || null,
      instagram_url: form.instagram_url.trim() || null,
      facebook_url: form.facebook_url.trim() || null,
      youtube_url: form.youtube_url.trim() || null,
      linkedin_url: form.linkedin_url.trim() || null,
      twitter_url: form.twitter_url.trim() || null,
      other_social_urls: cleanedOtherSocials,
      privacy_policy: form.privacy_policy.trim() || null,
      terms_conditions: form.terms_conditions.trim() || null,
    };

    try {
      const response = await updateAdminContactInfo(payload);
      const savedInfo = normalizeContactInfoResponse(response.data?.contact_info);
      setForm(savedInfo);
      window.dispatchEvent(new CustomEvent('jodo:contact-info-updated', { detail: savedInfo }));
      setNotice(t(response.data?.message || 'Official contact information updated successfully.'));
    } catch (requestError) {
      if (requestError.response?.status === 401) {
        navigate('/admin/login', { replace: true });
        return;
      }
      const errors = requestError.response?.data?.errors;
      if (errors && typeof errors === 'object') {
        const mapped = {};
        Object.entries(errors).forEach(([key, messages]) => {
          const first = Array.isArray(messages) ? messages[0] : messages;
          if (first) mapped[key] = t(String(first));
        });
        setFieldErrors(mapped);
      }
      setError(requestError.response?.data?.message || t('Unable to update contact information.'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <p role="status" className="rounded-2xl border border-navy-100 bg-white p-8 text-sm text-navy-500">
        {t('Loading contact information...')}
      </p>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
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

      {/* Official Contact Details */}
      <div className="space-y-4 rounded-2xl border border-navy-100 bg-white p-5 shadow-sm">
        <div>
          <h3 className="text-base font-extrabold text-navy-900">
            {t('Official Contact Information')}
          </h3>
          <p className="mt-1 text-xs text-navy-500">
            {t('All fields are optional. Only filled fields are shown on the public Footer and Contact Us page.')}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-xs font-semibold text-navy-700">
            {t('Official Email Address')}
            <input
              type="email"
              value={form.official_email}
              onChange={(e) => updateField('official_email', e.target.value)}
              placeholder="contact@jodo.org"
              className="input-field mt-1"
            />
            {fieldErrors.official_email && (
              <span className="mt-1 block text-xs text-red-600">{fieldErrors.official_email}</span>
            )}
          </label>

          <label className="block text-xs font-semibold text-navy-700">
            {t('Contact Phone Number')}
            <input
  type="tel"
  value={form.phone}
  onChange={(e) => {
    const value = e.target.value;
    if (/^\d{0,10}$/.test(value)) {
      updateField('phone', value);
    }
  }}
  maxLength={10}
  inputMode="numeric"
  placeholder="Enter 10-digit mobile number"
  className="input-field mt-1"
/>
            {fieldErrors.phone && (
              <span className="mt-1 block text-xs text-red-600">{fieldErrors.phone}</span>
            )}
          </label>

          <label className="block text-xs font-semibold text-navy-700">
            {t('WhatsApp Number or Link')}
            <input
              type="text"
              value={form.whatsapp}
              onChange={(e) => updateField('whatsapp', e.target.value)}
              placeholder="+91 98765 43210 or https://wa.me/..."
              className="input-field mt-1"
            />
            {fieldErrors.whatsapp && (
              <span className="mt-1 block text-xs text-red-600">{fieldErrors.whatsapp}</span>
            )}
          </label>

          <label className="block text-xs font-semibold text-navy-700">
            {t('Office Working Hours')}
            <input
              type="text"
              value={form.working_hours}
              onChange={(e) => updateField('working_hours', e.target.value)}
              placeholder={t('Mon – Fri, 10:00 AM – 6:00 PM IST')}
              className="input-field mt-1"
            />
            {fieldErrors.working_hours && (
              <span className="mt-1 block text-xs text-red-600">{fieldErrors.working_hours}</span>
            )}
          </label>

          <label className="block text-xs font-semibold text-navy-700">
            {t('Website URL')}
            <input
              type="url"
              value={form.website_url}
              onChange={(e) => updateField('website_url', e.target.value)}
              placeholder="https://jodo.org"
              className="input-field mt-1"
            />
            {fieldErrors.website_url && (
              <span className="mt-1 block text-xs text-red-600">{fieldErrors.website_url}</span>
            )}
          </label>

          <label className="block text-xs font-semibold text-navy-700">
            {t('Google Maps Location URL')}
            <input
              type="url"
              value={form.google_maps_url}
              onChange={(e) => updateField('google_maps_url', e.target.value)}
              placeholder="https://maps.google.com/..."
              className="input-field mt-1"
            />
            {fieldErrors.google_maps_url && (
              <span className="mt-1 block text-xs text-red-600">{fieldErrors.google_maps_url}</span>
            )}
          </label>

          <label className="block text-xs font-semibold text-navy-700 sm:col-span-2">
            {t('Office Address')}
            <textarea
              rows={3}
              value={form.office_address}
              onChange={(e) => updateField('office_address', e.target.value)}
              placeholder={t('Enter complete office address')}
              className="input-field mt-1 resize-y"
            />
            {fieldErrors.office_address && (
              <span className="mt-1 block text-xs text-red-600">{fieldErrors.office_address}</span>
            )}
          </label>
        </div>
      </div>

      {/* Social Media Links */}
      <div className="space-y-4 rounded-2xl border border-navy-100 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold text-navy-900">
              {t('Social Media Links')}
            </h3>
            <p className="mt-1 text-xs text-navy-500">
              {t('Add only official URLs. Empty platforms are hidden publicly.')}
            </p>
          </div>
          <button
            type="button"
            onClick={addOtherSocial}
            className="inline-flex items-center gap-1 rounded-xl border border-navy-200 bg-warm-50 px-3 py-1.5 text-xs font-bold text-navy-800 hover:bg-navy-50 cursor-pointer"
          >
            <Plus size={14} /> {t('Add Other Social Link')}
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {[
            ['instagram_url', 'Instagram URL', 'https://instagram.com/...'],
            ['facebook_url', 'Facebook URL', 'https://facebook.com/...'],
            ['youtube_url', 'YouTube URL', 'https://youtube.com/...'],
            ['linkedin_url', 'LinkedIn URL', 'https://linkedin.com/...'],
            ['twitter_url', 'X / Twitter URL', 'https://x.com/...'],
          ].map(([key, label, placeholder]) => (
            <label key={key} className="block text-xs font-semibold text-navy-700">
              {t(label)}
              <input
                type="url"
                value={form[key]}
                onChange={(e) => updateField(key, e.target.value)}
                placeholder={placeholder}
                className="input-field mt-1"
              />
              {fieldErrors[key] && (
                <span className="mt-1 block text-xs text-red-600">{fieldErrors[key]}</span>
              )}
            </label>
          ))}
        </div>

        {Array.isArray(form.other_social_urls) && form.other_social_urls.length > 0 && (
          <div className="space-y-2 border-t border-navy-100 pt-4">
            <p className="text-xs font-bold text-navy-700">{t('Other Social Media Platforms')}</p>
            {form.other_social_urls.map((item, idx) => (
              <div key={`social-${idx}`} className="grid gap-2 sm:grid-cols-[12rem_minmax(0,1fr)_auto] items-center">
                <input
                  type="text"
                  value={item.label || ''}
                  onChange={(e) => updateOtherSocial(idx, 'label', e.target.value)}
                  placeholder={t('Platform name')}
                  className="input-field text-xs"
                />
                <input
                  type="url"
                  value={item.url || ''}
                  onChange={(e) => updateOtherSocial(idx, 'url', e.target.value)}
                  placeholder="https://..."
                  className="input-field text-xs"
                />
                <button
                  type="button"
                  onClick={() => removeOtherSocial(idx)}
                  aria-label={t('Remove')}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Legal Content (Configurable for Footer) */}
      <div className="space-y-4 rounded-2xl border border-navy-100 bg-white p-5 shadow-sm">
        <div>
          <h3 className="text-base font-extrabold text-navy-900">
            {t('Footer Legal Documents')}
          </h3>
          <p className="mt-1 text-xs text-navy-500">
            {t('Optional. Privacy Policy and Terms & Conditions links appear in the Footer only after content is configured here.')}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-xs font-semibold text-navy-700">
            {t('Privacy Policy')}
            <textarea
              rows={5}
              value={form.privacy_policy}
              onChange={(e) => updateField('privacy_policy', e.target.value)}
              placeholder={t('Enter Privacy Policy content...')}
              className="input-field mt-1 resize-y"
            />
          </label>

          <label className="block text-xs font-semibold text-navy-700">
            {t('Terms & Conditions')}
            <textarea
              rows={5}
              value={form.terms_conditions}
              onChange={(e) => updateField('terms_conditions', e.target.value)}
              placeholder={t('Enter Terms & Conditions content...')}
              className="input-field mt-1 resize-y"
            />
          </label>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-navy-800 disabled:opacity-60 cursor-pointer"
        >
          <Save size={16} />
          <span>{saving ? t('Saving...') : t('Save Contact Information')}</span>
        </button>
      </div>
    </form>
  );
}
