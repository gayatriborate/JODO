import test from 'node:test';
import assert from 'node:assert/strict';

import { formatAdminScope } from '../src/utils/adminScope.js';

test('formats role-based and geographical scopes cleanly without hardcoded defaults', () => {
  assert.deepEqual(formatAdminScope({ role: 'super-admin' }), {
    assigned: true,
    label: 'Platform-wide Access',
  });

  assert.deepEqual(formatAdminScope({ role: 'national-administrator' }), {
    assigned: true,
    label: 'National Scope: India',
  });

  assert.deepEqual(formatAdminScope({
    role: 'state-administrator',
    state: { id: 1, name: 'Gujarat' },
  }), {
    assigned: true,
    label: 'State Scope: Gujarat, India',
  });

  assert.deepEqual(formatAdminScope({
    role: 'state-administrator',
    state: { id: 2, name: 'Maharashtra' },
  }), {
    assigned: true,
    label: 'State Scope: Maharashtra, India',
  });

  assert.deepEqual(formatAdminScope({
    role: 'district-administrator',
    state: { id: 2, name: 'Maharashtra' },
    district: { id: 10, name: 'Pune' },
  }), {
    assigned: true,
    label: 'District Scope: Pune, Maharashtra, India',
  });

  assert.deepEqual(formatAdminScope({
    role: 'district-administrator',
    state: { id: 2, name: 'Maharashtra' },
    district: { id: 11, name: 'Nashik' },
  }), {
    assigned: true,
    label: 'District Scope: Nashik, Maharashtra, India',
  });

  assert.deepEqual(formatAdminScope({
    role: 'community-coordinator',
    community: {
      id: 23,
      name: 'Civic Ward Forum',
      district: { name: 'Pune' },
      state: { name: 'Maharashtra' },
    },
  }), {
    assigned: true,
    label: 'Community Scope: Civic Ward Forum, Pune, Maharashtra, India',
  });

  assert.deepEqual(formatAdminScope({ role: 'state-administrator', state: null }), {
    assigned: false,
    label: 'Scope not assigned',
  });

  assert.deepEqual(formatAdminScope({ role: 'district-administrator', district: null }), {
    assigned: false,
    label: 'Scope not assigned',
  });

  assert.deepEqual(formatAdminScope({ role: 'community-coordinator', community: null }), {
    assigned: false,
    label: 'Scope not assigned',
  });
});
