import test from 'node:test';
import assert from 'node:assert/strict';

import i18n, { buildI18nextResources } from '../src/i18n/i18n.js';
import {
  DEFAULT_LANGUAGE,
  LANGUAGE_OPTIONS,
  LANGUAGE_STORAGE_KEY,
  SUPPORTED_LANGUAGES,
  TRANSLATIONS,
  getIntlLocale,
  getStoredLanguage,
  normalizeLanguage,
  saveStoredLanguage,
  translateText,
} from '../src/i18n/translations.js';
import {
  DUPLICATE_EMAIL_MESSAGE,
  normalizeRegistrationFieldError,
} from '../src/utils/registrationValidation.js';

function createMemoryStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
  };
}

test('language configuration defaults to English and provides all 3 requested languages', () => {
  assert.equal(DEFAULT_LANGUAGE, 'en');
  assert.deepEqual(SUPPORTED_LANGUAGES, ['en', 'mr', 'hi']);
  assert.deepEqual(
    LANGUAGE_OPTIONS.map((option) => ({ code: option.code, label: option.label })),
    [
      { code: 'en', label: 'English' },
      { code: 'mr', label: 'मराठी' },
      { code: 'hi', label: 'हिंदी' },
    ]
  );
  assert.equal(getIntlLocale('en'), 'en-IN');
  assert.equal(getIntlLocale('mr'), 'mr-IN');
  assert.equal(getIntlLocale('hi'), 'hi-IN');
});

test('language normalization and storage persistence handle valid and invalid values safely', () => {
  assert.equal(normalizeLanguage(undefined), 'en');
  assert.equal(normalizeLanguage('fr'), 'en');
  assert.equal(normalizeLanguage(' MR '), 'mr');
  assert.equal(normalizeLanguage('HI'), 'hi');

  const storage = createMemoryStorage();
  assert.equal(getStoredLanguage(storage), 'en');

  assert.equal(saveStoredLanguage('mr', storage), 'mr');
  assert.equal(storage.getItem(LANGUAGE_STORAGE_KEY), 'mr');
  assert.equal(getStoredLanguage(storage), 'mr');

  assert.equal(saveStoredLanguage('hi', storage), 'hi');
  assert.equal(getStoredLanguage(storage), 'hi');

  assert.equal(saveStoredLanguage('unknown', storage), 'en');
  assert.equal(getStoredLanguage(storage), 'en');
});

test('translateText translates major JODO sections in Marathi and Hindi and preserves dynamic placeholders', () => {
  const requiredKeys = [
    'Home',
    'About Us',
    'Communities',
    "People's Voice",
    'India Network',
    'Events',
    'Reports',
    'Leadership & Ideas',
    'Citizen Dashboard',
    'Website Management',
    'Administrator Management',
    'Platform Settings',
    'Website Logo',
    'Notifications',
    'Upcoming Events',
    'Operational Reports',
    'Community Payments',
    'Create Announcement',
    'What would you like to do today?',
    'My Overview',
    'Community Activity Feed',
    'My Submitted Issues',
    'Share an Idea',
    'Raise an Issue',
    'Active memberships',
    'Pending approval',
    'Issues, ideas & events',
    'Citizen Portal',
    'MAIN MENU',
    'ACCOUNT',
    'Ideas & Leadership',
    'Profile & Settings',
    'Collapse sidebar',
    'Expand sidebar',
    'Portal Menu',
    'Close menu',
    'Select a Community for Discussions',
    'Select a Community for Announcements',
    'Open Chat',
    'View Announcements',
    'Filter Dashboard Feed',
    'Raise New Issue',
    'Recent Activity',
    'Your citizen portal at a glance.',
    'Quick Links',
    'Social Media',
    'Contact Us',
    'Terms & Conditions',
    'Official Contact Information',
    'Send a Message',
    'Contact & Social Info',
    'Contact Messages',
    'Reply via Email',
    'JODO — Connecting India',
    'Events · Shared Change',
    'Public Leadership and Ideas',
    'Voice of the People',
    'Reports and Analysis',
    "Let's Connect India.",
    'What is JODO?',
    'What JODO Means',
    'Stronger Together',
  ];

  for (const key of requiredKeys) {
    assert.equal(translateText('en', key), key);
    const mrValue = translateText('mr', key);
    const hiValue = translateText('hi', key);
    assert.ok(mrValue && mrValue !== key, `Missing Marathi translation for "${key}"`);
    assert.ok(hiValue && hiValue !== key, `Missing Hindi translation for "${key}"`);
  }

  assert.equal(translateText('mr', '{count} unread', { count: 4 }), '4 न वाचलेल्या');
  assert.equal(translateText('hi', '{count} unread', { count: 4 }), '4 अपठित');

  // Citizen-submitted UGC or unknown strings pass through untouched.
  const userPost = 'Street light repair requested near Ward 14 school.';
  assert.equal(translateText('mr', userPost), userPost);
  assert.equal(translateText('hi', userPost), userPost);
});

