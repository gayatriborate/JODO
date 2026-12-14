import { useState } from 'react';
import { Modal } from './index';
import { createAdminReport } from '../../services/auth';
import { useLanguage } from '../../context/LanguageContext';

const initialForm = {
  title: '',
  description: '',
  scope: 'national',
  methodology: '',
  data_sources: '',
  status: 'draft',
  file: null,
};

export default function AdminReportForm({ isOpen, onClose, onSaved }) {
  const { t } = useLanguage();
  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const change = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');

    try {
      const data = new FormData();

      data.append('title', form.title.trim());
      data.append('description', form.description);
      data.append('scope', form.scope);
      data.append('methodology', form.methodology);
      data.append('data_sources', form.data_sources);
      data.append('status', form.status);

      if (form.file) {
        data.append('file', form.file);
      }

      await createAdminReport(data);

      setForm(initialForm);
      onSaved?.();
      onClose();
    } catch (err) {
      const validationErrors = err.response?.data?.errors;
      const firstError = validationErrors
        ? Object.values(validationErrors).flat()[0]
        : null;

      setError(
        firstError ||
        err.response?.data?.message ||
        t('Unable to create report. Please try again.')
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('Create New Report')}
    >
      <form onSubmit={handleSubmit} className="space-y-4">

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          >
            {t(error)}
          </div>
        )}

        <label className="block text-sm font-semibold text-navy-700">
          {t('Report Title *')}
          <input
            required
            maxLength={255}
            value={form.title}
            onChange={(e) => change('title', e.target.value)}
            placeholder={t('Enter report title')}
            className="input-field mt-2"
          />
        </label>

        <label className="block text-sm font-semibold text-navy-700">
          {t('Description')}
          <textarea
            rows={3}
            value={form.description}
            onChange={(e) => change('description', e.target.value)}
            placeholder={t('Brief report description')}
            className="input-field mt-2 resize-y"
          />
        </label>

        <label className="block text-sm font-semibold text-navy-700">
          {t('Report Scope *')}
          <select
            required
            value={form.scope}
            onChange={(e) => change('scope', e.target.value)}
            className="input-field mt-2"
          >
            <option value="national">{t('National')}</option>
            <option value="state">{t('State')}</option>
            <option value="district">{t('District')}</option>
          </select>
        </label>

        <label className="block text-sm font-semibold text-navy-700">
          {t('Methodology')}
          <textarea
            rows={4}
            value={form.methodology}
            onChange={(e) => change('methodology', e.target.value)}
            placeholder={t('Explain how this report was prepared')}
            className="input-field mt-2 resize-y"
          />
        </label>

        <label className="block text-sm font-semibold text-navy-700">
          {t('Data Sources')}
          <textarea
            rows={3}
            value={form.data_sources}
            onChange={(e) => change('data_sources', e.target.value)}
            placeholder={t('Mention sources used for this report')}
            className="input-field mt-2 resize-y"
          />
        </label>

        <label className="block text-sm font-semibold text-navy-700">
          {t('Upload Report PDF')}
          <input
            type="file"
            accept=".pdf,application/pdf"
            onChange={(e) => {
              const file = e.target.files?.[0] || null;

              if (file && file.type !== 'application/pdf') {
                setError(t('Only PDF files are allowed.'));
                e.target.value = '';
                change('file', null);
                return;
              }

              if (file && file.size > 10 * 1024 * 1024) {
                setError(t('PDF size must be 10 MB or less.'));
                e.target.value = '';
                change('file', null);
                return;
              }

              setError('');
              change('file', file);
            }}
            className="input-field mt-2"
          />
          <span className="mt-1 block text-xs font-normal text-navy-400">
            {t('PDF only. Maximum size: 10 MB.')}
          </span>
        </label>

        <label className="block text-sm font-semibold text-navy-700">
          {t('Initial Status *')}
          <select
            value={form.status}
            onChange={(e) => change('status', e.target.value)}
            className="input-field mt-2"
          >
            <option value="draft">{t('Save as Draft')}</option>
            <option value="published">{t('Publish')}</option>
          </select>
        </label>

        <div className="flex flex-col-reverse gap-3 border-t border-navy-100 pt-4 sm:flex-row">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="flex-1 rounded-xl border border-navy-200 px-4 py-3 text-sm font-bold text-navy-700 hover:bg-navy-50"
          >
            {t('Cancel')}
          </button>

          <button
            type="submit"
            disabled={saving}
            className="flex-1 rounded-xl bg-navy-900 px-4 py-3 text-sm font-bold text-white hover:bg-navy-800 disabled:opacity-50"
          >
            {saving ? t('Saving...') : form.status === 'published' ? t('Create & Publish') : t('Save as Draft')}
          </button>
        </div>
      </form>
    </Modal>
  );
}