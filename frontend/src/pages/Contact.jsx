import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Globe,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Send,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { SocialIcon } from '../components/common/SocialIcon';
import { getPublicContactInfo, submitContactMessage } from '../services/userFeatures';
import {
  buildConfiguredSocialLinks,
  EMPTY_CONTACT_INFO,
  formatTelHref,
  formatWhatsAppHref,
  normalizeContactInfoResponse,
} from '../utils/contactInfo';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^[+0-9()\s.-]{6,30}$/;

export default function Contact() {
  const { user } = useAuth();
  const { t } = useLanguage();

  const [contactInfo, setContactInfo] = useState(EMPTY_CONTACT_INFO);
  const [infoLoading, setInfoLoading] = useState(true);

  const [name, setName] = useState(() => user?.name || '');
  const [email, setEmail] = useState(() => user?.email || '');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState('');

  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;

    const loadContactInfo = () => {
      getPublicContactInfo()
        .then((response) => {
          if (active) {
            setContactInfo(normalizeContactInfoResponse(response.data?.contact_info));
          }
        })
        .catch(() => {
          if (active) setContactInfo(EMPTY_CONTACT_INFO);
        })
        .finally(() => {
          if (active) setInfoLoading(false);
        });
    };

    loadContactInfo();

    const handleUpdated = (event) => {
      if (event?.detail) {
        setContactInfo(normalizeContactInfoResponse(event.detail));
      } else {
        loadContactInfo();
      }
    };

    window.addEventListener('jodo:contact-info-updated', handleUpdated);
    return () => {
      active = false;
      window.removeEventListener('jodo:contact-info-updated', handleUpdated);
    };
  }, []);

  useEffect(() => {
    if (user?.name && !name) {
      setName(user.name);
    }
    if (user?.email && !email) {
      setEmail(user.email);
    }
  }, [user, name, email]);

  const validate = () => {
    const errors = {};
    if (!name.trim() || name.trim().length < 2) {
      errors.name = t('Full name is required.');
    }
    if (!email.trim() || !EMAIL_PATTERN.test(email.trim())) {
      errors.email = t('Please enter a valid email address.');
    }
    if (phone.trim() && !PHONE_PATTERN.test(phone.trim())) {
      errors.phone = t('Please enter a valid phone number.');
    }
    if (!subject.trim() || subject.trim().length < 2) {
      errors.subject = t('Subject is required.');
    }
    if (!message.trim()) {
      errors.message = t('Message is required.');
    } else if (message.trim().length < 10) {
      errors.message = t('Message must be at least 10 characters.');
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitError('');
    setSubmitSuccess('');

    if (!validate()) return;

    setSubmitting(true);
    try {
      const response = await submitContactMessage({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim() || null,
        subject: subject.trim(),
        message: message.trim(),
        ...(website ? { website } : {}),
      });

      setSubmitSuccess(
        t(
          response.data?.message ||
            'Thank you for contacting JODO. Your message has been submitted successfully.'
        )
      );
      setPhone('');
      setSubject('');
      setMessage('');
      setFieldErrors({});
      if (!user) {
        setName('');
        setEmail('');
      }
    } catch (requestError) {
      const responseErrors = requestError.response?.data?.errors;
      if (responseErrors && typeof responseErrors === 'object') {
        const mapped = {};
        Object.entries(responseErrors).forEach(([key, msgs]) => {
          const first = Array.isArray(msgs) ? msgs[0] : msgs;
          if (first) mapped[key] = t(String(first));
        });
        setFieldErrors(mapped);
      }
      setSubmitError(
        t(
          requestError.response?.data?.message ||
            'Unable to send your message right now. Please try again.'
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappHref = formatWhatsAppHref(contactInfo.whatsapp);
  const telHref = formatTelHref(contactInfo.phone);
  const socialLinks = buildConfiguredSocialLinks(contactInfo);

  const hasOfficialDetails = Boolean(
    contactInfo.official_email ||
      contactInfo.phone ||
      whatsappHref ||
      contactInfo.office_address ||
      contactInfo.working_hours ||
      contactInfo.website_url ||
      contactInfo.google_maps_url ||
      socialLinks.length > 0
  );

  return (
    <div className="bg-warm-50 min-h-screen">
      {/* Header Section */}
      <section className="bg-navy-950 text-white py-14 sm:py-16">
        <div className="container-custom">
          <div className="max-w-2xl">
            <span className="inline-flex items-center rounded-full bg-saffron-500/15 border border-saffron-400/30 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-saffron-300">
              {t('Contact Us')}
            </span>
            <h1 className="mt-4 text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
              {t('Connect with JODO')}
            </h1>
            <p className="mt-3 text-sm sm:text-base text-navy-200 leading-relaxed">
              {t('Have a question, feedback, or civic inquiry? Reach out using our official contact details or send us a message below.')}
            </p>
          </div>
        </div>
      </section>

      {/* Main Content: Official Contact Info + Visitor Contact Form */}
      <section className="py-12 sm:py-16">
        <div className="container-custom">
          <div className="grid gap-8 lg:grid-cols-12 items-start">
            {/* A. Official Contact Information */}
            <div className="lg:col-span-5 rounded-2xl border border-navy-100 bg-white p-6 sm:p-7 shadow-[0_1px_3px_rgba(29,53,87,0.06)]">
              <h2 className="text-lg font-bold text-navy-900">
                {t('Official Contact Information')}
              </h2>
              <p className="mt-1 text-xs text-navy-500">
                {t('Verified channels managed by the JODO platform administration.')}
              </p>

              {infoLoading ? (
                <div className="mt-6 space-y-4 animate-pulse" aria-hidden="true">
                  {Array.from({ length: 4 }, (_, idx) => (
                    <div key={idx} className="h-12 rounded-xl bg-warm-100" />
                  ))}
                </div>
              ) : !hasOfficialDetails ? (
                <div className="mt-6 rounded-xl border border-navy-100 bg-warm-50 p-5 text-sm text-navy-600">
                  {t('Use the contact form to reach our team directly.')}
                </div>
              ) : (
                <div className="mt-6 space-y-4">
                  {contactInfo.official_email && (
                    <a
                      href={`mailto:${contactInfo.official_email}`}
                      className="flex items-start gap-3.5 rounded-xl border border-navy-100 bg-warm-50/50 p-3.5 transition-colors hover:border-saffron-300 hover:bg-saffron-50/40"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-navy-900 text-saffron-300">
                        <Mail className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-navy-400">
                          {t('Official Email')}
                        </p>
                        <p className="mt-0.5 break-all text-sm font-semibold text-navy-900">
                          {contactInfo.official_email}
                        </p>
                      </div>
                    </a>
                  )}

                  {contactInfo.phone && telHref && (
                    <a
                      href={telHref}
                      className="flex items-start gap-3.5 rounded-xl border border-navy-100 bg-warm-50/50 p-3.5 transition-colors hover:border-saffron-300 hover:bg-saffron-50/40"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-navy-900 text-saffron-300">
                        <Phone className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-navy-400">
                          {t('Phone Number')}
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-navy-900">
                          {contactInfo.phone}
                        </p>
                      </div>
                    </a>
                  )}

                  {whatsappHref && (
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-start gap-3.5 rounded-xl border border-navy-100 bg-warm-50/50 p-3.5 transition-colors hover:border-growth-300 hover:bg-growth-50/40"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-growth-700 text-white">
                        <MessageCircle className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-navy-400">
                          {t('WhatsApp')}
                        </p>
                        <p className="mt-0.5 break-all text-sm font-semibold text-navy-900">
                          {contactInfo.whatsapp}
                        </p>
                      </div>
                      <ExternalLink className="h-4 w-4 shrink-0 text-navy-400 mt-1" />
                    </a>
                  )}

                  {contactInfo.office_address && (
                    <div className="flex items-start gap-3.5 rounded-xl border border-navy-100 bg-warm-50/50 p-3.5">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-navy-900 text-saffron-300">
                        <MapPin className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-navy-400">
                          {t('Office Address')}
                        </p>
                        <p className="mt-0.5 whitespace-pre-line text-sm text-navy-800 leading-relaxed">
                          {contactInfo.office_address}
                        </p>
                      </div>
                    </div>
                  )}

                  {contactInfo.working_hours && (
                    <div className="flex items-start gap-3.5 rounded-xl border border-navy-100 bg-warm-50/50 p-3.5">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-navy-900 text-saffron-300">
                        <Clock className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-navy-400">
                          {t('Working Hours')}
                        </p>
                        <p className="mt-0.5 text-sm font-medium text-navy-800">
                          {contactInfo.working_hours}
                        </p>
                      </div>
                    </div>
                  )}

                  {contactInfo.website_url && (
                    <a
                      href={contactInfo.website_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-3 rounded-xl border border-navy-100 bg-warm-50/50 p-3.5 transition-colors hover:border-saffron-300 hover:bg-saffron-50/40"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-navy-900 text-saffron-300">
                          <Globe className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-navy-400">
                            {t('Website')}
                          </p>
                          <p className="mt-0.5 truncate text-sm font-semibold text-navy-900">
                            {contactInfo.website_url}
                          </p>
                        </div>
                      </div>
                      <ExternalLink className="h-4 w-4 shrink-0 text-navy-400" />
                    </a>
                  )}

                  {contactInfo.google_maps_url && (
                    <a
                      href={contactInfo.google_maps_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-3 rounded-xl border border-navy-200 bg-white px-4 py-3 text-sm font-semibold text-navy-800 transition-colors hover:border-saffron-400 hover:text-saffron-700"
                    >
                      <span className="inline-flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-saffron-600" />
                        {t('Open Google Maps Location')}
                      </span>
                      <ExternalLink className="h-4 w-4 text-navy-400" />
                    </a>
                  )}

                  {socialLinks.length > 0 && (
                    <div className="border-t border-navy-100 pt-4">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-navy-400 mb-3">
                        {t('Follow Us')}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {socialLinks.map((item) => (
                          <a
                            key={item.key}
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={item.label}
                            title={item.label}
                            className="inline-flex items-center gap-2 rounded-xl border border-navy-200 bg-warm-50 px-3 py-2 text-xs font-semibold text-navy-700 transition-colors hover:border-saffron-400 hover:bg-saffron-50 hover:text-navy-900"
                          >
                            <SocialIcon platformKey={item.key} className="w-4 h-4 text-saffron-600" />
                            <span>{item.label}</span>
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* B. Visitor Contact Form */}
            <div className="lg:col-span-7 rounded-2xl border border-navy-100 bg-white p-6 sm:p-8 shadow-[0_1px_3px_rgba(29,53,87,0.06)]">
              <h2 className="text-lg font-bold text-navy-900">
                {t('Send a Message')}
              </h2>
              <p className="mt-1 text-xs text-navy-500">
                {t('Fill in the form below and your inquiry will be reviewed by our administration team.')}
              </p>

              {submitSuccess && (
                <div
                  role="status"
                  className="mt-5 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm font-medium text-emerald-800"
                >
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 mt-0.5" />
                  <span>{submitSuccess}</span>
                </div>
              )}

              {submitError && (
                <div
                  role="alert"
                  className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
                >
                  {submitError}
                </div>
              )}

              <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
                {/* Honeypot anti-spam field */}
                <input
                  type="text"
                  name="website"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  className="sr-only"
                />

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="contact-name" className="block text-xs font-semibold text-navy-800 mb-1.5">
                      {t('Full Name')} <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (fieldErrors.name) setFieldErrors((prev) => ({ ...prev, name: '' }));
                      }}
                      placeholder={t('Enter your full name')}
                      className={`w-full rounded-xl border px-3.5 py-2.5 text-sm text-navy-900 outline-none transition focus:ring-2 ${
                        fieldErrors.name
                          ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                          : 'border-navy-200 focus:border-saffron-500 focus:ring-saffron-100'
                      }`}
                    />
                    {fieldErrors.name && (
                      <p className="mt-1 text-xs font-medium text-red-600">{fieldErrors.name}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="contact-email" className="block text-xs font-semibold text-navy-800 mb-1.5">
                      {t('Email Address')} <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="contact-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: '' }));
                      }}
                      placeholder={t('you@example.com')}
                      className={`w-full rounded-xl border px-3.5 py-2.5 text-sm text-navy-900 outline-none transition focus:ring-2 ${
                        fieldErrors.email
                          ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                          : 'border-navy-200 focus:border-saffron-500 focus:ring-saffron-100'
                      }`}
                    />
                    {fieldErrors.email && (
                      <p className="mt-1 text-xs font-medium text-red-600">{fieldErrors.email}</p>
                    )}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="contact-phone" className="block text-xs font-semibold text-navy-800 mb-1.5">
                      {t('Phone Number')} <span className="text-navy-400 font-normal">({t('Optional')})</span>
                    </label>
                    <input
                      id="contact-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        if (fieldErrors.phone) setFieldErrors((prev) => ({ ...prev, phone: '' }));
                      }}
                      placeholder={t('+91 98765 43210')}
                      className={`w-full rounded-xl border px-3.5 py-2.5 text-sm text-navy-900 outline-none transition focus:ring-2 ${
                        fieldErrors.phone
                          ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                          : 'border-navy-200 focus:border-saffron-500 focus:ring-saffron-100'
                      }`}
                    />
                    {fieldErrors.phone && (
                      <p className="mt-1 text-xs font-medium text-red-600">{fieldErrors.phone}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="contact-subject" className="block text-xs font-semibold text-navy-800 mb-1.5">
                      {t('Subject')} <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="contact-subject"
                      type="text"
                      required
                      value={subject}
                      onChange={(e) => {
                        setSubject(e.target.value);
                        if (fieldErrors.subject) setFieldErrors((prev) => ({ ...prev, subject: '' }));
                      }}
                      placeholder={t('What is your message about?')}
                      className={`w-full rounded-xl border px-3.5 py-2.5 text-sm text-navy-900 outline-none transition focus:ring-2 ${
                        fieldErrors.subject
                          ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                          : 'border-navy-200 focus:border-saffron-500 focus:ring-saffron-100'
                      }`}
                    />
                    {fieldErrors.subject && (
                      <p className="mt-1 text-xs font-medium text-red-600">{fieldErrors.subject}</p>
                    )}
                  </div>
                </div>

                <div>
                  <label htmlFor="contact-message" className="block text-xs font-semibold text-navy-800 mb-1.5">
                    {t('Message')} <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    id="contact-message"
                    rows={5}
                    required
                    value={message}
                    onChange={(e) => {
                      setMessage(e.target.value);
                      if (fieldErrors.message) setFieldErrors((prev) => ({ ...prev, message: '' }));
                    }}
                    placeholder={t('Write your message here (at least 10 characters)...')}
                    className={`w-full rounded-xl border px-3.5 py-2.5 text-sm text-navy-900 outline-none transition focus:ring-2 ${
                      fieldErrors.message
                        ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
                        : 'border-navy-200 focus:border-saffron-500 focus:ring-saffron-100'
                    }`}
                  />
                  {fieldErrors.message && (
                    <p className="mt-1 text-xs font-medium text-red-600">{fieldErrors.message}</p>
                  )}
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-navy-900 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-navy-800 disabled:opacity-60 cursor-pointer"
                  >
                    <Send className="h-4 w-4 text-saffron-300" />
                    <span>{submitting ? t('Sending...') : t('Send Message')}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
