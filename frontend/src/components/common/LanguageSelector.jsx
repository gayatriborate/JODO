import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Check, ChevronDown, Languages } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '../../context/LanguageContext';

export default function LanguageSelector({ className = '' }) {
  const { i18n } = useTranslation();
  const { language, languages, setLanguage, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);
  const location = useLocation();

  const currentCode = language || i18n.resolvedLanguage || 'en';
  const currentOption = languages.find((option) => option.code === currentCode) || languages[0];

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handlePointerDown = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleSelect = (code) => {
    setLanguage(code);
    setOpen(false);
  };

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={t('Language')}
        className="inline-flex items-center gap-1.5 rounded-xl border border-navy-200 bg-[#EAF0F8] px-2.5 py-2 text-[12px] xl:text-[13px] font-semibold text-navy-900 whitespace-nowrap transition-colors hover:border-saffron-300 hover:bg-navy-100 cursor-pointer"
      >
        <Languages size={15} className="shrink-0 text-saffron-700" aria-hidden="true" />
        <span>{currentOption.nativeLabel}</span>
        <ChevronDown
          size={13}
          className={`shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={t('Language')}
          className="absolute right-0 mt-2 w-40 overflow-hidden rounded-2xl border border-navy-200 bg-[#EAF0F8] py-1.5 shadow-sm z-50"
        >
          {languages.map((option) => {
            const active = currentCode === option.code;
            return (
              <button
                key={option.code}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => handleSelect(option.code)}
                className={`flex w-full items-center justify-between px-4 py-2.5 text-left text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-saffron-100 text-saffron-800 font-semibold'
                    : 'text-navy-900 hover:bg-saffron-100/70 hover:text-saffron-800'
                }`}
              >
                <span>{option.nativeLabel}</span>
                {active && <Check size={14} className="shrink-0 text-saffron-700" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
