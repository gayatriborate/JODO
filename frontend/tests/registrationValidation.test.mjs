import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DUPLICATE_EMAIL_MESSAGE,
  mapRegistrationServerErrors,
} from '../src/utils/registrationValidation.js';

test('maps backend 422 duplicate email response to exact friendly message and step 1', () => {
  const result = mapRegistrationServerErrors({
    response: {
      status: 422,
      data: {
        message: 'The email has already been taken.',
        errors: {
          email: ['The email has already been taken.'],
        },
      },
    },
  });

  assert.equal(result.isDuplicateEmail, true);
  assert.equal(result.targetStep, 1);
  assert.equal(result.errors.email, DUPLICATE_EMAIL_MESSAGE);
  assert.equal(result.errors.form, undefined);
});

test('maps invalid email format and duplicate mobile validation cleanly', () => {
  const invalidEmail = mapRegistrationServerErrors({
    response: {
      status: 422,
      data: {
        message: 'The email field must be a valid email address.',
        errors: {
          email: ['The email field must be a valid email address.'],
        },
      },
    },
  });
  assert.equal(invalidEmail.isDuplicateEmail, false);
  assert.equal(invalidEmail.targetStep, 1);
  assert.equal(invalidEmail.errors.email, 'Enter a valid email address.');

  const duplicateMobile = mapRegistrationServerErrors({
    response: {
      status: 422,
      data: {
        message: 'The mobile has already been taken.',
        errors: {
          mobile: ['The mobile has already been taken.'],
        },
      },
    },
  });
  assert.equal(duplicateMobile.targetStep, 1);
  assert.equal(
    duplicateMobile.errors.mobile,
    'This mobile number is already registered. Please use another number or log in.'
  );
});

test('maps missing step 2, step 3, and photo errors to friendly messages and target steps', () => {
  const step2Result = mapRegistrationServerErrors({
    response: {
      status: 422,
      data: {
        errors: {
          state: ['The state field is required.'],
          district: ['The district field is required.'],
          city: ['The city field is required.'],
        },
      },
    },
  });
  assert.equal(step2Result.targetStep, 2);
  assert.equal(step2Result.errors.state, 'Please select your state.');
  assert.equal(step2Result.errors.district, 'Please select your district.');
  assert.equal(step2Result.errors.city, 'City/Village is required.');

  const step3Result = mapRegistrationServerErrors({
    response: {
      status: 422,
      data: {
        errors: {
          community_id: ['The selected community id is invalid.'],
          terms: ['The terms field must be accepted.'],
        },
      },
    },
  });
  assert.equal(step3Result.targetStep, null);
  assert.equal(step3Result.errors.community, 'Please select an active community to join.');
  assert.equal(step3Result.errors.terms, 'You must accept the terms and conditions.');
});

test('handles non-422 fallback errors without leaking raw objects', () => {
  const networkFailure = mapRegistrationServerErrors({
    response: {
      status: 429,
      data: {
        message: 'Too many OTP requests. Please wait a minute.',
      },
    },
  });
  assert.equal(networkFailure.isDuplicateEmail, false);
  assert.equal(networkFailure.targetStep, null);
  assert.equal(networkFailure.errors.form, 'Too many OTP requests. Please wait a minute.');
});
