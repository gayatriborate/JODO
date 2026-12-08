export const ADMIN_SIDEBAR_GROUPS = [
  { id: 'workspace', label: 'Workspace' },
  { id: 'community-operations', label: 'Community Operations' },
  { id: 'content-website', label: 'Content & Website' },
  { id: 'reports-insights', label: 'Reports & Insights' },
  { id: 'platform-management', label: 'Platform Management' },
];

export const ADMIN_SECTION_DEFINITIONS = [
  { id: 'overview', label: 'Overview', permission: 'dashboard.view', group: 'workspace' },
  { id: 'account-settings', label: 'Account Settings', permission: 'admin.profile', group: 'workspace' },

  { id: 'users', label: 'Users', permission: 'users.manage', group: 'community-operations' },
  { id: 'communities', label: 'Communities', permission: 'communities.manage', group: 'community-operations' },
  { id: 'issues', label: 'Issues', permission: 'issues.manage', group: 'community-operations' },
  { id: 'events', label: 'Events', permission: 'events.manage', group: 'community-operations' },
  { id: 'announcements', label: 'Announcements', permission: 'announcements.manage', group: 'community-operations' },

  { id: 'content', label: 'Content', permission: 'content.manage', group: 'content-website' },
  { id: 'website', label: 'Website Management', permission: 'website.manage', group: 'content-website' },

  { id: 'analytics', label: 'Analytics', permission: 'analytics.view', group: 'reports-insights' },
  { id: 'operational-reports', label: 'Operational Reports', permission: 'reports.manage', group: 'reports-insights' },
  { id: 'moderation-reports', label: 'Moderation Reports', permission: 'reports.moderation', group: 'reports-insights' },
  { id: 'reports', label: 'Reports', permission: 'reports.manage', group: 'reports-insights' },

  { id: 'admins', label: 'Administrators', permission: 'admins.manage', group: 'platform-management' },
  { id: 'payments', label: 'Community Payments', permission: 'payments.manage', group: 'platform-management' },
  { id: 'settings', label: 'Settings', permission: 'admin.settings', group: 'platform-management' },
];

export function filterVisibleAdminSections(sectionList, adminIdentity) {
  const permissions = adminIdentity?.permissions || [];
  const roleSlug = adminIdentity?.role;

  return sectionList.filter(
    ({ id, permission }) =>
      permissions.includes(permission) &&
      !(id === 'account-settings' && roleSlug === 'super-admin')
  );
}

export function groupAdminSections(visibleSections) {
  return ADMIN_SIDEBAR_GROUPS
    .map((group) => ({
      ...group,
      items: visibleSections.filter((section) => section.group === group.id),
    }))
    .filter((group) => group.items.length > 0);
}
