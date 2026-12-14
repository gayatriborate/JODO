import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Mail, MapPin, Phone } from 'lucide-react';
import { Modal } from '../common';
import BrandLogo from '../common/BrandLogo';
import { SocialIcon } from '../common/SocialIcon';
import { useBranding } from '../../context/BrandingContext';
import { useLanguage } from '../../context/LanguageContext';
import { getCommunities, getPublicContactInfo } from '../../services/userFeatures';
import {
  buildConfiguredSocialLinks,
  EMPTY_CONTACT_INFO,
  formatTelHref,
  normalizeContactInfoResponse,
} from '../../utils/contactInfo';

const quickLinks = [
  { label: 'Home', to: '/' },
  { label: 'About Us', to: '/about' },
  { label: "People's Voice", to: '/peoples-voice' },
  { label: 'India Network', to: '/india-network' },
  { label: 'Events', to: '/events' },
  { label: 'Reports', to: '/reports' },
  { label: 'Leadership & Ideas', to: '/leadership' },
];

const currentYear = new Date().getFullYear();

export default function Footer() {
  const { t } = useLanguage();
  const { platformName } = useBranding();
  const [communities, setCommunities] = useState([]);
  const [contactInfo, setContactInfo] = useState(EMPTY_CONTACT_INFO);
  const [legal, setLegal] = useState(null);

  useEffect(() => {
    let active = true;

    getCommunities({ per_page: 4 })
      .then((response) => {
        if (!active) return;
        const list = response.data?.data || response.data?.communities || [];
        setCommunities(Array.isArray(list) ? list.slice(0, 4) : []);
      })
      .catch(() => {
        if (active) setCommunities([]);
      });

    const loadContactInfo = () => {
      getPublicContactInfo()
        .then((response) => {
          if (active) {
            setContactInfo(normalizeContactInfoResponse(response.data?.contact_info));
          }
        })
        .catch(() => {
          if (active) setContactInfo(EMPTY_CONTACT_INFO);
        });
    };

    loadContactInfo();

    const onUpdated = (event) => {
      if (event?.detail) {
        setContactInfo(normalizeContactInfoResponse(event.detail));
      } else {
        loadContactInfo();
      }
    };

    window.addEventListener('jodo:contact-info-updated', onUpdated);
    return () => {
      active = false;
      window.removeEventListener('jodo:contact-info-updated', onUpdated);
    };
  }, []);

  const socialLinks = buildConfiguredSocialLinks(contactInfo);
  const telHref = formatTelHref(contactInfo.phone);

  const configuredLegalPages = [];
  if (contactInfo.privacy_policy) {
    configuredLegalPages.push({
      id: 'privacy',
      title: t('Privacy Policy'),
      body: contactInfo.privacy_policy,
    });
  }
  if (contactInfo.terms_conditions) {
    configuredLegalPages.push({
      id: 'terms',
      title: t('Terms & Conditions'),
      body: contactInfo.terms_conditions,
    });
  }

  return (
    <footer className="bg-navy-950 text-white mt-auto">
      <div className="container-custom py-14">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
          {/* 1. Brand Column */}
          <div>
            <Link to="/" className="inline-flex items-center gap-2.5">
              <BrandLogo variant="footer" />
            </Link>
            <p className="text-navy-300 text-sm mt-4 leading-relaxed">
              {t('Every voice matters. JODO is a citizen participation interface for communities, issues, events, and ideas.')}
            </p>
            <p className="text-navy-400 text-xs mt-3" style={{ fontFamily: 'var(--font-hindi)' }}>
              {t('हर हाथ जुड़े, हर आवाज़ सुनी जाए।')}
            </p>
          </div>

          {/* 2. Quick Links */}
          <div>
            <h4 className="text-xs font-bold text-white uppercase tracking-[0.16em] mb-4">
              {t('Quick Links')}
            </h4>
            <ul className="space-y-2.5">
              {quickLinks.map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className="text-sm text-navy-300 hover:text-saffron-300 transition-colors"
                  >
                    {t(link.label)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* 3. Live Communities + Visible Contact Us CTA below */}
          <div>
            <h4 className="text-xs font-bold text-white uppercase tracking-[0.16em] mb-4">
              {t('Communities')}
            </h4>
            <ul className="space-y-2.5">
              {communities.map((community) => (
                <li key={community.id}>
                  <Link
                    to={`/community/${community.id}`}
                    className="text-sm text-navy-300 hover:text-saffron-300 transition-colors"
                  >
                    {community.name}
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  to="/communities"
                  className="text-sm text-navy-300 hover:text-saffron-300 transition-colors"
                >
                  {t('Explore Communities')}
                </Link>
              </li>
              <li>
                <Link
                  to="/register"
                  className="text-sm text-navy-300 hover:text-saffron-300 transition-colors"
                >
                  {t('Join Community')}
                </Link>
              </li>
            </ul>

            <div className="mt-5 pt-4 border-t border-white/10">
              <Link
                to="/contact"
                className="inline-flex items-center gap-2 rounded-xl border border-saffron-400/50 bg-saffron-500/15 px-3.5 py-2 text-xs font-bold text-saffron-200 transition-colors hover:bg-saffron-500 hover:text-navy-950"
              >
                <span>{t('Contact Us')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* 4. Official Contact & Configured Social Media */}
          <div>
            <h4 className="text-xs font-bold text-white uppercase tracking-[0.16em] mb-4">
              {t('Contact Us')}
            </h4>

            <div className="space-y-2.5">
              {contactInfo.official_email && (
                <a
                  href={`mailto:${contactInfo.official_email}`}
                  className="flex items-start gap-2.5 text-sm text-navy-300 hover:text-saffron-300 transition-colors"
                >
                  <Mail className="w-4 h-4 mt-0.5 text-saffron-400 shrink-0" />
                  <span className="break-all">{contactInfo.official_email}</span>
                </a>
              )}

              {contactInfo.phone && telHref && (
                <a
                  href={telHref}
                  className="flex items-start gap-2.5 text-sm text-navy-300 hover:text-saffron-300 transition-colors"
                >
                  <Phone className="w-4 h-4 mt-0.5 text-saffron-400 shrink-0" />
                  <span>{contactInfo.phone}</span>
                </a>
              )}

              {contactInfo.office_address && (
                <p className="flex items-start gap-2.5 text-sm text-navy-300 leading-relaxed">
                  <MapPin className="w-4 h-4 mt-0.5 text-saffron-400 shrink-0" />
                  <span>{contactInfo.office_address}</span>
                </p>
              )}

              {!contactInfo.official_email &&
                !contactInfo.phone &&
                !contactInfo.office_address && (
                  <p className="text-sm text-navy-300 leading-relaxed">
                    {t('Reach out to our team directly through the Contact Us page.')}
                  </p>
                )}
            </div>

            {socialLinks.length > 0 && (
              <div className="mt-5">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-navy-400 mb-2.5">
                  {t('Social Media')}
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
                      className="w-9 h-9 rounded-xl border border-white/10 text-navy-200 hover:border-saffron-400 hover:text-saffron-300 transition-colors flex items-center justify-center"
                    >
                      <SocialIcon platformKey={item.key} className="w-4 h-4" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Legal & Copyright Bar */}
      <div className="border-t border-white/10">
        <div className="container-custom flex flex-col sm:flex-row items-center justify-between py-5 gap-3">
          <p className="text-xs text-navy-400 text-center sm:text-left">
            &copy; {currentYear} {platformName || 'JODO'} &mdash; {t("India's Citizen Participation Platform.")}
          </p>
          {configuredLegalPages.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs">
              {configuredLegalPages.map((page) => (
                <button
                  key={page.id}
                  type="button"
                  onClick={() => setLegal(page)}
                  className="text-navy-300 hover:text-saffron-300 cursor-pointer"
                >
                  {page.title}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <Modal
        isOpen={Boolean(legal)}
        onClose={() => setLegal(null)}
        title={legal?.title || ''}
      >
        <p className="text-sm leading-relaxed text-navy-700 whitespace-pre-line">
          {legal?.body || ''}
        </p>
      </Modal>
    </footer>
  );
}
