import api from './api';

const saveToken = (response) => {
  const token = response.data?.token;
  if (token) localStorage.setItem('jodo_auth_token', token);
  return response;
};

export async function sendLoginOtp(email) {
  return api.post('/api/login/send-otp', { email: email.trim().toLowerCase() });
}

export async function verifyLoginOtp(email, otp) {
  const response = await api.post('/api/login/verify-otp', {
    email: email.trim().toLowerCase(),
    otp: otp.trim(),
  });
  return saveToken(response);
}



// Send registration details once; the backend stores the payload with the OTP challenge.
export async function sendRegistrationOtp(form) {
  const payload = new FormData();
  payload.append('fullName', form.fullName.trim());
  payload.append('email', form.email.trim().toLowerCase());
  payload.append('mobile', form.mobile.trim());
  payload.append('state', form.state);
  payload.append('district', form.district);
  payload.append('city', form.city.trim());
  if (form.profession?.trim()) payload.append('profession', form.profession.trim());
  if (form.ageRange) payload.append('age_range', form.ageRange);
  if (form.language) payload.append('language', form.language);
  if (form.communityId) payload.append('community_id', String(form.communityId));
  if (form.profilePhoto instanceof File) payload.append('profile_photo', form.profilePhoto);
  payload.append('terms', '1');
  payload.append('privacy', '1');
  return api.post('/api/register/send-otp', payload);
}

export async function verifyRegistrationOtp(email, otp) {
  const response = await api.post('/api/register/verify-otp', {
    email: email.trim().toLowerCase(),
    otp: otp.trim(),
  });
  return saveToken(response);
}


// Admin login using email + password
export async function adminLogin(email, password) {
  const response = await api.post('/api/admin/login', {
    email: email.trim().toLowerCase(),
    password,
  });

  const token = response.data?.token;

  if (token) {
    localStorage.setItem('jodo_admin_token', token);
  }

  return response;
}

// Verify Admin session
export async function getAdmin() {
  return api.get('/api/admin/me', {
    ...adminRequestOptions(),
  });
}

export async function getAdminDashboard() {
  return api.get('/api/admin/dashboard', {
    ...adminRequestOptions(),
  });
}

export async function getAdminAnalytics(params = {}) {
  return api.get('/api/admin/analytics', {
    ...adminRequestOptions(),
    params,
  });
}

export async function getAdminUsers(params) {
  return api.get('/api/admin/users', {
    ...adminRequestOptions(),
    params,
  });
}

export async function getAdminUser(id) {
  return api.get(`/api/admin/users/${id}`, adminRequestOptions());
}

export async function updateAdminUser(id, data) {
  return api.patch(`/api/admin/users/${id}`, data, adminRequestOptions());
}

export async function updateAdminUserStatus(id, status) {
  return api.patch(
    `/api/admin/users/${id}/status`,
    { status },
    adminRequestOptions()
  );
}

export async function updateAdminUserVerification(id, verified) {
  return api.patch(
    `/api/admin/users/${id}/verification`,
    { verified },
    adminRequestOptions()
  );
}

export async function deleteAdminUser(id) {
  return api.delete(`/api/admin/users/${id}`, adminRequestOptions());
}

export async function getAdminCommunities(params) {
  return api.get('/api/admin/communities', {
    ...adminRequestOptions(),
    params,
  });
}

export async function getAdminCommunity(id) {
  return api.get(`/api/admin/communities/${id}`, adminRequestOptions());
}


export async function createAdminCommunity(data) {
  const payload = new FormData();

  payload.append('name', data.name);
  if (data.category) payload.append('category', data.category);
  if (data.description) payload.append('description', data.description);
  if (data.icon) payload.append('icon', data.icon);
  payload.append('featured', data.featured ? '1' : '0');
  if (data.state_id) payload.append('state_id', String(data.state_id));
  if (data.district_id) payload.append('district_id', String(data.district_id));

  if (data.image instanceof File) {
    payload.append('image', data.image);
  }

  return api.post('/api/admin/communities', payload, {
    ...adminRequestOptions(),
    headers: {
      ...adminRequestOptions().headers,
      'Content-Type': 'multipart/form-data',
    },
  });
}

export async function updateAdminCommunity(id, data) {
  const payload = new FormData();

  payload.append('_method', 'PATCH');
  payload.append('name', data.name);
  payload.append('category', data.category || '');
  payload.append('description', data.description || '');
  payload.append('icon', data.icon || '');
  payload.append('featured', data.featured ? '1' : '0');
  if (data.state_id) payload.append('state_id', String(data.state_id));
  if (data.district_id) payload.append('district_id', String(data.district_id));

  if (data.image instanceof File) {
    payload.append('image', data.image);
  }

  return api.post(`/api/admin/communities/${id}`, payload, {
    ...adminRequestOptions(),
    headers: {
      ...adminRequestOptions().headers,
      'Content-Type': 'multipart/form-data',
    },
  });
}


export async function updateAdminCommunityStatus(id, status) {
  return api.patch(
    `/api/admin/communities/${id}/status`,
    { status },
    adminRequestOptions()
  );
}

