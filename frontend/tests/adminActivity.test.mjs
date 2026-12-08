import test from 'node:test';
import assert from 'node:assert/strict';

import {
  formatAdminActivityLabel,
  formatAdminActivityMeta,
  isTechnicalActivity,
} from '../src/utils/adminActivity.js';

test('filters routine technical actions and formats readable platform management actions', () => {
  assert.equal(isTechnicalActivity('POST api/admin/logout'), true);
  assert.equal(isTechnicalActivity('PATCH api/admin/notifications/{notification}/read'), true);
  assert.equal(isTechnicalActivity('DELETE api/admin/admins/{admin}'), false);

  assert.equal(
    formatAdminActivityLabel('PATCH api/admin/users/{user}/status'),
    'Updated citizen account status'
  );
  assert.equal(
    formatAdminActivityLabel('DELETE api/admin/admins/{admin}'),
    'Deleted administrator account'
  );
  assert.equal(
    formatAdminActivityLabel('PUT api/admin/settings'),
    'Updated platform settings'
  );
  assert.equal(formatAdminActivityLabel('Registered'), 'Registered');
});

test('formats actor name and formatted date/time cleanly without inventing names', () => {
  const withActor = formatAdminActivityMeta({
    actor_name: 'Priya Verma',
    entity_type: 'admin_action',
    created_at: '2026-12-08T05:51:52.000000Z',
  });
  assert.match(withActor, /^Priya Verma · /);
  assert.doesNotMatch(withActor, /Date unavailable/);

  const missingActor = formatAdminActivityMeta({
    actor_name: null,
    entity_type: 'admin_action',
    created_at: null,
  });
  assert.equal(missingActor, 'System / Former Admin');
});
