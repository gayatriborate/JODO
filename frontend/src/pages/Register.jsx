import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  User, Phone, Mail, MapPin, Briefcase, Languages, ArrowRight, ArrowLeft, CheckCircle2, Users, Shield, MailCheck,
} from 'lucide-react';

import { languages, indianStates } from '../data/india';
import { sendRegistrationOtp, verifyRegistrationOtp } from '../services/auth';
import { getCommunities, getDistricts, getStates } from '../services/userFeatures';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import BrandLogo from '../components/common/BrandLogo';
import {
  DUPLICATE_EMAIL_MESSAGE,
  mapRegistrationServerErrors,
} from '../utils/registrationValidation';

const STEPS = [
  { label: 'Personal Info', icon: <User size={16} /> },
  { label: 'Location & Work', icon: <MapPin size={16} /> },
  { label: 'Account Setup', icon: <Shield size={16} /> },
];

export default function Register() {
  const navigate = useNavigate();
  const location = useLocation();

const handleBack = () => {
  if (location.key !== 'default') {
    navigate(-1);
  } else {
    navigate('/');
  }
};
  const { setUser } = useAuth();
  const { t } = useLanguage();

  const [step, setStep] = useState(1);
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [profilePhoto, setProfilePhoto] = useState(null);
  const [errors, setErrors] = useState({});
  const [statusMessage, setStatusMessage] = useState('');

  const [communityOptions, setCommunityOptions] = useState([]);
  const [states, setStates] = useState([]);
  const [districts, setDistricts] = useState([]);

  const [form, setForm] = useState({
    fullName: '',
    mobile: '',
    email: '',
    state: '',
    district: '',
    city: '',
    profession: '',
    language: '',
    community: '',
    terms: false,
  });

  // Update form fields
  const update = (field, value) => {
    if (field === 'email' && value.trim().toLowerCase() !== form.email.trim().toLowerCase()) {
      setOtpSent(false);
      setOtp('');
    }
    setForm((prev) => {
      const next = { ...prev, [field]: value };

      if (field === 'state') {
        next.district = '';
      }

      return next;
    });

    setErrors((prev) => ({
      ...prev,
      [field]: '',
      form: '',
    }));
    setStatusMessage('');
  };

  // Load communities and states independently so one failed request does not block the other.
  useEffect(() => {
    let active = true;

    const loadRegistrationOptions = async () => {
      try {
        const response = await getCommunities({ per_page: 100 });
        if (!active) return;
        const rows = response.data?.data || response.data?.communities || [];
        setCommunityOptions(Array.isArray(rows) ? rows : []);
      } catch (error) {
  console.error('Community loading error:', error);

  const status = error?.response?.status;
  const details = status
    ? `Community API Error (${status}): ${JSON.stringify(error.response.data)}`
    : `Community Network Error: ${error?.message || 'Unknown error'}`;

  if (active) {
    setErrors((current) => ({
      ...current,
      community: details,
    }));
  }
}

      try {
        const response = await getStates();
        if (!active) return;
        const rows = response.data?.data || response.data?.states || [];
        setStates(Array.isArray(rows) && rows.length ? rows : indianStates.map((item, index) => ({ id: `local-${index + 1}`, name: item.name })));
      } catch (error) {
        console.error('State loading error:', error);
        if (active) setStates(indianStates.map((item, index) => ({ id: `local-${index + 1}`, name: item.name })));
      }
    };

    loadRegistrationOptions();
    return () => { active = false; };
  }, []);

  // Load districts from API; use local data when the selected state has no API districts.
  useEffect(() => {
    const selectedState = states.find((item) => item.name === form.state);
    if (!selectedState) {
      setDistricts([]);
      return undefined;
    }

    let active = true;
    const loadDistricts = async () => {
      let rows = [];
      if (!String(selectedState.id).startsWith('local-')) {
        try {
          const response = await getDistricts(selectedState.id);
          rows = response.data?.data || response.data?.districts || [];
        } catch (error) {
          console.warn('District API failed; using local district data.', error);
        }
      }

      if (!Array.isArray(rows) || rows.length === 0) {
        const localState = indianStates.find((item) => item.name.toLowerCase() === selectedState.name.toLowerCase());
        rows = (localState?.districts || []).map((name, index) => ({ id: `${selectedState.id}-${index + 1}`, name }));
      }

      if (active) setDistricts(rows);
    };

    loadDistricts();
    return () => { active = false; };
  }, [form.state, states]);

  // Validation
  const validateStep = (currentStep) => {
    const errs = {};

    if (currentStep === 1) {
      if (!form.fullName.trim()) {
        errs.fullName = t('Full name is required.');
      } else if (form.fullName.trim().length < 2) {
        errs.fullName = t('Name must be at least 2 characters.');
      }

      if (!form.mobile.trim()) {
        errs.mobile = t('Mobile number is required.');
      } else if (!/^\d{10}$/.test(form.mobile.trim())) {
        errs.mobile = t('Enter a valid 10-digit mobile number.');
      }

      if (!form.email.trim()) {
        errs.email = t('Email address is required.');
      } else if (
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())
      ) {
        errs.email = t('Enter a valid email address.');
      }
    }

    if (currentStep === 2) {
      if (!form.state) {
        errs.state = t('Please select your state.');
      }

      if (!form.district) {
        errs.district = t('Please select your district.');
      }

      if (!form.city.trim()) {
        errs.city = t('City/Village is required.');
      }
    }

    if (currentStep === 3) {
      if (!form.community) {
        errs.community = t('Please select a community to join.');
      }

      if (!form.terms) {
        errs.terms = t('You must accept the terms and conditions.');
      }
    }

    return errs;
  };

  // Next step
  const nextStep = () => {
    const validationErrors = validateStep(step);

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setStatusMessage('');
    setStep((current) => Math.min(current + 1, 3));
  };

  // Previous step
  const prevStep = () => {
    setErrors({});
    setStatusMessage('');
    setStep((current) => Math.max(current - 1, 1));
  };

  // Send registration OTP, then verify it to create the account.
  const handleSubmit = async (event) => {
    event.preventDefault();
    const validationErrors = validateStep(3);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setStatusMessage('');
      return;
    }

    setSubmitting(true);
    setErrors({});
    setStatusMessage('');
    try {
      const selectedCommunity = communityOptions.find(
        (community) => String(community.name) === form.community
      );

      if (!otpSent) {
        const response = await sendRegistrationOtp({
          fullName: form.fullName.trim(),
          email: form.email.trim(),
          mobile: form.mobile.trim(),
          state: form.state,
          district: form.district,
          city: form.city.trim(),
          profession: form.profession.trim(),
          language: form.language,
          communityId: selectedCommunity?.id || '',
          profilePhoto,
        });
        setOtpSent(true);
        setStatusMessage(response.data?.message || t('OTP sent. Please check your email.'));
        return;
      }

      if (!/^\d{6}$/.test(otp.trim())) {
        setErrors({ otp: t('Enter the 6-digit OTP sent to your email.') });
        return;
      }

      const response = await verifyRegistrationOtp(form.email, otp);
      if (response.data?.user) {
        setUser(response.data.user);
        navigate('/dashboard', { replace: true });
      } else {
        setErrors({ form: t('Account created, but user information was not returned. Please sign in.') });
      }
    } catch (error) {
      const mapped = mapRegistrationServerErrors(error);
      if (!otpSent) {
        setOtpSent(false);
      }
      const localizedErrors = Object.fromEntries(
        Object.entries(mapped.errors || {}).map(([field, msg]) => [field, t(msg)])
      );
      setErrors(localizedErrors);
      if (mapped.targetStep) {
        setStep(mapped.targetStep);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    setSubmitting(true);
    setErrors({});
    setStatusMessage('');
    try {
      const selectedCommunity = communityOptions.find((community) => String(community.name) === form.community);
      const response = await sendRegistrationOtp({
        fullName: form.fullName.trim(), email: form.email.trim(), mobile: form.mobile.trim(),
        state: form.state, district: form.district, city: form.city.trim(),
        profession: form.profession.trim(), language: form.language,
        communityId: selectedCommunity?.id || '', profilePhoto,
      });
      setStatusMessage(response.data?.message || 'A new OTP has been sent.');
    } catch (error) {
      const mapped = mapRegistrationServerErrors(error);
      setErrors(mapped.errors);
      if (mapped.targetStep) {
        setStep(mapped.targetStep);
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Input class with error state
  const inputCls = (field) =>
    `input-field ${errors[field] ? '!border-red-400 !ring-red-100' : ''}`;

  return (
    <div className="flex min-h-screen items-center justify-center bg-navy-50 px-4 py-12">
      <div className="w-full max-w-lg">
      <button
  type="button"
  onClick={handleBack}
  className="mb-5 inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-navy-700 transition-colors hover:bg-navy-100 hover:text-navy-900"
>
  <ArrowLeft size={18} />
  {t('Back')}
</button>

        {/* Branding */}
        <div className="text-center mb-8">
          <Link to="/" className="inline-block">
            <BrandLogo variant="auth" />
          </Link>
        </div>

        {/* Card */}
        <div className="rounded-2xl border border-navy-100 bg-white p-6 sm:p-9">
          <h2 className="text-2xl font-bold text-navy-900 text-center">
            Create Your Account
          </h2>

          <p className="text-navy-500 text-center text-sm mt-1">
            {t('Join the JODO movement in 3 simple steps')}
          </p>

          <p className="mt-3 rounded-lg bg-saffron-50 p-3 text-center text-xs text-navy-600">
            {t('Account details are securely submitted to the JODO Laravel server.')}
          </p>

          {/* Step Indicator */}
          <div className="mt-8 mb-10">
            <div className="flex items-center justify-between">
              {STEPS.map((item, index) => {
                const number = index + 1;
                const done = step > number;
                const active = step === number;

                return (
                  <div
                    key={number}
                    className="flex-1 flex flex-col items-center relative"
                  >
                    {index > 0 && (
                      <div
                        className={`absolute top-4 -left-1/2 w-full h-0.5 ${
                          step > index
                            ? 'bg-saffron-500'
                            : 'bg-navy-200'
                        }`}
                      />
                    )}

                    <div
                      className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-colors ${
                        done
                          ? 'bg-growth-600 text-white'
                          : active
                          ? 'bg-saffron-500 text-navy-900'
                          : 'bg-navy-100 text-navy-500'
                      }`}
                    >
                      {done ? <CheckCircle2 size={18} /> : number}
                    </div>

                    <span
                      className={`mt-2 text-xs font-medium ${
                        active ? 'text-saffron-600' : 'text-navy-400'
                      }`}
                    >
                      {t(item.label)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <form onSubmit={handleSubmit} noValidate>
            {statusMessage && (
              <p role="status" className="mb-5 rounded-lg bg-saffron-50 p-3 text-center text-xs text-navy-700">
                {statusMessage}
              </p>
            )}

            {/* Hidden username for password manager accessibility */}
            <input
              type="text"
              name="username"
              autoComplete="username"
              value={form.email}
              readOnly
              tabIndex={-1}
              aria-hidden="true"
              className="hidden"
            />

            {/* General server error */}
            {errors.form && (
              <div
                role="alert"
                className="mb-5 rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-600"
              >
                {errors.form}
              </div>
            )}

            {/* Step 1: Personal Info */}
            {step === 1 && (
              <div className="space-y-5">

                {/* Full Name */}
                <div>
                  <label className="block text-sm font-medium text-navy-700 mb-1.5">
                    {t('Full Name *')}
                  </label>

                  <div className="relative">
                    <User
                      size={18}
                      className="absolute left-4 top-1/2 -translate-y-1/2 text-navy-400"
                    />

                    <input
                      type="text"
                      name="full_name"
                      autoComplete="name"
                      value={form.fullName}
                      onChange={(event) =>
                        update('fullName', event.target.value)
                      }
                      placeholder={t('Enter your full name')}
                      className={`${inputCls('fullName')} !pl-11`}
                    />
                  </div>

                  {errors.fullName && (
                    <p className="text-red-500 text-xs mt-1">
                      {errors.fullName}
                    </p>
                  )}
                </div>

                {/* Mobile */}
                <div>
                  <label className="block text-sm font-medium text-navy-700 mb-1.5">
                    {t('Mobile Number *')}
                  </label>

                  <div className="relative">
                    <Phone
                      size={18}
                      className="absolute left-4 top-1/2 -translate-y-1/2 text-navy-400"
                    />

                    <input
                      type="tel"
                      name="mobile"
                      autoComplete="tel"
                      inputMode="numeric"
                      value={form.mobile}
                      onChange={(event) =>
                        update('mobile', event.target.value.replace(/\D/g, '').slice(0, 10))
                      }
                      placeholder={t('10-digit mobile number')}
                      maxLength={10}
                      className={`${inputCls('mobile')} !pl-11`}
                    />
                  </div>

                  {errors.mobile && (
                    <p className="text-red-500 text-xs mt-1">
                      {errors.mobile}
                    </p>
                  )}
                </div>

                {/* Email */}
                <div>
                  <label className="block text-sm font-medium text-navy-700 mb-1.5">
                    {t('Email *')}
                  </label>

                  <div className="relative">
                    <Mail
                      size={18}
                      className="absolute left-4 top-1/2 -translate-y-1/2 text-navy-400"
                    />

                    <input
                      type="email"
                      name="email"
                      autoComplete="email"
                      value={form.email}
                      onChange={(event) =>
                        update('email', event.target.value)
                      }
                      placeholder={t('Enter your email address')}
                      className={`${inputCls('email')} !pl-11`}
                    />
                  </div>

                  {errors.email && (
                    <div role="alert" className="mt-1.5 text-xs text-red-600">
                      <p>{errors.email}</p>
                      {(errors.email === DUPLICATE_EMAIL_MESSAGE || errors.email === t(DUPLICATE_EMAIL_MESSAGE)) && (
                        <Link
                          to="/login"
                          className="mt-1 inline-flex items-center gap-1 font-semibold text-saffron-600 hover:text-saffron-700 underline"
                        >
                          {t('Log in to your existing account')} <ArrowRight size={12} />
                        </Link>
                      )}
                    </div>
                  )}
                </div>

                {/* Profile Photo */}
                <div>
                  <label
                    htmlFor="profile-photo"
                    className="block text-sm font-medium text-navy-700 mb-1.5"
                  >
                    {t('Profile Picture')}
                    <span className="text-navy-400"> {t('(Optional)')}</span>
                  </label>

                  <input
                    id="profile-photo"
                    type="file"
                    accept="image/*"
                    onChange={(event) => {
                      setProfilePhoto(event.target.files?.[0] || null);
                      setErrors((prev) => ({ ...prev, profilePhoto: '', form: '' }));
                    }}
                    className={`${inputCls('profilePhoto')} text-sm`}
                  />

                  {errors.profilePhoto && (
                    <p className="text-red-500 text-xs mt-1">
                      {errors.profilePhoto}
                    </p>
                  )}

                  {profilePhoto && (
                    <p className="mt-1 text-xs text-navy-500">
                      {t('{filename} — selected for registration.', { filename: profilePhoto.name })}
                    </p>
                  )}
                </div>

              </div>
            )}

            {/* Step 2: Location & Work */}
            {step === 2 && (
              <div className="space-y-5">

                {/* State */}
                <div>
                  <label className="block text-sm font-medium text-navy-700 mb-1.5">
                    {t('State / UT *')}
                  </label>

                  <select
                    name="state"
                    value={form.state}
                    onChange={(event) =>
                      update('state', event.target.value)
                    }
                    className={inputCls('state')}
                  >
                    <option value="">{t('Select your state')}</option>

                    {states.map((state) => (
                      <option key={state.name} value={state.name}>
                        {state.name}
                      </option>
                    ))}
                  </select>

                  {errors.state && (
                    <p className="text-red-500 text-xs mt-1">
                      {errors.state}
                    </p>
                  )}
                </div>

                {/* District */}
                <div>
                  <label className="block text-sm font-medium text-navy-700 mb-1.5">
                    {t('District *')}
                  </label>

                  <select
                    name="district"
                    value={form.district}
                    onChange={(event) =>
                      update('district', event.target.value)
                    }
                    className={inputCls('district')}
                    disabled={!form.state}
                  >
                    <option value="">
                      {form.state
                        ? t('Select your district')
                        : t('Select state first')}
                    </option>

                    {districts.map((district) => (
                      <option key={district.id} value={district.name}>
                        {district.name}
                      </option>
                    ))}
                  </select>

                  {errors.district && (
                    <p className="text-red-500 text-xs mt-1">
                      {errors.district}
                    </p>
                  )}
                </div>

                {/* City */}
                <div>
                  <label className="block text-sm font-medium text-navy-700 mb-1.5">
                    {t('City / Village *')}
                  </label>

                  <input
                    type="text"
                    name="city"
                    autoComplete="address-level2"
                    value={form.city}
                    onChange={(event) =>
                      update('city', event.target.value)
                    }
                    placeholder={t('Enter your city or village')}
                    className={inputCls('city')}
                  />

                  {errors.city && (
                    <p className="text-red-500 text-xs mt-1">
                      {errors.city}
                    </p>
                  )}
                </div>

                {/* Profession */}
                <div>
                  <label className="block text-sm font-medium text-navy-700 mb-1.5">
                    {t('Profession')}
                    <span className="text-navy-400"> {t('(Optional)')}</span>
                  </label>

                  <div className="relative">
                    <Briefcase
                      size={18}
                      className="absolute left-4 top-1/2 -translate-y-1/2 text-navy-400"
                    />

                    <input
                      type="text"
                      name="profession"
                      value={form.profession}
                      onChange={(event) =>
                        update('profession', event.target.value)
                      }
                      placeholder={t('e.g. Teacher, Farmer, Engineer')}
                      className={`${inputCls('community')} !pl-11`}
                    />
                  </div>
                </div>

                {/* Language */}
                <div>
                  <label className="block text-sm font-medium text-navy-700 mb-1.5">
                    {t('Preferred Language')}
                    <span className="text-navy-400"> {t('(Optional)')}</span>
                  </label>

                  <div className="relative">
                    <Languages
                      size={18}
                      className="absolute left-4 top-1/2 -translate-y-1/2 text-navy-400"
                    />

                    <select
                      name="language"
                      value={form.language}
                      onChange={(event) =>
                        update('language', event.target.value)
                      }
                      className={`${inputCls('community')} !pl-11`}
                    >
                      <option value="">{t('Select language')}</option>

                      {languages.map((language) => (
                        <option key={language} value={language}>
                          {language}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

              </div>
            )}

            {/* Step 3: Account Setup */}
            {step === 3 && (
              <div className="space-y-5">

                {/* Community */}
                <div>
                  <label className="block text-sm font-medium text-navy-700 mb-1.5">
                    {t('Select Community')} <span className="text-red-500">*</span>
                    <span className="block text-xs text-growth-600 mt-1">{t('Your first community join is FREE.')}</span>
                  </label>

                  <div className="relative">
                    <Users
                      size={18}
                      className="absolute left-4 top-1/2 -translate-y-1/2 text-navy-400"
                    />

                    <select
                      name="community"
                      required
                      value={form.community}
                      onChange={(event) =>
                        update('community', event.target.value)
                      }
                      className={`${inputCls('community')} !pl-11`}
                    >
                      <option value="">{t('Choose a community to join')}</option>

                      {communityOptions.map((community) => (
                        <option
                          key={community.id}
                          value={community.name}
                        >
                          {community.icon} {community.name}
                          {community.hindi ? ` — ${community.hindi}` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  {errors.community && (
                    <p className="text-red-500 text-xs mt-1">
                      {errors.community}
                    </p>
                  )}
                </div>

                {/* Email OTP verification */}
                <div>
                  <div className="rounded-lg bg-saffron-50 p-3 text-sm text-navy-700">
                    <div className="flex items-center gap-2 font-semibold"><MailCheck size={18} /> {t('Verify your email address')}</div>
                    <p className="mt-1 text-xs">{t('We will send a 6-digit OTP to {email}.', { email: form.email || t('your email address') })}</p>
                  </div>
                  {otpSent && (
                    <div className="mt-4">
                      <label className="block text-sm font-medium text-navy-700 mb-1.5">{t('Enter 6-Digit OTP *')}</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        value={otp}
                        onChange={(event) => { setOtp(event.target.value.replace(/\D/g, '').slice(0, 6)); setErrors((prev) => ({ ...prev, otp: '', form: '' })); }}
                        placeholder={t('Enter OTP sent to your email')}
                        className={`${inputCls('otp')} tracking-[0.3em]`}
                      />
                      {errors.otp && <p className="text-red-500 text-xs mt-1">{errors.otp}</p>}
                      <button type="button" onClick={handleResendOtp} disabled={submitting} className="mt-2 text-sm text-saffron-600 hover:text-saffron-700 font-medium disabled:opacity-60">{t('Resend OTP')}</button>
                    </div>
                  )}
                </div>

                {/* Terms */}
                <div>
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      name="terms"
                      checked={form.terms}
                      onChange={(event) =>
                        update('terms', event.target.checked)
                      }
                      className="w-4 h-4 mt-1 rounded border-navy-300 text-saffron-500 focus:ring-saffron-300"
                    />

                    <span className="text-sm text-navy-600">
                      {t('I agree to the')}{' '}
                      <span className="text-saffron-600 font-medium">
                        {t('Terms of Service')}
                      </span>{' '}
                      {t('and')}{' '}
                      <span className="text-saffron-600 font-medium">
                        {t('Privacy Policy')}
                      </span>{' '}
                      {t('of JODO.')}
                    </span>
                  </label>

                  {errors.terms && (
                    <p className="text-red-500 text-xs mt-1">
                      {errors.terms}
                    </p>
                  )}
                </div>

              </div>
            )}

            {/* Navigation Buttons */}
            <div className="flex items-center justify-between mt-8 gap-4">
              {step > 1 ? (
                <button
                  type="button"
                  onClick={prevStep}
                  className="btn-secondary flex-1"
                >
                  <ArrowLeft size={16} /> {t('Back')}
                </button>
              ) : (
                <div className="flex-1" />
              )}

              {step < 3 ? (
                <button
                  type="button"
                  onClick={nextStep}
                  className="btn-primary flex-1"
                >
                  {t('Next')} <ArrowRight size={16} />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary flex-1 disabled:opacity-60"
                >
                  {submitting ? (
                    <span className="flex items-center justify-center gap-2">
                      <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      {t('Creating…')}
                    </span>
                  ) : (
                    <span className="flex items-center justify-center gap-2">
                      <CheckCircle2 size={18} /> {otpSent ? t('Verify OTP & Create Account') : t('Send Registration OTP')}
                    </span>
                  )}
                </button>
              )}
            </div>

          </form>

          {/* Login link */}
          <div className="relative my-7">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-navy-100" />
            </div>

            <div className="relative flex justify-center">
              <span className="bg-white px-3 text-sm text-navy-400">
                {t('Already have an account?')}
              </span>
            </div>
          </div>

          <Link to="/login" className="btn-secondary w-full !py-3">
            {t('Sign In Instead')} <ArrowRight size={16} />
          </Link>
        </div>

        <p className="text-center text-xs text-navy-400 mt-6">
          {t("JODO — India's Citizen Participation Platform 🇮🇳")}
        </p>

      </div>
    </div>
  );
}
