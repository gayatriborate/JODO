import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Mail, LogIn, ArrowRight, ShieldCheck, ArrowLeft } from 'lucide-react';
import { sendLoginOtp, verifyLoginOtp } from '../services/auth';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import BrandLogo from '../components/common/BrandLogo';

export default function Login() {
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
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');

  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  const handleSendOtp = async (event) => {
    event.preventDefault();
    setErrors({});
    setMessage('');
    if (!validEmail) {
      setErrors({ email: t('Enter a valid email address.') });
      return;
    }
    setSubmitting(true);
    try {
      const response = await sendLoginOtp(email);
      setOtpSent(true);
      setMessage(response.data?.message || t('OTP sent. Please check your email.'));
    } catch (error) {
      setErrors({ email: error.response?.data?.message || t('Unable to send OTP. Please try again.') });
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (event) => {
    event.preventDefault();
    setErrors({});
    if (!/^\d{6}$/.test(otp.trim())) {
      setErrors({ otp: t('Enter the 6-digit OTP sent to your email.') });
      return;
    }
    setSubmitting(true);
    try {
      const response = await verifyLoginOtp(email, otp);
      setUser(response.data.user);
      navigate(location.state?.from || '/dashboard', { replace: true });
    } catch (error) {
      setErrors({ otp: error.response?.data?.message || t('Invalid or expired OTP. Please try again.') });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-navy-50 px-4 py-12">
      <div className="w-full max-w-md">
        <button
  type="button"
  onClick={handleBack}
  className="mb-5 inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-navy-700 transition-colors hover:bg-navy-100 hover:text-navy-900"
>
  <ArrowLeft size={18} />
  {t('Back')}
</button>
        <div className="text-center mb-8">
          <Link to="/" className="inline-block">
            <BrandLogo variant="auth" />
          </Link>
        </div>

        <div className="rounded-2xl border border-navy-100 bg-white p-6 sm:p-9">
          <h2 className="text-2xl font-bold text-navy-900 text-center">{t('Welcome Back')}</h2>
          <p className="text-navy-500 text-center text-sm mt-1">{t('Sign in to your JODO account')}</p>
          <p className="mt-3 rounded-lg bg-saffron-50 p-3 text-center text-xs text-navy-600">{t('Secure sign-in with email verification OTP.')}</p>

          <form onSubmit={otpSent ? handleVerifyOtp : handleSendOtp} className="mt-8 space-y-5">
            <div>
              <label className="block text-sm font-medium text-navy-700 mb-1.5">{t('Email Address')}</label>
              <div className="relative">
                <Mail size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-navy-400" />
                <input type="email" value={email} onChange={(e) => { setEmail(e.target.value); setErrors({}); }} readOnly={otpSent} placeholder={t('Enter your registered email')} className={`input-field !pl-11 ${errors.email ? '!border-red-400 !ring-red-100' : ''}`} />
              </div>
              {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email}</p>}
            </div>

            {otpSent && (
              <div>
                <label className="block text-sm font-medium text-navy-700 mb-1.5">{t('6-Digit Email OTP')}</label>
                <div className="relative">
                  <ShieldCheck size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-navy-400" />
                  <input type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder={t('Enter 6-digit OTP')} className={`input-field !pl-11 tracking-[0.3em] ${errors.otp ? '!border-red-400 !ring-red-100' : ''}`} />
                </div>
                {errors.otp && <p className="text-red-500 text-xs mt-1">{errors.otp}</p>}
                <button type="button" onClick={handleSendOtp} disabled={submitting} className="mt-2 text-sm text-saffron-600 hover:text-saffron-700 font-medium disabled:opacity-60">{t('Resend OTP')}</button>
              </div>
            )}

            {message && <p role="status" className="text-xs text-growth-700">{message}</p>}
            <button type="submit" disabled={submitting} className="btn-primary w-full !py-3.5 text-base disabled:opacity-60">
              {submitting ? <span className="flex items-center justify-center gap-2"><span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />{t('Please wait…')}</span> : <span className="flex items-center justify-center gap-2">{otpSent ? <><LogIn size={18} /> {t('Verify OTP & Sign In')}</> : <><Mail size={18} /> {t('Send Login OTP')}</>}</span>}
            </button>
            {otpSent && <button type="button" onClick={() => { setOtpSent(false); setOtp(''); setMessage(''); setErrors({}); }} className="w-full text-sm text-navy-500 hover:text-navy-700">{t('Change email address')}</button>}
          </form>

          <div className="relative my-7"><div className="absolute inset-0 flex items-center"><div className="w-full border-t border-navy-100" /></div><div className="relative flex justify-center"><span className="bg-white px-3 text-sm text-navy-400">{t('New to JODO?')}</span></div></div>
          <Link to="/register" className="btn-secondary w-full !py-3.5 text-base">{t('Create an Account')} <ArrowRight size={16} /></Link>
        </div>
        <p className="text-center text-xs text-navy-400 mt-6">{t("By signing in you agree to JODO's Terms of Service and Privacy Policy.")}</p>
      </div>
    </div>
  );
}
