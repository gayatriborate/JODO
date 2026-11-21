import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  User, Phone, Mail, MapPin, Briefcase, Languages, Lock,
  Eye, EyeOff, ArrowRight, ArrowLeft, CheckCircle2, Users, Shield,
} from 'lucide-react';
import { indianStates, languages } from '../data/india';
import { communities } from '../data/communities';
import { readDemoIds, writeDemoIds } from '../data/demoState';

const STEPS = [
  { label: 'Personal Info', icon: <User size={16} /> },
  { label: 'Location & Work', icon: <MapPin size={16} /> },
  { label: 'Account Setup', icon: <Shield size={16} /> },
];

export default function Register() {
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [profilePhoto, setProfilePhoto] = useState(null);
  const [errors, setErrors] = useState({});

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
    password: '',
    confirmPassword: '',
    terms: false,
  });

  const update = (field, value) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      // reset district when state changes
      if (field === 'state') next.district = '';
      return next;
    });
    setErrors((prev) => ({ ...prev, [field]: '' }));
  };

  const selectedState = indianStates.find((s) => s.name === form.state);
  const districts = selectedState ? selectedState.districts : [];

  /* ── Validation ── */
  const validateStep = (s) => {
    const errs = {};
    if (s === 1) {
      if (!form.fullName.trim()) errs.fullName = 'Full name is required.';
      else if (form.fullName.trim().length < 2) errs.fullName = 'Name must be at least 2 characters.';
      if (!form.mobile.trim()) errs.mobile = 'Mobile number is required.';
      else if (!/^\d{10}$/.test(form.mobile.trim())) errs.mobile = 'Enter a valid 10-digit mobile number.';
      if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errs.email = 'Enter a valid email address.';
    }
    if (s === 2) {
      if (!form.state) errs.state = 'Please select your state.';
      if (!form.district) errs.district = 'Please select your district.';
      if (!form.city.trim()) errs.city = 'City/Village is required.';
    }
    if (s === 3) {
      if (!form.password) errs.password = 'Password is required.';
      else if (form.password.length < 6) errs.password = 'Password must be at least 6 characters.';
      if (!form.confirmPassword) errs.confirmPassword = 'Please confirm your password.';
      else if (form.password !== form.confirmPassword) errs.confirmPassword = 'Passwords do not match.';
      if (!form.terms) errs.terms = 'You must accept the terms and conditions.';
    }
    return errs;
  };

  const nextStep = () => {
    const errs = validateStep(step);
    if (Object.keys(errs).length) {
      setErrors(errs);
      return;
    }
    setStep((s) => Math.min(s + 1, 3));
  };

  const prevStep = () => setStep((s) => Math.max(s - 1, 1));

  const handleSubmit = (e) => {
    e.preventDefault();
    const errs = validateStep(3);
    if (Object.keys(errs).length) {
      setErrors(errs);
      return;
    }
    setSubmitting(true);
    setTimeout(() => {
      localStorage.setItem('jodo_logged_in', 'true');
      localStorage.setItem('jodo_user_name', form.fullName.trim());
      localStorage.setItem('jodo_user_email', form.email.trim());
      localStorage.setItem('jodo_user_profession', form.profession.trim());
      localStorage.setItem('jodo_user_state', form.state);
      localStorage.setItem('jodo_user_district', form.district);
      localStorage.setItem('jodo_user_city', form.city.trim());
      localStorage.setItem('jodo_user_language', form.language);
      localStorage.setItem('jodo_profile_photo_name', profilePhoto?.name || '');
      const selectedCommunity = communities.find((community) => community.name === form.community);
      if (selectedCommunity) {
        const joined = readDemoIds('jodo_joined_communities', ['1', '3', '5', '11']);
        joined.add(String(selectedCommunity.id));
        writeDemoIds('jodo_joined_communities', joined);
      }
      navigate('/dashboard');
    }, 800);
  };

  /* helper for input class with error state */
  const inputCls = (field) =>
    `input-field ${errors[field] ? '!border-red-400 !ring-red-100' : ''}`;

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-navy-50 via-warm-50 to-saffron-50 px-4 py-16">
      <div className="fixed -top-32 -right-32 w-96 h-96 rounded-full bg-saffron-200/30 blur-3xl pointer-events-none" />
      <div className="fixed -bottom-32 -left-32 w-80 h-80 rounded-full bg-growth-200/20 blur-3xl pointer-events-none" />

      <div className="w-full max-w-lg relative z-10">
        {/* Branding */}
        <div className="text-center mb-8">
          <Link to="/" className="inline-block">
            <h1 className="text-4xl font-extrabold text-navy-900 tracking-tight">
              JO<span className="text-saffron-500">DO</span>
            </h1>
            <p className="text-saffron-500 text-sm font-medium mt-0.5" style={{ fontFamily: 'var(--font-hindi)' }}>
              जोड़ो — भारत को जोड़ें
            </p>
          </Link>
        </div>

        {/* Card */}
        <div className="bg-white rounded-3xl shadow-xl border border-navy-100/50 p-8 sm:p-10">
          <h2 className="text-2xl font-bold text-navy-900 text-center">Create Your Account</h2>
          <p className="text-navy-500 text-center text-sm mt-1">
            Join the JODO movement in 3 simple steps
          </p>
          <p className="mt-3 rounded-lg bg-saffron-50 p-3 text-center text-xs text-navy-600">
            Frontend-only demo: details stay in this browser and are not submitted to a service.
          </p>

          {/* ─── Step Indicator ─── */}
          <div className="mt-8 mb-10">
            <div className="flex items-center justify-between">
              {STEPS.map((s, i) => {
                const num = i + 1;
                const done = step > num;
                const active = step === num;
                return (
                  <div key={num} className="flex-1 flex flex-col items-center relative">
                    {/* connector line */}
                    {i > 0 && (
                      <div
                        className={`absolute top-4 -left-1/2 w-full h-0.5 ${
                          step > i ? 'bg-saffron-500' : 'bg-navy-200'
                        }`}
                      />
                    )}
                    <div
                      className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-colors ${
                        done
                          ? 'bg-growth-500 text-white'
                          : active
                          ? 'bg-saffron-500 text-white'
                          : 'bg-navy-100 text-navy-500'
                      }`}
                    >
                      {done ? <CheckCircle2 size={18} /> : num}
                    </div>
                    <span className={`mt-2 text-xs font-medium ${active ? 'text-saffron-600' : 'text-navy-400'}`}>
                      {s.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <form onSubmit={handleSubmit}>
            {/* ─── Step 1 ─── */}
            {step === 1 && (
              <div className="space-y-5">
                {/* Full Name */}
                <div>
                  <label className="block text-sm font-medium text-navy-700 mb-1.5">Full Name *</label>
                  <div className="relative">
                    <User size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-navy-400" />
                    <input
                      type="text"
                      value={form.fullName}
                      onChange={(e) => update('fullName', e.target.value)}
                      placeholder="Enter your full name"
                      className={`${inputCls('fullName')} !pl-11`}
                    />
                  </div>
                  {errors.fullName && <p className="text-red-500 text-xs mt-1">{errors.fullName}</p>}
                </div>

                {/* Mobile */}
                <div>
                  <label className="block text-sm font-medium text-navy-700 mb-1.5">Mobile Number *</label>
                  <div className="relative">
                    <Phone size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-navy-400" />
                    <input
                      type="tel"
                      value={form.mobile}
                      onChange={(e) => update('mobile', e.target.value)}
                      placeholder="10-digit mobile number"
                      maxLength={10}
                      className={`${inputCls('mobile')} !pl-11`}
                    />
                  </div>
                  {errors.mobile && <p className="text-red-500 text-xs mt-1">{errors.mobile}</p>}
                </div>

                {/* Email */}
                <div>
                  <label className="block text-sm font-medium text-navy-700 mb-1.5">Email <span className="text-navy-400">(Optional)</span></label>
                  <div className="relative">
                    <Mail size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-navy-400" />
                    <input
                      type="email"
                      value={form.email}
                      onChange={(e) => update('email', e.target.value)}
                      placeholder="Enter your email address"
                      className={`${inputCls('email')} !pl-11`}
                    />
                  </div>
                  {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email}</p>}
                </div>

                <div>
                  <label htmlFor="profile-photo" className="block text-sm font-medium text-navy-700 mb-1.5">
                    Profile Picture <span className="text-navy-400">(Optional)</span>
                  </label>
                  <input
                    id="profile-photo"
                    type="file"
                    accept="image/*"
                    onChange={(event) => setProfilePhoto(event.target.files?.[0] || null)}
                    className="input-field text-sm"
                  />
                  {profilePhoto && <p className="mt-1 text-xs text-navy-500">{profilePhoto.name} — preview only; not uploaded.</p>}
                </div>
              </div>
            )}

            {/* ─── Step 2 ─── */}
            {step === 2 && (
              <div className="space-y-5">
                {/* State */}
                <div>
                  <label className="block text-sm font-medium text-navy-700 mb-1.5">State / UT *</label>
                  <select
                    value={form.state}
                    onChange={(e) => update('state', e.target.value)}
                    className={inputCls('state')}
                  >
                    <option value="">Select your state</option>
                    {indianStates.map((s) => (
                      <option key={s.name} value={s.name}>{s.name}</option>
                    ))}
                  </select>
                  {errors.state && <p className="text-red-500 text-xs mt-1">{errors.state}</p>}
                </div>

                {/* District */}
                <div>
                  <label className="block text-sm font-medium text-navy-700 mb-1.5">District *</label>
                  <select
                    value={form.district}
                    onChange={(e) => update('district', e.target.value)}
                    className={inputCls('district')}
                    disabled={!form.state}
                  >
                    <option value="">{form.state ? 'Select your district' : 'Select state first'}</option>
                    {districts.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                  {errors.district && <p className="text-red-500 text-xs mt-1">{errors.district}</p>}
                </div>

                {/* City/Village */}
                <div>
                  <label className="block text-sm font-medium text-navy-700 mb-1.5">City / Village *</label>
                  <input
                    type="text"
                    value={form.city}
                    onChange={(e) => update('city', e.target.value)}
                    placeholder="Enter your city or village"
                    className={inputCls('city')}
                  />
                  {errors.city && <p className="text-red-500 text-xs mt-1">{errors.city}</p>}
                </div>

                {/* Profession */}
                <div>
                  <label className="block text-sm font-medium text-navy-700 mb-1.5">Profession <span className="text-navy-400">(Optional)</span></label>
                  <div className="relative">
                    <Briefcase size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-navy-400" />
                    <input
                      type="text"
                      value={form.profession}
                      onChange={(e) => update('profession', e.target.value)}
                      placeholder="e.g. Teacher, Farmer, Engineer"
                      className="input-field !pl-11"
                    />
                  </div>
                </div>

                {/* Language */}
                <div>
                  <label className="block text-sm font-medium text-navy-700 mb-1.5">Preferred Language <span className="text-navy-400">(Optional)</span></label>
                  <div className="relative">
                    <Languages size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-navy-400" />
                    <select
                      value={form.language}
                      onChange={(e) => update('language', e.target.value)}
                      className="input-field !pl-11"
                    >
                      <option value="">Select language</option>
                      {languages.map((l) => (
                        <option key={l} value={l}>{l}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* ─── Step 3 ─── */}
            {step === 3 && (
              <div className="space-y-5">
                {/* Community */}
                <div>
                  <label className="block text-sm font-medium text-navy-700 mb-1.5">Select Community <span className="text-navy-400">(Optional)</span></label>
                  <div className="relative">
                    <Users size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-navy-400" />
                    <select
                      value={form.community}
                      onChange={(e) => update('community', e.target.value)}
                      className="input-field !pl-11"
                    >
                      <option value="">Choose a community to join</option>
                      {communities.map((c) => (
                        <option key={c.id} value={c.name}>
                          {c.icon} {c.name} — {c.hindi}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Password */}
                <div>
                  <label className="block text-sm font-medium text-navy-700 mb-1.5">Password *</label>
                  <div className="relative">
                    <Lock size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-navy-400" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={form.password}
                      onChange={(e) => update('password', e.target.value)}
                      placeholder="Create a password (min 6 chars)"
                      className={`${inputCls('password')} !pl-11 !pr-12`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-navy-400 hover:text-navy-600 transition-colors cursor-pointer"
                      tabIndex={-1}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  {errors.password && <p className="text-red-500 text-xs mt-1">{errors.password}</p>}
                </div>

                {/* Confirm Password */}
                <div>
                  <label className="block text-sm font-medium text-navy-700 mb-1.5">Confirm Password *</label>
                  <div className="relative">
                    <Lock size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-navy-400" />
                    <input
                      type={showConfirm ? 'text' : 'password'}
                      value={form.confirmPassword}
                      onChange={(e) => update('confirmPassword', e.target.value)}
                      placeholder="Re-enter your password"
                      className={`${inputCls('confirmPassword')} !pl-11 !pr-12`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm(!showConfirm)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-navy-400 hover:text-navy-600 transition-colors cursor-pointer"
                      tabIndex={-1}
                    >
                      {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  {errors.confirmPassword && <p className="text-red-500 text-xs mt-1">{errors.confirmPassword}</p>}
                </div>

                {/* Terms */}
                <div>
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.terms}
                      onChange={(e) => update('terms', e.target.checked)}
                      className="w-4 h-4 mt-1 rounded border-navy-300 text-saffron-500 focus:ring-saffron-300"
                    />
                    <span className="text-sm text-navy-600">
                      I agree to the <span className="text-saffron-600 font-medium">Terms of Service</span> and{' '}
                      <span className="text-saffron-600 font-medium">Privacy Policy</span> of JODO.
                    </span>
                  </label>
                  {errors.terms && <p className="text-red-500 text-xs mt-1">{errors.terms}</p>}
                </div>
              </div>
            )}

            {/* ─── Navigation Buttons ─── */}
            <div className="flex items-center justify-between mt-8 gap-4">
              {step > 1 ? (
                <button type="button" onClick={prevStep} className="btn-secondary flex-1">
                  <ArrowLeft size={16} /> Back
                </button>
              ) : (
                <div className="flex-1" />
              )}

              {step < 3 ? (
                <button type="button" onClick={nextStep} className="btn-primary flex-1">
                  Next <ArrowRight size={16} />
                </button>
              ) : (
                <button type="submit" disabled={submitting} className="btn-primary flex-1 disabled:opacity-60">
                  {submitting ? (
                    <span className="flex items-center justify-center gap-2">
                      <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Creating…
                    </span>
                  ) : (
                    <span className="flex items-center justify-center gap-2">
                      <CheckCircle2 size={18} /> Create Account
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
              <span className="bg-white px-3 text-sm text-navy-400">Already have an account?</span>
            </div>
          </div>

          <Link to="/login" className="btn-secondary w-full !py-3">
            Sign In Instead <ArrowRight size={16} />
          </Link>
        </div>

        <p className="text-center text-xs text-navy-400 mt-6">
          JODO — India's Citizen Participation Platform 🇮🇳
        </p>
      </div>
    </div>
  );
}
