import { formatEventDateTime } from './eventDates.js';

const TECHNICAL_ACTIONS = new Set([
  'POST api/admin/login',
  'POST api/admin/logout',
  'POST api/admin/change-password',
  'PATCH api/admin/notifications/{notification}/read',
  'PATCH api/admin/notifications/read-all',
]);

const ACTION_LABELS = {
  'POST api/admin/admins': 'Created administrator account',
  'PATCH api/admin/admins/{admin}': 'Updated administrator account',
  'PATCH api/admin/admins/{admin}/status': 'Updated administrator status',
  'DELETE api/admin/admins/{admin}': 'Deleted administrator account',
  'PATCH api/admin/users/{user}': 'Updated citizen account details',
  'PATCH api/admin/users/{user}/status': 'Updated citizen account status',
  'PATCH api/admin/users/{user}/verification': 'Updated citizen verification status',
  'DELETE api/admin/users/{user}': 'Deleted citizen account',
  'POST api/admin/communities': 'Created community',
  'PUT api/admin/communities/{community}': 'Updated community details',
  'PATCH api/admin/communities/{community}': 'Updated community details',
  'PATCH api/admin/communities/{community}/status': 'Updated community status',
  'PATCH api/admin/communities/{community}/messages/{message}/hide': 'Moderated community chat message',
  'PATCH api/admin/issues/{issue}/status': 'Updated civic issue status',
  'POST api/admin/events': 'Created community event',
  'PATCH api/admin/events/{event}': 'Updated community event',
  'PUT api/admin/events/{event}': 'Updated community event',
  'PATCH api/admin/events/{event}/status': 'Updated community event status',
  'DELETE api/admin/events/{event}': 'Deleted community event',
  'POST api/admin/communities/{community}/announcements': 'Created community announcement',
  'PATCH api/admin/communities/{community}/announcements/{announcement}': 'Updated community announcement',
  'PATCH api/admin/communities/{community}/announcements/{announcement}/status': 'Updated community announcement status',
  'PATCH api/admin/communities/{community}/announcements/{announcement}/pin': 'Updated announcement pin status',
  'DELETE api/admin/communities/{community}/announcements/{announcement}': 'Deleted community announcement',
  'POST api/admin/content': 'Created content article',
  'PATCH api/admin/content/{content}': 'Updated content article',
  'PATCH api/admin/content/{content}/status': 'Updated content moderation status',
  'POST api/admin/reports': 'Created website report',
  'PUT api/admin/reports/{report}': 'Updated website report',
  'PATCH api/admin/reports/{report}/status': 'Updated website report status',
  'DELETE api/admin/reports/{report}': 'Deleted website report',
  'POST api/admin/community-payment/settings': 'Updated community payment settings',
  'PATCH api/admin/community-payments/{payment}/approve': 'Approved community payment',
  'PATCH api/admin/community-payments/{payment}/reject': 'Rejected community payment',
  'PUT api/admin/settings': 'Updated platform settings',
  'PUT api/admin/website-pages/{slug}': 'Saved website page draft',
  'POST api/admin/website-pages/{slug}/publish': 'Published website page',
  'POST api/admin/website-pages/{slug}/images': 'Uploaded website page image',
};

export function isTechnicalActivity(action) {
  return TECHNICAL_ACTIONS.has(String(action || '').trim());
}

export function formatAdminActivityLabel(action) {
  const normalized = String(action || '').trim();
  if (!normalized) return 'Platform activity';

  if (ACTION_LABELS[normalized]) {
    return ACTION_LABELS[normalized];
  }

  const httpMatch = /^(GET|POST|PUT|PATCH|DELETE)\s+(.+)$/i.exec(normalized);
  if (!httpMatch) {
    return normalized;
  }

  const verbMap = {
    POST: 'Created',
    PUT: 'Updated',
    PATCH: 'Updated',
    DELETE: 'Deleted',
  };
  const verb = verbMap[httpMatch[1].toUpperCase()] || 'Performed';
  const cleanedPath = httpMatch[2].replace(/^api\/admin\//i, '');
  const segments = cleanedPath
    .split('/')
    .filter((segment) => segment && !segment.startsWith('{'))
    .map((segment) => segment.replace(/-/g, ' '));

  return segments.length > 0 ? `${verb} ${segments.join(' ')}` : `${verb} platform record`;
}

export function formatAdminActivityMeta(activity, options = {}) {
  const { t, locale = 'en-IN' } = options;
  const translate = typeof t === 'function' ? t : (value) => value;
  const actor =
    activity?.actor_name ||
    (activity?.entity_type === 'user' ? translate('Citizen') : translate('System / Former Admin'));
  const timestamp = activity?.created_at
    ? formatEventDateTime(activity.created_at, undefined, locale)
    : '';

  return timestamp && timestamp !== 'Date unavailable'
    ? `${actor} · ${timestamp}`
    : actor;
}
