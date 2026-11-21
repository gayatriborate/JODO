import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, LogIn, Phone, Lock, ArrowRight } from 'lucide-react';
import { clearDemoProfile } from '../data/demoState';

export default function Login() {
  const navigate = useNavigate();

  const [form, setForm] = useState({ identifier: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [forgotMessage, setForgotMessage] = useState('');

  const update = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: '' }));
  };

  const validate = () => {
    const errs = {};
    const identifier = form.identifier.trim();
    if (!identifier) errs.identifier = 'Mobile number or email is required.';
    else if (identifier.includes('@') && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier))
      errs.identifier = 'Enter a valid email address.';
    else if (!identifier.includes('@') && !/^\d{10}$/.test(identifier))
      errs.identifier = 'Enter a valid 10-digit mobile number or email address.';
    if (!form.password) errs.password = 'Password is required.';
    else if (form.password.length < 6) errs.password = 'Password must be at least 6 characters.';
    return errs;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) {
      setErrors(errs);
      return;
    }
    setSubmitting(true);
    // Frontend-only demo sign-in; remember the session only when requested.
    setTimeout(() => {
      const storage = remember ? localStorage : sessionStorage;
      const otherStorage = remember ? sessionStorage : localStorage;
      clearDemoProfile();
      storage.setItem('jodo_logged_in', 'true');
      storage.setItem('jodo_user_name', form.identifier.trim());
      otherStorage.removeItem('jodo_logged_in');
      otherStorage.removeItem('jodo_user_name');
      navigate('/dashboard');
    }, 600);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-navy-50 via-warm-50 to-saffron-50 px-4 py-16">
      {/* decorative */}
      <div className="fixed -top-32 -right-32 w-96 h-96 rounded-full bg-saffron-200/30 blur-3xl pointer-events-none" />
      <div className="fixed -bottom-32 -left-32 w-80 h-80 rounded-full bg-growth-200/20 blur-3xl pointer-events-none" />

      <div className="w-full max-w-md relative z-10">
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
          <h2 className="text-2xl font-bold text-navy-900 text-center">Welcome Back</h2>
          <p className="text-navy-500 text-center text-sm mt-1">
            Sign in to your JODO account
          </p>
          <p className="mt-3 rounded-lg bg-saffron-50 p-3 text-center text-xs text-navy-600">
            Frontend demo sign-in only. No account is verified and no server authentication occurs.
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            {/* Identifier */}
            <div>
              <label className="block text-sm font-medium text-navy-700 mb-1.5">
                Mobile Number or Email
              </label>
              <div className="relative">
                <Phone size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-navy-400" />
                <input
                  type="text"
                  value={form.identifier}
                  onChange={(e) => update('identifier', e.target.value)}
                  placeholder="Enter mobile number or email"
                  className={`input-field !pl-11 ${errors.identifier ? '!border-red-400 !ring-red-100' : ''}`}
                />
              </div>
              {errors.identifier && <p className="text-red-500 text-xs mt-1">{errors.identifier}</p>}
            </div>

            {/* Password */}
            <div>
              <label className="block text-sm font-medium text-navy-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-navy-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={form.password}
                  onChange={(e) => update('password', e.target.value)}
                  placeholder="Enter your password"
                  className={`input-field !pl-11 !pr-12 ${errors.password ? '!border-red-400 !ring-red-100' : ''}`}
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

            {/* Remember / Forgot */}
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="w-4 h-4 rounded border-navy-300 text-saffron-500 focus:ring-saffron-300"
                />
                <span className="text-sm text-navy-600">Remember me</span>
              </label>
              <button
                type="button"
                onClick={() => setForgotMessage('Password recovery is not available in this frontend demo. No email was sent.')}
                className="text-sm text-saffron-600 hover:text-saffron-700 font-medium"
              >
                Forgot Password?
              </button>
            </div>
            {forgotMessage && <p role="status" className="text-xs text-navy-500">{forgotMessage}</p>}

            {/* Submit */}
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full !py-3.5 text-base disabled:opacity-60"
            >
              {submitting ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Signing in…
                </span>
              ) : (
                <span className="flex items-center justify-center gap-2">
                  <LogIn size={18} /> Sign In
                </span>
              )}
            </button>
          </form>

          {/* Divider */}
          <div className="relative my-7">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-navy-100" />
            </div>
            <div className="relative flex justify-center">
              <span className="bg-white px-3 text-sm text-navy-400">New to JODO?</span>
            </div>
          </div>

          {/* Register link */}
          <Link
            to="/register"
            className="btn-secondary w-full !py-3.5 text-base"
          >
            Create an Account <ArrowRight size={16} />
          </Link>
        </div>

        {/* Footer note */}
        <p className="text-center text-xs text-navy-400 mt-6">
          By signing in you agree to JODO's Terms of Service and Privacy Policy.
        </p>
      </div>
    </div>
  );
}
