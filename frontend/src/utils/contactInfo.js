export const EMPTY_CONTACT_INFO = {
  official_email: '',
  phone: '',
  whatsapp: '',
  office_address: '',
  website_url: '',
  working_hours: '',
  google_maps_url: '',
  instagram_url: '',
  facebook_url: '',
  youtube_url: '',
  linkedin_url: '',
  twitter_url: '',
  other_social_urls: [],
  privacy_policy: '',
  terms_conditions: '',
};

export function normalizeContactInfoResponse(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  return {
    official_email: source.official_email || '',
    phone: source.phone || '',
    whatsapp: source.whatsapp || '',
    office_address: source.office_address || '',
    website_url: source.website_url || '',
    working_hours: source.working_hours || '',
    google_maps_url: source.google_maps_url || '',
    instagram_url: source.instagram_url || '',
    facebook_url: source.facebook_url || '',
    youtube_url: source.youtube_url || '',
    linkedin_url: source.linkedin_url || '',
    twitter_url: source.twitter_url || '',
    other_social_urls: Array.isArray(source.other_social_urls)
      ? source.other_social_urls
          .filter((item) => item && typeof item.label === 'string' && typeof item.url === 'string')
          .map((item) => ({ label: item.label.trim(), url: item.url.trim() }))
          .filter((item) => item.label && item.url)
      : [],
    privacy_policy: source.privacy_policy || '',
    terms_conditions: source.terms_conditions || '',
  };
}

export function formatWhatsAppHref(whatsapp) {
  const trimmed = typeof whatsapp === 'string' ? whatsapp.trim() : '';
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const digits = trimmed.replace(/[^0-9]/g, '');
  return digits.length >= 6 ? `https://wa.me/${digits}` : '';
}

export function formatTelHref(phone) {
  const trimmed = typeof phone === 'string' ? phone.trim() : '';
  if (!trimmed) return '';
  const cleaned = trimmed.replace(/[^\d+]/g, '');
  return cleaned ? `tel:${cleaned}` : '';
}

export function buildConfiguredSocialLinks(contactInfo) {
  const info = contactInfo || {};
  const standard = [
    { key: 'instagram', label: 'Instagram', url: info.instagram_url },
    { key: 'facebook', label: 'Facebook', url: info.facebook_url },
    { key: 'youtube', label: 'YouTube', url: info.youtube_url },
    { key: 'linkedin', label: 'LinkedIn', url: info.linkedin_url },
    { key: 'twitter', label: 'X / Twitter', url: info.twitter_url },
  ].filter((item) => typeof item.url === 'string' && item.url.trim() !== '');

  const custom = Array.isArray(info.other_social_urls)
    ? info.other_social_urls
        .filter((item) => item?.label?.trim() && item?.url?.trim())
        .map((item, idx) => ({
          key: `other-${idx}`,
          label: item.label.trim(),
          url: item.url.trim(),
        }))
    : [];

  return [...standard, ...custom];
}
