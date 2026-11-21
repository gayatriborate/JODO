import { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';

/* ─── Page Header (hero-style page title) ─── */
export function PageHeader({ title, hindi, subtitle }) {
  return (
    <section className="bg-gradient-to-br from-navy-900 via-navy-800 to-navy-950 text-white relative overflow-hidden">
      <div className="pattern-grid absolute inset-0 opacity-70" />
      <div className="absolute top-0 right-0 w-96 h-96 bg-saffron-500/10 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl" />
      <div className="absolute bottom-0 left-0 w-72 h-72 bg-growth-500/10 rounded-full translate-y-1/2 -translate-x-1/2 blur-3xl" />

      <div className="container-custom relative z-10 py-14 sm:py-20 text-center">
        <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight">
          {title}
        </h1>
        {hindi && (
          <p
            className="text-saffron-400 text-lg mt-2 font-medium"
            style={{ fontFamily: 'var(--font-hindi)' }}
          >
            {hindi}
          </p>
        )}
        {subtitle && (
          <p className="mt-4 text-navy-300 max-w-2xl mx-auto text-base sm:text-lg leading-relaxed">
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
  return (
    <div className="relative">
      <label className="sr-only" htmlFor={`search-${placeholder}`}>{label}</label>
      <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-navy-400" />
      <input
        id={`search-${placeholder}`}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="input-field !pl-11 !pr-10"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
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
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
      {categories.map((cat) => (
        <button
          type="button"
          key={cat}
          aria-pressed={active === cat}
          onClick={() => onChange(cat)}
          className={`min-h-9 px-3.5 py-1.5 rounded-full text-sm font-medium transition-all cursor-pointer ${
            active === cat
              ? 'bg-saffron-500 text-white shadow-sm'
              : 'bg-white text-navy-600 border border-navy-100 hover:border-saffron-300 hover:text-saffron-700'
          }`}
        >
          {cat}
        </button>
      ))}
    </div>
  );
}

/* ─── Status Badge ─── */
export function StatusBadge({ status }) {
  const colors = {
    Open: 'bg-blue-100 text-blue-700',
    Submitted: 'bg-navy-100 text-navy-700',
    'Under Review': 'bg-yellow-100 text-yellow-800',
    Verified: 'bg-blue-100 text-blue-700',
    'Forwarded to Relevant Authority': 'bg-saffron-100 text-saffron-700',
    'Response Received': 'bg-growth-100 text-growth-700',
    'In Progress': 'bg-saffron-100 text-saffron-700',
    Resolved: 'bg-growth-100 text-growth-700',
    Closed: 'bg-navy-100 text-navy-600',
    Active: 'bg-growth-100 text-growth-700',
    Pending: 'bg-yellow-100 text-yellow-800',
    Published: 'bg-growth-100 text-growth-700',
    Unpublished: 'bg-navy-100 text-navy-600',
  };
  return (
    <span className={`badge ${colors[status] || 'bg-navy-100 text-navy-600'}`}>
      {status}
    </span>
  );
}

/* ─── Empty State ─── */
export function EmptyState({ icon, title, message, action }) {
  return (
    <div className="text-center py-16 px-4 rounded-2xl border border-dashed border-navy-200 bg-white">
      <span className="text-5xl block mb-4" aria-hidden="true">{icon}</span>
      <h3 className="text-lg font-semibold text-navy-800 mb-2">{title}</h3>
      <p className="text-navy-500 text-sm max-w-md mx-auto">{message}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ClearFilters({ visible, onClear }) {
  if (!visible) return null;
  return (
    <button type="button" onClick={onClear} className="text-sm font-semibold text-saffron-700 hover:text-saffron-800 cursor-pointer">
      Clear filters
    </button>
  );
}

export function FieldError({ message }) {
  if (!message) return null;
  return <p role="alert" className="field-error">{message}</p>;
}

export function PasswordStrength({ password }) {
  if (!password) return null;
  const score = [
    password.length >= 6,
    password.length >= 10,
    /[A-Z]/.test(password) && /[a-z]/.test(password),
    /\d/.test(password),
    /[^A-Za-z0-9]/.test(password),
  ].filter(Boolean).length;
  const label = score <= 2 ? 'Weak' : score <= 3 ? 'Fair' : 'Strong';
  const tone = score <= 2 ? 'bg-red-500' : score <= 3 ? 'bg-saffron-500' : 'bg-growth-500';
  return (
    <div className="mt-2" aria-live="polite">
      <div className="flex gap-1" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((index) => (
          <span key={index} className={`h-1.5 flex-1 rounded-full ${index < score ? tone : 'bg-navy-100'}`} />
        ))}
      </div>
      <p className="mt-1 text-xs text-navy-500">Password strength: {label}</p>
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
        aria-label="Close dialog"
        className="absolute inset-0 bg-navy-900/50 backdrop-blur-sm"
        onClick={onClose}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        className="relative bg-white rounded-2xl shadow-2xl border border-navy-100 w-full max-w-lg max-h-[85vh] overflow-y-auto"
      >
        <div className="sticky top-0 bg-white/95 backdrop-blur-sm border-b border-navy-100 px-6 py-4 flex items-center justify-between rounded-t-2xl">
          <h3 id="modal-title" className="text-lg font-bold text-navy-900 truncate pr-4">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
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