export async function getAdminIssues(params) {
  return api.get('/api/admin/issues', {
    ...adminRequestOptions(),
    params,
  });
}

export async function getAdminIssue(id) {
  return api.get(`/api/admin/issues/${id}`, adminRequestOptions());
}

export async function updateAdminIssueStatus(id, status) {
  return api.patch(
    `/api/admin/issues/${id}/status`,
    { status },
    adminRequestOptions()
  );
}

export async function getAdminEvents(params) {
  return api.get('/api/admin/events', {
    ...adminRequestOptions(),
    params,
  });
}

export async function getAdminEvent(id) {
  return api.get(`/api/admin/events/${id}`, adminRequestOptions());
}

export async function getAdminEventProposals(params = {}) {
  return api.get('/api/admin/event-proposals', {
    ...adminRequestOptions(),
    params,
  });
}

export async function reviewAdminEventProposal(id, action, feedback = '') {
  return api.patch(
    `/api/admin/event-proposals/${id}/review`,
    { action, feedback },
    adminRequestOptions()
  );
}

export async function createAdminEvent(data) {
  return api.post('/api/admin/events', data, adminRequestOptions());
}

export async function updateAdminEvent(id, data) {
  if (data instanceof FormData) {
    data.append('_method', 'PATCH');
    return api.post(`/api/admin/events/${id}`, data, adminRequestOptions());
  }
  return api.patch(`/api/admin/events/${id}`, data, adminRequestOptions());
}

export async function updateAdminEventStatus(id, status) {
  return api.patch(
    `/api/admin/events/${id}/status`,
    { status },
    adminRequestOptions()
  );
}

export async function deleteAdminEvent(id) {
  return api.delete(`/api/admin/events/${id}`, adminRequestOptions());
}

export async function getAdminContent(params) {
  return api.get('/api/admin/content', {
    ...adminRequestOptions(),
    params,
  });
}

export async function getAdminContentItem(id) {
  return api.get(`/api/admin/content/${id}`, adminRequestOptions());
}

export async function createAdminContent(data) {
  return api.post('/api/admin/content', data, adminRequestOptions());
}

export async function updateAdminContent(id, data) {
  return api.patch(`/api/admin/content/${id}`, data, adminRequestOptions());
}

export async function updateAdminContentStatus(id, status) {
  return api.patch(
    `/api/admin/content/${id}/status`,
    { status },
    adminRequestOptions()
  );
}

export async function getAdminReports(params) {
  return api.get('/api/admin/reports', {
    ...adminRequestOptions(),
    params,
  });
}



export async function getAdminReport(id) {
  return api.get(`/api/admin/reports/${id}`, adminRequestOptions());
}

export async function updateAdminReportStatus(id, status) {
  return api.patch(
    `/api/admin/reports/${id}/status`,
    { status },
    adminRequestOptions()
  );
}


export async function createAdminReport(data) {
  return api.post('/api/admin/reports', data, {
    ...adminRequestOptions(),
    headers: {
      ...adminRequestOptions().headers,
      'Content-Type': 'multipart/form-data',
    },
  });
}

export async function updateAdminReport(id, data) {
  return api.post(
    `/api/admin/reports/${id}?_method=PUT`,
    data,
    {
      ...adminRequestOptions(),
      headers: {
        ...adminRequestOptions().headers,
        'Content-Type': 'multipart/form-data',
      },
    }
  );
}

export async function deleteAdminReport(id) {
  return api.delete(`/api/admin/reports/${id}`, adminRequestOptions());
}


export async function getAdminAccounts(params) {
  return api.get('/api/admin/admins', {
    ...adminRequestOptions(),
    params,
  });
}

export async function getAdminAccount(id) {
  return api.get(`/api/admin/admins/${id}`, adminRequestOptions());
}

export async function createAdminAccount(data) {
  return api.post('/api/admin/admins', data, adminRequestOptions());
}

export async function updateAdminAccount(id, data) {
  return api.patch(`/api/admin/admins/${id}`, data, adminRequestOptions());
}

export async function updateAdminAccountStatus(id, status) {
  return api.patch(
    `/api/admin/admins/${id}/status`,
    { status },
    adminRequestOptions()
  );
}

export async function deleteAdminAccount(id) {
  return api.delete(`/api/admin/admins/${id}`, adminRequestOptions());
}

export async function changeAdminPassword(currentPassword, password) {
  return api.post(
    '/api/admin/change-password',
    {
      current_password: currentPassword,
      password,
      password_confirmation: password,
    },
    adminRequestOptions()
  );
}

export async function getSystemSettings() {
  return api.get('/api/admin/settings', adminRequestOptions());
}

export async function updateSystemSettings(settings) {
  return api.put('/api/admin/settings', settings, adminRequestOptions());
}

export async function uploadAdminLogo(logoFile) {
  const formData = new FormData();
  formData.append('logo', logoFile);
  return api.post('/api/admin/settings/logo', formData, adminRequestOptions());
}

export async function resetAdminLogo() {
  return api.delete('/api/admin/settings/logo', adminRequestOptions());
}