test('all normalized registration validation messages have Marathi and Hindi translations', () => {
  const sampleMessages = [
    DUPLICATE_EMAIL_MESSAGE,
    normalizeRegistrationFieldError('email', 'The email must be a valid email address.'),
    normalizeRegistrationFieldError('email', 'The email field is required.'),
    normalizeRegistrationFieldError('mobile', 'The mobile has already been taken.'),
    normalizeRegistrationFieldError('mobile', 'The mobile format is invalid.'),
    normalizeRegistrationFieldError('mobile', 'The mobile field is required.'),
    normalizeRegistrationFieldError('fullName', 'The full name field is required.'),
    normalizeRegistrationFieldError('state', 'The state field is required.'),
    normalizeRegistrationFieldError('district', 'The district field is required.'),
    normalizeRegistrationFieldError('city', 'The city field is required.'),
    normalizeRegistrationFieldError('community', 'The selected community is invalid.'),
    normalizeRegistrationFieldError('profilePhoto', 'The photo must not be greater than 2048 kilobytes.'),
    normalizeRegistrationFieldError('profilePhoto', 'The photo must be a file of type jpg.'),
    normalizeRegistrationFieldError('terms', 'The terms field must be accepted.'),
    normalizeRegistrationFieldError('privacy', 'The privacy field must be accepted.'),
    normalizeRegistrationFieldError('unknown', ''),
  ];

  for (const message of sampleMessages) {
    const entry = TRANSLATIONS[message];
    assert.ok(entry?.mr, `Missing Marathi translation for validation message: "${message}"`);
    assert.ok(entry?.hi, `Missing Hindi translation for validation message: "${message}"`);
  }
});

test('i18next switches across en, mr, and hi cleanly with single-brace interpolation and UGC passthrough', async () => {
  const resources = buildI18nextResources();
  assert.ok(resources.en?.translation['About Us']);
  assert.ok(resources.mr?.translation['About Us']);
  assert.ok(resources.hi?.translation['About Us']);

  await i18n.changeLanguage('en');
  assert.equal(i18n.t('About Us'), 'About Us');

  await i18n.changeLanguage('mr');
  assert.equal(i18n.t('About Us'), resources.mr.translation['About Us']);
  assert.equal(i18n.t('{count} unread', { count: 3 }), '3 न वाचलेल्या');
  assert.equal(i18n.t('Citizen wrote issue text'), 'Citizen wrote issue text');

  await i18n.changeLanguage('hi');
  assert.equal(i18n.t('About Us'), resources.hi.translation['About Us']);
  assert.equal(i18n.t('{count} unread', { count: 3 }), '3 अपठित');
  assert.equal(i18n.t('Citizen wrote issue text'), 'Citizen wrote issue text');

  await i18n.changeLanguage('en');
});
