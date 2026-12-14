import { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

/* ─── Page Header (hero-style page title) ─── */
export function PageHeader({ title, hindi, subtitle }) {
  return (
    <section className="border-b border-navy-100 bg-navy-50">
      <div className="container-custom py-10 sm:py-14">
        <h1 className="text-3xl font-extrabold tracking-tight text-navy-900 sm:text-4xl lg:text-5xl">
          {title}
        </h1>
        {hindi && (
          <p
            className="mt-2 text-lg font-semibold text-saffron-700"
            style={{ fontFamily: 'var(--font-hindi)' }}
          >
            {hindi}
          </p>
        )}
        {subtitle && (
          <p className="mt-3 max-w-3xl text-base leading-relaxed text-navy-700 sm:text-lg">
            {subtitle}
          </p>
        )}
      </div>
    </section>
  );
}

/* ─── Section Header ─── */
export function SectionHeader({ title, subtitle, center, children }) {
  return (
    <div className={`mb-8 ${center ? 'text-center' : ''}`}>
      <h2 className={`section-title ${center ? 'mx-auto' : ''}`}>{title}</h2>
      {subtitle && (
        <p className={`section-subtitle ${center ? 'mx-auto text-center' : ''}`}>{subtitle}</p>
      )}
      {children}
    </div>
  );
}

/* ─── Search Bar ─── */
export function SearchBar({ value, onChange, placeholder = 'Search...', label = 'Search' }) {
  const { t } = useLanguage();
  const translatedPlaceholder = t(placeholder);
  const translatedLabel = t(label);
  return (
    <div className="relative">
      <label className="sr-only" htmlFor={`search-${placeholder}`}>{translatedLabel}</label>
      <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-navy-400" />
      <input
        id={`search-${placeholder}`}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={translatedPlaceholder}
        className="input-field !pl-11 !pr-10"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label={t('Clear search')}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-navy-400 hover:text-navy-600 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

/* ─── Filter Tabs ─── */
export function FilterTabs({ categories, active, onChange, label = 'Filters' }) {
  const { t } = useLanguage();
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={t(label)}>
      {categories.map((cat) => (
        <button
          type="button"
          key={cat}
          aria-pressed={active === cat}
          onClick={() => onChange(cat)}
          className={`min-h-9 px-3.5 py-1.5 rounded-full text-sm font-medium transition-colors cursor-pointer ${
            active === cat
              ? 'border border-saffron-300 bg-saffron-100 text-saffron-900'
              : 'border border-navy-100 bg-white text-navy-700 hover:border-saffron-300'
          }`}
        >
          {t(cat)}
        </button>
      ))}
    </div>
  );
}

/* ─── Status Badge ─── */
export function StatusBadge({ status }) {
  const { t } = useLanguage();
  const colors = {
    Open: 'bg-saffron-100 text-saffron-800',
    Submitted: 'bg-navy-100 text-navy-800',
    'Under Review': 'bg-navy-100 text-navy-800',
    Verified: 'bg-growth-100 text-growth-800',
    'Forwarded to Relevant Authority': 'bg-saffron-100 text-saffron-800',
    'Response Received': 'bg-growth-100 text-growth-800',
    'In Progress': 'bg-saffron-100 text-saffron-800',
    Resolved: 'bg-growth-100 text-growth-800',
    Closed: 'bg-navy-100 text-navy-700',
    Active: 'bg-growth-100 text-growth-800',
    Pending: 'bg-saffron-100 text-saffron-800',
    Published: 'bg-growth-100 text-growth-800',
    Unpublished: 'bg-navy-100 text-navy-700',
  };
  return (
    <span className={`badge ${colors[status] || 'bg-navy-100 text-navy-600'}`}>
      {t(status)}
    </span>
  );
}

/* ─── Empty State ─── */
export function EmptyState({ icon, title, message, action }) {
  return (
    <div className="text-center py-16 px-4 rounded-2xl border border-dashed border-navy-200 bg-white">
      <span className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-navy-50 text-3xl" aria-hidden="true">{icon}</span>
      <h3 className="text-lg font-semibold text-navy-800 mb-2">{title}</h3>
      <p className="text-navy-500 text-sm max-w-md mx-auto">{message}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ClearFilters({ visible, onClear }) {
  const { t } = useLanguage();
  if (!visible) return null;
  return (
    <button type="button" onClick={onClear} className="text-sm font-semibold text-saffron-700 hover:text-saffron-800 cursor-pointer">
      {t('Clear filters')}
    </button>
  );
}

export function FieldError({ message }) {
  if (!message) return null;
  return <p role="alert" className="field-error">{message}</p>;
}

export function PasswordStrength({ password }) {
  const { t } = useLanguage();
  if (!password) return null;
  const score = [
    password.length >= 6,
    password.length >= 10,
    /[A-Z]/.test(password) && /[a-z]/.test(password),
    /\d/.test(password),
    /[^A-Za-z0-9]/.test(password),
  ].filter(Boolean).length;
  const label = score <= 2 ? t('Weak') : score <= 3 ? t('Fair') : t('Strong');
  const tone = score <= 2 ? 'bg-red-500' : score <= 3 ? 'bg-saffron-500' : 'bg-growth-500';
  return (
    <div className="mt-2" aria-live="polite">
      <div className="flex gap-1" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((index) => (
          <span key={index} className={`h-1.5 flex-1 rounded-full ${index < score ? tone : 'bg-navy-100'}`} />
        ))}
      </div>
      <p className="mt-1 text-xs text-navy-500">{t('Password strength: {label}', { label })}</p>
    </div>
  );
}

export function ListSkeleton({ count = 6 }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="card space-y-3">
          <div className="skeleton h-10 w-10" />
          <div className="skeleton h-4 w-2/3" />
          <div className="skeleton h-3 w-full" />
          <div className="skeleton h-3 w-5/6" />
        </div>
      ))}
    </div>
  );
}

export function useListReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setReady(true), 280);
    return () => window.clearTimeout(timer);
  }, []);
  return ready;
}

/* ─── Modal ─── */
export function Modal({ isOpen, onClose, title, children }) {
  const { t } = useLanguage();
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label={t('Close dialog')}
        className="absolute inset-0 bg-navy-900/45"
        onClick={onClose}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        className="relative w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-2xl border border-navy-100 bg-white shadow-lg"
      >
        <div className="sticky top-0 flex items-center justify-between rounded-t-2xl border-b border-navy-100 bg-white px-6 py-4">
          <h3 id="modal-title" className="text-lg font-bold text-navy-900 truncate pr-4">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('Close dialog')}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-navy-400 hover:text-navy-700 hover:bg-navy-50 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-5">
          {children}
        </div>
      </div>
    </div>
  );
}
