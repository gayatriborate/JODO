
import { useCallback, useEffect, useState } from 'react';

import {
  getAdminCommunityAnnouncements,
  createAdminCommunityAnnouncement,
  updateAdminCommunityAnnouncement,
  updateAdminCommunityAnnouncementStatus,
  updateAdminCommunityAnnouncementPin,
  deleteAdminCommunityAnnouncement,
} from '../../services/auth';
import { resolveMediaUrl } from '../../services/userFeatures';
import { useLanguage } from '../../context/LanguageContext';

const MAX_ANNOUNCEMENT_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_ANNOUNCEMENT_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const ALLOWED_ANNOUNCEMENT_IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp'];

function validateAnnouncementImageFile(file) {
  if (!file) return '';

  const fileType = (file.type || '').toLowerCase();
  const fileName = (file.name || '').toLowerCase();
  const extension = fileName.includes('.') ? fileName.split('.').pop() : '';

  const hasValidType = ALLOWED_ANNOUNCEMENT_IMAGE_TYPES.includes(fileType);
  const hasValidExtension = ALLOWED_ANNOUNCEMENT_IMAGE_EXTENSIONS.includes(extension);

  if (!hasValidType && !(fileType === '' && hasValidExtension)) {
    return 'Unsupported image format. Please upload JPG, PNG, or WEBP.';
  }

  if (file.size > MAX_ANNOUNCEMENT_IMAGE_BYTES) {
    return 'Image size exceeds 5 MB. Please upload a smaller image.';
  }

  return '';
}

function getAnnouncementUploadErrorMessage(err, hasImage) {
  if (err?.response?.status === 413) {
    return 'Image size exceeds 5 MB. Please upload a smaller image.';
  }

  const imageError = err?.response?.data?.errors?.image?.[0];
  if (imageError) {
    if (imageError === 'The image failed to upload.') {
      return 'Image upload failed. Please try again.';
    }
    return imageError;
  }

  const message = err?.response?.data?.message;
  if (message) {
    if (message === 'The image failed to upload.') {
      return 'Image upload failed. Please try again.';
    }
    return message;
  }

  return hasImage ? 'Image upload failed. Please try again.' : 'Unable to save announcement.';
}

import {
  Megaphone,
  Pin,
  Pencil,
  Trash2,
  Plus,
  FileText,
  Loader2,
  X,
} from 'lucide-react';

