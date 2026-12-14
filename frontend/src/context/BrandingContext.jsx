import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getSiteBranding } from '../services/userFeatures';

const BrandingContext = createContext({
  platformName: 'JODO',
  logoUrl: null,
  refreshBranding: async () => {},
  updateBranding: () => {},
});

export function BrandingProvider({ children }) {
  const [branding, setBranding] = useState({
    platformName: 'JODO',
    logoUrl: null,
  });

  const refreshBranding = useCallback(async () => {
    try {
      const response = await getSiteBranding();
      const data = response.data || {};
      setBranding({
        platformName: data.platform_name || 'JODO',
        logoUrl: data.logo_url || null,
      });
    } catch {
      // Retain existing or default JODO branding when offline or unavailable.
    }
  }, []);

  const updateBranding = useCallback((next) => {
    setBranding((prev) => ({
      platformName: next?.platform_name || prev.platformName || 'JODO',
      logoUrl: next?.logo_url !== undefined ? next.logo_url : prev.logoUrl,
    }));
  }, []);

  useEffect(() => {
    refreshBranding();

    const onBrandingUpdated = (event) => {
      if (event?.detail) {
        updateBranding(event.detail);
      } else {
        refreshBranding();
      }
    };

    window.addEventListener('jodo:branding-updated', onBrandingUpdated);
    return () => {
      window.removeEventListener('jodo:branding-updated', onBrandingUpdated);
    };
  }, [refreshBranding, updateBranding]);

  return (
    <BrandingContext.Provider
      value={{
        platformName: branding.platformName,
        logoUrl: branding.logoUrl,
        refreshBranding,
        updateBranding,
      }}
    >
      {children}
    </BrandingContext.Provider>
  );
}

export function useBranding() {
  return useContext(BrandingContext);
}
