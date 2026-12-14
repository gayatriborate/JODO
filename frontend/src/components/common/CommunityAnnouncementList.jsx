import { useCallback, useEffect, useState } from 'react';
import { FileText, Loader2, Megaphone, Pin } from 'lucide-react';
import { getCommunityAnnouncements, resolveMediaUrl } from '../../services/userFeatures';
import { useLanguage } from '../../context/LanguageContext';

export default function CommunityAnnouncementList({ communityId }) {
  const { t, intlLocale } = useLanguage();
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAnnouncements = useCallback(async () => {
    if (!communityId) return;

    try {
      setLoading(true);
      setError('');
      const response = await getCommunityAnnouncements(communityId);
      setAnnouncements(response.data?.data || []);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
        t('Unable to load announcements.')
      );
    } finally {
      setLoading(false);
    }
  }, [communityId]);

  useEffect(() => {
    loadAnnouncements();
  }, [loadAnnouncements]);

  if (loading) {
    return (
      <div role="status" className="flex items-center justify-center py-12 text-slate-500">
        <Loader2 className="h-6 w-6 animate-spin" />
        <span className="ml-2">{t('Loading announcements...')}</span>
      </div>
    );
  }

  return (
    <section>
      <div className="mb-6">
        <span className="text-orange-600 text-xs font-bold uppercase tracking-widest">
          {t('Community Updates')}
        </span>
        <h2 className="mt-2 text-2xl font-extrabold text-[#10243d] sm:text-3xl">
          {t('Announcements')}
        </h2>
        <p className="mt-2 text-slate-500">
          {t('Important updates and news from the community.')}
        </p>
      </div>

      {error && (
        <p role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </p>
      )}

      {!error && announcements.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center">
          <Megaphone className="mx-auto mb-4 h-12 w-12 text-orange-500" />
          <h3 className="text-lg font-bold text-[#10243d]">
            {t('No announcements available')}
          </h3>
          <p className="mt-2 text-slate-500">
            {t('There are no published announcements for this community yet.')}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {announcements.map((item) => (
            <article
              key={item.id}
              className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              {Boolean(item.is_pinned) && (
                <span className="mb-4 inline-flex items-center gap-1 rounded-full bg-orange-50 px-3 py-1 text-xs font-bold text-orange-700">
                  <Pin className="h-3 w-3" />
                  {t('Pinned')}
                </span>
              )}

              <h3 className="text-xl font-extrabold text-[#10243d]">
                {item.title}
              </h3>
              <p className="mt-3 whitespace-pre-line leading-relaxed text-slate-600">
                {item.description}
              </p>

              {item.image_url && (
                <img
                  src={resolveMediaUrl(item.image_url)}
                  alt={item.title || 'Announcement image'}
                  className="mt-5 max-h-80 w-full rounded-2xl object-cover"
                />
              )}

              {item.attachment_url && (
                <a
                  href={resolveMediaUrl(item.attachment_url)}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 inline-flex items-center gap-2 font-semibold text-orange-600 hover:underline"
                >
                  <FileText className="h-4 w-4" />
                  {t('View PDF Attachment')}
                </a>
              )}

              <div className="mt-5 border-t border-slate-100 pt-4 text-xs text-slate-400">
                {item.creator || t('Community Team')}
                {item.published_at && (
                  <>
                    {' • '}
                    {new Date(item.published_at).toLocaleDateString(intlLocale)}
                  </>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
