
import api from './api';

// --------------------------------------------------
// Community APIs
// --------------------------------------------------

export const getCommunities = (params = {}) =>
  api.get('/api/communities', { params });

export const getCommunity = (id) =>
  api.get(`/api/communities/${id}`);

export const getMyCommunity = () =>
  api.get('/api/my-community');

export const joinCommunity = (id) =>
  api.post(`/api/communities/${id}/join`);

export const leaveCommunity = (id) =>
  api.delete(`/api/communities/${id}/leave`);


// --------------------------------------------------
// Community Members APIs
// --------------------------------------------------

export const getCommunityMembers = (communityId, params = {}) =>
  api.get(`/api/communities/${communityId}/members`, { params });


// --------------------------------------------------
// Community Discussions / Chat APIs
// --------------------------------------------------

export const getCommunityMessages = (communityId, params = {}) =>
  api.get(`/api/communities/${communityId}/messages`, { params });

export const sendCommunityMessage = (communityId, message) =>
  api.post(`/api/communities/${communityId}/messages`, {
    message,
  });


// --------------------------------------------------
// Community Payment APIs
// --------------------------------------------------

export const getCommunityPaymentSettings = () =>
  api.get('/api/community-payment/settings');

export const getCommunityPaymentQr = () =>
  api.get('/api/community-payment/qr', {
    responseType: 'blob',
  });

export const submitCommunityPayment = (formData) =>
  api.post('/api/community-payment/submit', formData);

export const getCommunityPaymentHistory = (params = {}) =>
  api.get('/api/community-payment/history', { params });


// --------------------------------------------------
// Events APIs
// --------------------------------------------------

export const getEvents = (params = {}) =>
  api.get('/api/events', { params });

export const getEvent = (id) =>
  api.get(`/api/events/${id}`);

export const registerForEvent = (id, data = {}) =>
  api.post(`/api/events/${id}/register`, data);

export const getMyEventRegistrations = () =>
  api.get('/api/my-event-registrations');

export const getMyEventProposals = () =>
  api.get('/api/my-event-proposals');

export const submitEventProposal = (data) =>
  api.post('/api/event-proposals', data);

export const updateEventProposal = (id, data) => {
  if (data instanceof FormData) {
    data.append('_method', 'PATCH');
    return api.post(`/api/event-proposals/${id}`, data);
  }
  return api.patch(`/api/event-proposals/${id}`, data);
};




// --------------------------------------------------
// Community Announcements APIs
// --------------------------------------------------

export const getCommunityAnnouncements = (communityId) =>
    api.get(`/api/communities/${communityId}/announcements`);

// --------------------------------------------------
// Issues APIs
// --------------------------------------------------

export const getIssues = (params = {}) =>
  api.get('/api/issues', { params });

export const getIssue = (id) =>
  api.get(`/api/issues/${id}`);

export const getMyIssues = (params = {}) =>
  api.get('/api/my-issues', { params });

export const createIssue = (data) =>
  api.post('/api/issues', data);

export const createIssueSuggestion = (id, data) =>
  api.post(`/api/issues/${id}/suggestions`, data);


// --------------------------------------------------
// Content APIs
// --------------------------------------------------

export const getArticles = (params = {}) =>
  api.get('/api/content', { params });

export const getArticle = (id) =>
  api.get(`/api/content/${id}`);

export const getReports = (params = {}) =>
  api.get('/api/reports', { params });

export const getMyIdeas = () =>
  api.get('/api/my-ideas');

export const submitIdea = (data) =>
  api.post('/api/ideas', data);

export const getWebsitePage = (slug) =>
  api.get(`/api/website-pages/${slug}`);

export const resolveMediaUrl = (path) => {
  if (!path || typeof path !== 'string') return '';
  const trimmed = path.trim();
  if (!trimmed) return '';
  if (/^(?:data:|blob:)/i.test(trimmed)) return trimmed;

  const base = (api.defaults.baseURL || '').replace(/\/$/, '');

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      const isLocalOrLanHost =
        parsed.hostname === 'localhost' ||
        parsed.hostname === '127.0.0.1' ||
        parsed.hostname === '::1' ||
        /^192\.168\.\d{1,3}\.\d{1,3}$/.test(parsed.hostname) ||
        /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(parsed.hostname) ||
        /^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(parsed.hostname);

      if (base && parsed.pathname.startsWith('/storage/') && isLocalOrLanHost) {
        return `${base}${parsed.pathname}${parsed.search}`;
      }
    } catch {
      return trimmed;
    }
    return trimmed;
  }

  if (trimmed.startsWith('/storage/')) {
    return `${base}${trimmed}`;
  }

  if (trimmed.startsWith('storage/')) {
    return base ? `${base}/${trimmed}` : `/${trimmed}`;
  }

  return trimmed;
};


// --------------------------------------------------
// Location APIs
// --------------------------------------------------

export const getStates = () =>
  api.get('/api/locations/states');

export const getDistricts = (stateId) =>
  api.get(`/api/locations/states/${stateId}/districts`);


// --------------------------------------------------
// User Profile APIs
// --------------------------------------------------

export const updateUserProfile = (data) => {
  if (data instanceof FormData) {
    data.append('_method', 'PATCH');
    return api.post('/api/profile', data);
  }

  return api.patch('/api/profile', data);
};


// --------------------------------------------------
// Notifications APIs
// --------------------------------------------------

export const getNotifications = () =>
  api.get('/api/notifications');

export const markNotificationRead = (id) =>
  api.patch(`/api/notifications/${id}/read`);

export const markAllNotificationsRead = () =>
  api.patch('/api/notifications/read-all');

// --------------------------------------------------
// Site Branding API
// --------------------------------------------------

export const getSiteBranding = () =>
  api.get('/api/site-branding');

// --------------------------------------------------
// Public Contact Info & Message APIs
// --------------------------------------------------

export const getPublicContactInfo = () =>
  api.get('/api/contact-info');

export const submitContactMessage = (data) =>
  api.post('/api/contact-messages', data);
   
