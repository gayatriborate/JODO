export const DUPLICATE_EMAIL_MESSAGE =
  'This email is already registered. Please use another email or log in to your existing account.';

const BACKEND_FIELD_MAP = {
  full_name: 'fullName',
  community_id: 'community',
  profile_photo: 'profilePhoto',
  age_range: 'ageRange',
};

const STEP_1_FIELDS = new Set(['fullName', 'mobile', 'email', 'profilePhoto']);
const STEP_2_FIELDS = new Set(['state', 'district', 'city', 'profession', 'language']);

export function normalizeRegistrationFieldError(field, rawMessage) {
  const message = String(Array.isArray(rawMessage) ? rawMessage[0] : rawMessage || '').trim();
  const lower = message.toLowerCase();

  if (field === 'email') {
    if (lower.includes('already been taken') || lower.includes('already registered')) {
      return DUPLICATE_EMAIL_MESSAGE;
    }
    if (lower.includes('valid email')) {
      return 'Enter a valid email address.';
    }
    if (lower.includes('required')) {
      return 'Email address is required.';
    }
  }

  if (field === 'mobile') {
    if (lower.includes('already been taken') || lower.includes('already registered')) {
      return 'This mobile number is already registered. Please use another number or log in.';
    }
    if (lower.includes('format is invalid') || lower.includes('regex')) {
      return 'Enter a valid 10-digit mobile number.';
    }
    if (lower.includes('required')) {
      return 'Mobile number is required.';
    }
  }

  if (field === 'fullName') {
    if (lower.includes('required')) {
      return 'Full name is required.';
    }
  }

  if (field === 'state' && lower.includes('required')) {
    return 'Please select your state.';
  }

  if (field === 'district' && lower.includes('required')) {
    return 'Please select your district.';
  }

  if (field === 'city' && lower.includes('required')) {
    return 'City/Village is required.';
  }

  if (field === 'community') {
    if (lower.includes('selected community') || lower.includes('invalid')) {
      return 'Please select an active community to join.';
    }
  }

  if (field === 'profilePhoto') {
    if (lower.includes('greater than') || lower.includes('max')) {
      return 'Profile picture size must not exceed 2 MB.';
    }
    if (lower.includes('must be an image') || lower.includes('must be a file of type')) {
      return 'Please upload a valid JPG, PNG, or WEBP image.';
    }
  }

  if (field === 'terms' && (lower.includes('accepted') || lower.includes('required'))) {
    return 'You must accept the terms and conditions.';
  }

  if (field === 'privacy' && (lower.includes('accepted') || lower.includes('required'))) {
    return 'You must accept the privacy policy.';
  }

  return message || 'Please check this field and try again.';
}

export function mapRegistrationServerErrors(error) {
  const status = error?.response?.status;
  const responseData = error?.response?.data;
  const serverErrors = responseData?.errors;

  if (serverErrors && typeof serverErrors === 'object') {
    const formattedErrors = {};

    Object.entries(serverErrors).forEach(([rawField, messages]) => {
      const frontendField = BACKEND_FIELD_MAP[rawField] || rawField;
      formattedErrors[frontendField] = normalizeRegistrationFieldError(frontendField, messages);
    });

    const isDuplicateEmail = formattedErrors.email === DUPLICATE_EMAIL_MESSAGE;
    const keys = Object.keys(formattedErrors);
    let targetStep = null;

    if (keys.some((key) => STEP_1_FIELDS.has(key))) {
      targetStep = 1;
    } else if (keys.some((key) => STEP_2_FIELDS.has(key))) {
      targetStep = 2;
    }

    return {
      errors: formattedErrors,
      isDuplicateEmail,
      targetStep,
    };
  }

  const fallbackMessage = String(responseData?.message || '').trim();
  if (
    status === 422 &&
    (fallbackMessage.toLowerCase().includes('email has already been taken') ||
      fallbackMessage.toLowerCase().includes('email is already registered'))
  ) {
    return {
      errors: { email: DUPLICATE_EMAIL_MESSAGE },
      isDuplicateEmail: true,
      targetStep: 1,
    };
  }

  return {
    errors: {
      form:
        fallbackMessage ||
        'Unable to process registration. Please check your details and try again.',
    },
    isDuplicateEmail: false,
    targetStep: null,
  };
}
