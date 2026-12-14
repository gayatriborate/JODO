import { useState } from 'react';
import { useBranding } from '../../context/BrandingContext';
import { useLanguage } from '../../context/LanguageContext';
import { resolveMediaUrl } from '../../services/userFeatures';

export default function BrandLogo({
  variant = 'navbar',
  subtitle,
  showSubtitle = true,
}) {
  const { platformName, logoUrl } = useBranding();
  const { t } = useLanguage();
  const [failedUrl, setFailedUrl] = useState(null);

  const resolvedUrl = logoUrl ? resolveMediaUrl(logoUrl) : '';
  const showCustomImage = Boolean(resolvedUrl) && failedUrl !== resolvedUrl;
  const brandName = platformName || 'JODO';
  const defaultTagline = subtitle || t('Uniting India');

  if (variant === 'auth') {
    return (
      <div className="inline-flex flex-col items-center">
        {showCustomImage ? (
          <img
            src={resolvedUrl}
            alt={brandName}
            onError={() => setFailedUrl(resolvedUrl)}
            className="mx-auto mb-2 h-14 w-auto max-w-[180px] object-contain"
          />
        ) : null}
        <h1 className="text-4xl font-extrabold text-navy-900 tracking-tight">
          {brandName === 'JODO' ? (
            <>
              JO<span className="text-saffron-500">DO</span>
            </>
          ) : (
            brandName
          )}
        </h1>
        {showSubtitle && (
          <p className="text-saffron-500 text-sm font-medium mt-0.5">
            {subtitle || t('JODO — Connecting India')}
          </p>
        )}
      </div>
    );
  }

  if (variant === 'admin') {
    return (
      <div className="flex items-center gap-3">
        {showCustomImage ? (
          <img
            src={resolvedUrl}
            alt={brandName}
            onError={() => setFailedUrl(resolvedUrl)}
            className="h-11 w-11 shrink-0 rounded-2xl border border-navy-100 bg-white object-contain p-1"
          />
        ) : (
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-navy-900 text-xl font-black text-white">
            {brandName.slice(0, 1).toUpperCase()}
          </div>
        )}
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-navy-900">
            {brandName}
          </h1>
          <p className="text-[10px] font-bold uppercase tracking-[2px] text-saffron-600">
            {subtitle || t('Admin Console')}
          </p>
        </div>
      </div>
    );
  }

  const isDrawer = variant === 'drawer';
  const isFooter = variant === 'footer';
  const boxSize = isDrawer || isFooter ? 'h-10 w-10 rounded-xl' : 'h-11 w-11 rounded-2xl';
  const wordSize = isDrawer
    ? 'text-[19px]'
    : isFooter
      ? 'text-xl'
      : 'text-[21px]';

  return (
    <span className="flex items-center gap-2.5 shrink-0">
      {showCustomImage ? (
        <img
          src={resolvedUrl}
          alt={brandName}
          onError={() => setFailedUrl(resolvedUrl)}
          className={`${boxSize} shrink-0 border border-navy-100 bg-white object-contain p-1`}
        />
      ) : (
        <span
          className={`flex ${boxSize} items-center justify-center font-black ${
            isFooter ? 'bg-white text-navy-900' : 'bg-navy-900 text-white'
          }`}
        >
          <span className={isDrawer ? 'text-[17px] tracking-tight' : isFooter ? '' : 'text-[19px] tracking-tight'}>
            J<span className={isFooter ? 'text-saffron-500' : 'text-saffron-400'}>O</span>
          </span>
        </span>
      )}

      <span className="leading-tight">
        <span
          className={`block ${wordSize} font-extrabold tracking-tight ${
            isFooter ? 'text-white' : 'text-navy-950'
          }`}
        >
          {brandName === 'JODO' ? (
            <>
              JO<span className={isFooter ? 'text-saffron-400' : 'text-saffron-500'}>DO</span>
            </>
          ) : (
            brandName
          )}
        </span>
        {showSubtitle && (
          <span
            className={`${
              isDrawer ? 'block text-[12px]' : 'hidden sm:block text-[13px]'
            } font-semibold tracking-wide ${isFooter ? 'text-navy-300' : 'text-navy-700'}`}
          >
            {defaultTagline}
          </span>
        )}
      </span>
    </span>
  );
}