export default function CommunityAnnouncementManager({ communityId }) {
  const { t, intlLocale } = useLanguage();
  const [canManage, setCanManage] = useState(false);

  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [actionId, setActionId] = useState(null);

  const [form, setForm] = useState({
    title: '',
    description: '',
    image: null,
    attachment: null,
  });

  // Load announcements using the correct authentication.
  const loadAnnouncements = useCallback(async () => {
    if (!communityId) return;

    try {
      setLoading(true);
      setError('');

      const response = await getAdminCommunityAnnouncements(communityId);

      const records =
        response.data?.data ||
        response.data?.announcements ||
        [];

      setCanManage(Boolean(response.data?.can_manage));
      setAnnouncements(Array.isArray(records) ? records : []);
    } catch (err) {
      setError(
        t(err.response?.data?.message || 'Unable to load announcements.')
      );
    } finally {
      setLoading(false);
    }
  }, [communityId]);

  useEffect(() => {
    loadAnnouncements();
  }, [loadAnnouncements]);

  // Reset form.
  const resetForm = () => {
    setForm({
      title: '',
      description: '',
      image: null,
      attachment: null,
    });

    setEditingId(null);
    setShowForm(false);
  };

  // Create or update announcement.
  const handleSubmit = async (e, requestedStatus = 'draft') => {
    e.preventDefault();

    if (!form.title.trim() || !form.description.trim()) {
      setError(t('Please enter title and description.'));
      return;
    }

    if (form.image) {
      const imageValidationError = validateAnnouncementImageFile(form.image);
      if (imageValidationError) {
        setError(t(imageValidationError));
        return;
      }
    }

    try {
      setSaving(true);
      setError('');

      const data = new FormData();

      data.append('title', form.title.trim());
      data.append('description', form.description.trim());
      if (!editingId) {
        data.append('status', requestedStatus);
      }

      if (form.image) {
        data.append('image', form.image);
      }

      if (form.attachment) {
        data.append('attachment', form.attachment);
      }

      if (editingId) {
        await updateAdminCommunityAnnouncement(
          communityId,
          editingId,
          data
        );
      } else {
        await createAdminCommunityAnnouncement(
          communityId,
          data
        );
      }

      resetForm();
      await loadAnnouncements();
    } catch (err) {
      setError(t(getAnnouncementUploadErrorMessage(err, Boolean(form.image))));
    } finally {
      setSaving(false);
    }
  };

  // Open edit form.
  const handleEdit = (item) => {
    setEditingId(item.id);

    setForm({
      title: item.title || '',
      description: item.description || '',
      image: null,
      attachment: null,
    });

    setShowForm(true);
    setError('');
  };

  // Publish or move to draft.
  const handleStatus = async (item) => {
    try {
      setActionId(item.id);
      setError('');

      const newStatus =
        item.status === 'published' ? 'draft' : 'published';

      await updateAdminCommunityAnnouncementStatus(
        communityId,
        item.id,
        newStatus
      );

      await loadAnnouncements();
    } catch (err) {
      setError(
        t(err.response?.data?.message || 'Unable to update announcement status.')
      );
    } finally {
      setActionId(null);
    }
  };

  // Pin or unpin announcement.
  const handlePin = async (item) => {
    try {
      setActionId(item.id);
      setError('');

      const newPinnedStatus = !Boolean(item.is_pinned);

      await updateAdminCommunityAnnouncementPin(
        communityId,
        item.id,
        newPinnedStatus
      );

      await loadAnnouncements();
    } catch (err) {
      setError(
        t(err.response?.data?.message || 'Unable to update pin status.')
      );
    } finally {
      setActionId(null);
    }
  };

  // Delete announcement.
  const handleDelete = async (item) => {
    const confirmed = window.confirm(
      t('Are you sure you want to delete this announcement?')
    );

    if (!confirmed) return;

    try {
      setActionId(item.id);
      setError('');

      await deleteAdminCommunityAnnouncement(
        communityId,
        item.id
      );

      await loadAnnouncements();
    } catch (err) {
      setError(
        t(err.response?.data?.message || 'Unable to delete announcement.')
      );
    } finally {
      setActionId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-12 text-slate-500">
        <Loader2 className="w-6 h-6 animate-spin" />
        <span className="ml-2">{t('Loading announcements...')}</span>
      </div>
    );
  }

  return (
    <section>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <span className="text-orange-600 text-xs font-bold uppercase tracking-widest">
            {t('Community Updates')}
          </span>

          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#10243d] mt-2">
            {t('Announcements')}
          </h2>

          <p className="text-slate-500 mt-2">
            {t('Important updates and news from the community.')}
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={() => {
              resetForm();
              setShowForm(true);
              setError('');
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#10243d] px-5 py-3 text-sm font-bold text-white hover:bg-orange-600 transition"
          >
            <Plus className="w-4 h-4" />
            {t('Create Announcement')}
          </button>
        )}
      </div>

      {/* Error */}
      {error && (
        <div className="mb-5 rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-700 flex items-start justify-between gap-3">
          <span>{error}</span>

          <button
            type="button"
            onClick={() => setError('')}
            aria-label={t('Close error')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Create / Edit Form */}
      {showForm && canManage && (
        <form
          onSubmit={(event) => handleSubmit(event, 'draft')}
          className="bg-white border border-slate-200 rounded-3xl p-6 mb-7 shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-lg font-bold text-[#10243d]">
              {editingId ? t('Edit Announcement') : t('New Announcement')}
            </h3>

            <button
              type="button"
              onClick={resetForm}
              className="text-slate-500 hover:text-red-600"
              aria-label={t('Close form')}
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div>
            <label className="block text-sm font-semibold mb-2">
              {t('Title')}
            </label>

            <input
              type="text"
              value={form.title}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  title: e.target.value,
                }))
              }
              placeholder={t('Announcement title')}
              maxLength={255}
              required
              className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-orange-500"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold mb-2">
              {t('Description')}
            </label>

            <textarea
              value={form.description}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  description: e.target.value,
                }))
              }
              placeholder={t('Write announcement details...')}
              rows={5}
              required
              className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-orange-500"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold mb-2">
              {t('Image (optional)')}
            </label>

            <input
              type="file"
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const file = e.target.files?.[0] || null;
                if (!file) {
                  setForm((prev) => ({
                    ...prev,
                    image: null,
                  }));
                  return;
                }

                const validationError = validateAnnouncementImageFile(file);
                if (validationError) {
                  setError(t(validationError));
                  e.target.value = '';
                  setForm((prev) => ({
                    ...prev,
                    image: null,
                  }));
                  return;
                }

                setError('');
                setForm((prev) => ({
                  ...prev,
                  image: file,
                }));
              }}
              className="w-full text-sm"
            />
            <p className="mt-1 text-xs text-slate-500">
              {t('Supported formats: JPG, JPEG, PNG, WEBP. Maximum size: 5 MB.')}
            </p>
          </div>

          <div>
            <label className="block text-sm font-semibold mb-2">
              {t('PDF Attachment (optional)')}
            </label>

            <input
              type="file"
              accept="application/pdf"
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  attachment: e.target.files?.[0] || null,
                }))
              }
              className="w-full text-sm"
            />
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-6 py-3 text-white font-bold disabled:opacity-60"
            >
              {saving && (
                <Loader2 className="w-4 h-4 animate-spin" />
              )}

              {saving
                ? t('Saving...')
                : editingId
                  ? t('Update Announcement')
                  : t('Save Draft')}
            </button>

            {!editingId && (
              <button
                type="button"
                disabled={saving}
                onClick={(event) => handleSubmit(event, 'published')}
                className="inline-flex items-center gap-2 rounded-xl bg-green-600 px-6 py-3 text-white font-bold disabled:opacity-60"
              >
                {t('Publish')}
              </button>
            )}

            <button
              type="button"
              onClick={resetForm}
              disabled={saving}
              className="rounded-xl bg-slate-100 px-6 py-3 text-slate-700 font-semibold"
            >
              {t('Cancel')}
            </button>
          </div>
        </form>
      )}

      {/* Empty State */}
      {announcements.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-3xl p-10 text-center">
          <Megaphone className="w-12 h-12 mx-auto text-orange-500 mb-4" />

          <h3 className="text-lg font-bold text-[#10243d]">
            {t('No announcements available')}
          </h3>

          <p className="text-slate-500 mt-2">
            {canManage
              ? t('Create the first announcement for this community.')
              : t('There are no published announcements for this community yet.')}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {announcements.map((item) => (
            <article
              key={item.id}
              className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm"
            >
              {/* Status badges */}
              <div className="flex flex-wrap items-center gap-2 mb-4">
                {Boolean(item.is_pinned) && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 text-orange-700 px-3 py-1 text-xs font-bold">
                    <Pin className="w-3 h-3" />
                    {t('Pinned')}
                  </span>
                )}

                {canManage && (
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${
                      item.status === 'published'
                        ? 'bg-green-50 text-green-700'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {t(item.status || 'draft')}
                  </span>
                )}
              </div>

              {/* Announcement content */}
              <h3 className="text-xl font-extrabold text-[#10243d]">
                {item.title}
              </h3>

              <p className="text-slate-600 mt-3 whitespace-pre-line leading-relaxed">
                {item.description}
              </p>

              {/* Image */}
              {item.image_url && (
                <img
                  src={resolveMediaUrl(item.image_url)}
                  alt={item.title || t('Announcement image')}
                  className="mt-5 max-h-80 w-full rounded-2xl object-cover"
                />
              )}

              {/* PDF */}
              {item.attachment_url && (
                <a
                  href={resolveMediaUrl(item.attachment_url)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 mt-4 text-orange-600 font-semibold hover:underline"
                >
                  <FileText className="w-4 h-4" />
                  {t('View PDF Attachment')}
                </a>
              )}

              {/* Footer */}
              <div className="flex flex-wrap items-center justify-between gap-3 mt-5 pt-4 border-t border-slate-100">
                <div className="text-xs text-slate-400">
                  {item.creator || t('Community Team')}

                  {item.published_at && (
                    <>
                      {' • '}
                      {new Date(item.published_at).toLocaleDateString(intlLocale)}
                    </>
                  )}
                </div>

                {/* Management actions */}
                {canManage && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={actionId === item.id}
                      onClick={() => handleStatus(item)}
                      className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold disabled:opacity-50"
                    >
                      {item.status === 'published'
                        ? t('Move to Draft')
                        : t('Publish')}
                    </button>

                    <button
                      type="button"
                      disabled={actionId === item.id}
                      onClick={() => handlePin(item)}
                      className="rounded-lg bg-orange-50 text-orange-700 px-3 py-2 text-xs font-bold disabled:opacity-50"
                    >
                      {Boolean(item.is_pinned) ? t('Unpin') : t('Pin')}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleEdit(item)}
                      className="rounded-lg bg-blue-50 text-blue-700 px-3 py-2"
                      aria-label={t('Edit announcement')}
                    >
                      <Pencil className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      disabled={actionId === item.id}
                      onClick={() => handleDelete(item)}
                      className="rounded-lg bg-red-50 text-red-600 px-3 py-2 disabled:opacity-50"
                      aria-label={t('Delete announcement')}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