export async function getAdminWebsitePage(slug) {
  return api.get(`/api/admin/website-pages/${slug}`, adminRequestOptions());
}

export async function saveAdminWebsitePageDraft(slug, content) {
  return api.put(`/api/admin/website-pages/${slug}`, { content }, adminRequestOptions());
}

export async function uploadAdminWebsiteImage(slug, image) {
  const formData = new FormData();
  formData.append('image', image);
  return api.post(`/api/admin/website-pages/${slug}/images`, formData, {
    ...adminRequestOptions(),
    headers: {
      ...adminRequestOptions().headers,
      'Content-Type': 'multipart/form-data',
    },
  });
}

export async function publishAdminWebsitePage(slug) {
  return api.post(`/api/admin/website-pages/${slug}/publish`, {}, adminRequestOptions());
}

export async function getOperationalReports(params = {}) {
  return api.get('/api/admin/operational-reports', {
    ...adminRequestOptions(),
    params,
  });
}

export async function exportOperationalReports(params = {}) {
  return api.get('/api/admin/operational-reports/export', {
    ...adminRequestOptions(),
    params,
    responseType: 'blob',
  });
}

function adminRequestOptions() {
  return {
    headers: {
      Authorization: `Bearer ${localStorage.getItem('jodo_admin_token')}`,
      Accept: 'application/json',
    },
  };
}

// Admin logout
export async function adminLogout() {
  try {
    return await api.post(
      '/api/admin/logout',
      {},
      {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('jodo_admin_token')}`,
          Accept: 'application/json',
        },
      }
    );
  } finally {
    localStorage.removeItem('jodo_admin_token');
  }
}

export async function logout() {
  try {
    return await api.post('/api/logout');
  } finally {
    localStorage.removeItem('jodo_auth_token');
  }
}

export async function getUser() {
  return api.get('/api/user');
}

// ========================================
// ADMIN COMMUNITY ANNOUNCEMENTS
// ========================================

export async function getAdminCommunityAnnouncements(communityId) {
  return api.get(
    `/api/admin/communities/${communityId}/announcements`,
    adminRequestOptions()
  );
}

export async function createAdminCommunityAnnouncement(communityId, data) {
  return api.post(
    `/api/admin/communities/${communityId}/announcements`,
    data,
    adminRequestOptions()
  );
}

export async function updateAdminCommunityAnnouncement(
  communityId,
  announcementId,
  data
) {
  data.append('_method', 'PATCH');

  return api.post(
    `/api/admin/communities/${communityId}/announcements/${announcementId}`,
    data,
    adminRequestOptions()
  );
}

export async function updateAdminCommunityAnnouncementStatus(
  communityId,
  announcementId,
  status
) {
  return api.patch(
    `/api/admin/communities/${communityId}/announcements/${announcementId}/status`,
    { status },
    adminRequestOptions()
  );
}

export async function updateAdminCommunityAnnouncementPin(
  communityId,
  announcementId,
  isPinned
) {
  return api.patch(
    `/api/admin/communities/${communityId}/announcements/${announcementId}/pin`,
    { is_pinned: isPinned },
    adminRequestOptions()
  );
}

export async function deleteAdminCommunityAnnouncement(
  communityId,
  announcementId
) {
  return api.delete(
    `/api/admin/communities/${communityId}/announcements/${announcementId}`,
    adminRequestOptions()
  );
}

// ========================================
// ADMIN NOTIFICATIONS APIs
// ========================================

export async function getAdminNotifications(params = {}) {
  return api.get('/api/admin/notifications', {
    ...adminRequestOptions(),
    params,
  });
}

export async function markAdminNotificationRead(notificationId) {
  return api.patch(
    `/api/admin/notifications/${notificationId}/read`,
    {},
    adminRequestOptions()
  );
}

export async function markAllAdminNotificationsRead() {
  return api.patch(
    '/api/admin/notifications/read-all',
    {},
    adminRequestOptions()
  );
}

// ========================================
// ADMIN WEBSITE CONTACT INFO & MESSAGES APIs
// ========================================

export async function getAdminContactInfo() {
  return api.get('/api/admin/contact-info', adminRequestOptions());
}

export async function updateAdminContactInfo(contactInfo) {
  return api.put('/api/admin/contact-info', contactInfo, adminRequestOptions());
}

export async function getAdminContactMessages(params = {}) {
  return api.get('/api/admin/contact-messages', {
    ...adminRequestOptions(),
    params,
  });
}

export async function getAdminContactMessage(id) {
  return api.get(`/api/admin/contact-messages/${id}`, adminRequestOptions());
}

export async function markAdminContactMessageRead(id, isRead = true) {
  return api.patch(
    `/api/admin/contact-messages/${id}/read`,
    { is_read: isRead },
    adminRequestOptions()
  );
}

export async function updateAdminContactMessageStatus(id, status) {
  return api.patch(
    `/api/admin/contact-messages/${id}/status`,
    { status },
    adminRequestOptions()
  );
}

export async function deleteAdminContactMessage(id) {
  return api.delete(`/api/admin/contact-messages/${id}`, adminRequestOptions());
}
