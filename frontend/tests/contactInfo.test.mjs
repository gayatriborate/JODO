import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildConfiguredSocialLinks,
  formatTelHref,
  formatWhatsAppHref,
  normalizeContactInfoResponse,
} from '../src/utils/contactInfo.js';

test('normalizes public contact info and keeps empty optional fields blank', () => {
  const normalized = normalizeContactInfoResponse({
    official_email: 'contact@jodo.org',
    phone: '+91 20 1234 5678',
    facebook_url: null,
    other_social_urls: [
      { label: 'Telegram', url: 'https://t.me/jodo' },
      { label: '', url: 'https://invalid.example' },
    ],
  });

  assert.equal(normalized.official_email, 'contact@jodo.org');
  assert.equal(normalized.phone, '+91 20 1234 5678');
  assert.equal(normalized.facebook_url, '');
  assert.deepEqual(normalized.other_social_urls, [{ label: 'Telegram', url: 'https://t.me/jodo' }]);
});

test('formats WhatsApp and tel links safely and returns only configured social links', () => {
  assert.equal(formatWhatsAppHref('+91 98765 43210'), 'https://wa.me/919876543210');
  assert.equal(formatWhatsAppHref('https://wa.me/919876543210'), 'https://wa.me/919876543210');
  assert.equal(formatWhatsAppHref(''), '');

  assert.equal(formatTelHref('+91 20 1234 5678'), 'tel:+912012345678');
  assert.equal(formatTelHref(''), '');

  const socials = buildConfiguredSocialLinks({
    instagram_url: 'https://instagram.com/jodo',
    facebook_url: '',
    youtube_url: 'https://youtube.com/@jodo',
    other_social_urls: [{ label: 'Threads', url: 'https://threads.net/@jodo' }],
  });

  assert.deepEqual(socials, [
    { key: 'instagram', label: 'Instagram', url: 'https://instagram.com/jodo' },
    { key: 'youtube', label: 'YouTube', url: 'https://youtube.com/@jodo' },
    { key: 'other-0', label: 'Threads', url: 'https://threads.net/@jodo' },
  ]);
});
