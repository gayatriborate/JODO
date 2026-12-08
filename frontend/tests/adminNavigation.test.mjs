import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ADMIN_SECTION_DEFINITIONS,
  filterVisibleAdminSections,
  groupAdminSections,
} from '../src/utils/adminNavigation.js';

// Exact permission sets matching backend App\Support\AdminPermissions::forRole
const ROLE_PERMISSIONS = {
  'super-admin': [
    'dashboard.view', 'analytics.view', 'users.manage', 'admins.manage',
    'communities.manage', 'issues.manage', 'events.manage', 'announcements.manage',
    'chat.moderate', 'content.manage', 'reports.manage', 'admin.profile',
    'admin.logout', 'admin.settings', 'website.manage', 'payments.manage',
  ],
  'national-administrator': [
    'dashboard.view', 'analytics.view', 'users.manage', 'admins.manage',
    'communities.manage', 'issues.manage', 'events.manage', 'announcements.manage',
    'chat.moderate', 'content.manage', 'reports.manage', 'admin.profile', 'admin.logout',
  ],
  'state-administrator': [
    'dashboard.view', 'analytics.view', 'users.manage', 'admins.manage',
    'communities.manage', 'issues.manage', 'events.manage', 'announcements.manage',
    'chat.moderate', 'reports.manage', 'admin.profile', 'admin.logout',
  ],
  'district-administrator': [
    'dashboard.view', 'analytics.view', 'users.manage', 'admins.manage',
    'communities.manage', 'issues.manage', 'events.manage', 'announcements.manage',
    'chat.moderate', 'reports.manage', 'admin.profile', 'admin.logout',
  ],
  'community-coordinator': [
    'dashboard.view', 'analytics.view', 'users.manage', 'communities.manage',
    'events.manage', 'announcements.manage', 'chat.moderate', 'reports.manage',
    'admin.profile', 'admin.logout',
  ],
  'content-moderator': [
    'dashboard.view', 'analytics.view', 'content.manage', 'reports.moderation',
    'chat.moderate', 'admin.profile', 'admin.logout',
  ],
};

function groupsFor(role) {
  const visible = filterVisibleAdminSections(ADMIN_SECTION_DEFINITIONS, {
    role,
    permissions: ROLE_PERMISSIONS[role],
  });
  return groupAdminSections(visible).map((g) => ({
    label: g.label,
    ids: g.items.map((item) => item.id),
  }));
}

test('Super Admin sees all 5 sidebar groups with all permitted items', () => {
  assert.deepEqual(groupsFor('super-admin'), [
    { label: 'Workspace', ids: ['overview'] },
    { label: 'Community Operations', ids: ['users', 'communities', 'issues', 'events', 'announcements'] },
    { label: 'Content & Website', ids: ['content', 'website'] },
    { label: 'Reports & Insights', ids: ['analytics', 'operational-reports', 'reports'] },
    { label: 'Platform Management', ids: ['admins', 'payments', 'settings'] },
  ]);
});

test('National Administrator excludes Super Admin-only Website, Payments, and Settings items', () => {
  assert.deepEqual(groupsFor('national-administrator'), [
    { label: 'Workspace', ids: ['overview', 'account-settings'] },
    { label: 'Community Operations', ids: ['users', 'communities', 'issues', 'events', 'announcements'] },
    { label: 'Content & Website', ids: ['content'] },
    { label: 'Reports & Insights', ids: ['analytics', 'operational-reports', 'reports'] },
    { label: 'Platform Management', ids: ['admins'] },
  ]);
});

test('State and District Administrators see 4 groups without Content & Website or Payments/Settings', () => {
  const expected = [
    { label: 'Workspace', ids: ['overview', 'account-settings'] },
    { label: 'Community Operations', ids: ['users', 'communities', 'issues', 'events', 'announcements'] },
    { label: 'Reports & Insights', ids: ['analytics', 'operational-reports', 'reports'] },
    { label: 'Platform Management', ids: ['admins'] },
  ];
  assert.deepEqual(groupsFor('state-administrator'), expected);
  assert.deepEqual(groupsFor('district-administrator'), expected);
});

test('Community Coordinator sees 3 groups without Issues, Content & Website, or Platform Management', () => {
  assert.deepEqual(groupsFor('community-coordinator'), [
    { label: 'Workspace', ids: ['overview', 'account-settings'] },
    { label: 'Community Operations', ids: ['users', 'communities', 'events', 'announcements'] },
    { label: 'Reports & Insights', ids: ['analytics', 'operational-reports', 'reports'] },
  ]);
});

test('Content Moderator sees 3 groups limited to Workspace, Content, Analytics, and Moderation Reports', () => {
  assert.deepEqual(groupsFor('content-moderator'), [
    { label: 'Workspace', ids: ['overview', 'account-settings'] },
    { label: 'Content & Website', ids: ['content'] },
    { label: 'Reports & Insights', ids: ['analytics', 'moderation-reports'] },
  ]);
});
