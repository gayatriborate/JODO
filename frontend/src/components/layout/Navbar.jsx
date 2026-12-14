import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Menu, X, ChevronDown, ChevronRight, User, LogOut, LayoutDashboard,
  Home, Info, Users, MessageSquareText, MapPinned, CalendarDays,
  FileChartColumn, Lightbulb,
} from 'lucide-react';
import { Modal } from '../common';
import BrandLogo from '../common/BrandLogo';
import LanguageSelector from '../common/LanguageSelector';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';


const navLinks = [
  { label: 'Home', to: '/', icon: Home },
  { label: 'About Us', to: '/about', icon: Info },
  { label: 'Communities', to: '/communities', icon: Users },
  { label: "People's Voice", to: '/peoples-voice', icon: MessageSquareText },
  { label: 'India Network', to: '/india-network', icon: MapPinned },
  { label: 'Events', to: '/events', icon: CalendarDays },
  { label: 'Reports', to: '/reports', icon: FileChartColumn },
  { label: 'Leadership & Ideas', to: '/leadership', icon: Lightbulb },
];

export default function Navbar() {
  const { user, loading, logout } = useAuth();
  const { t } = useLanguage();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [exploreExpanded, setExploreExpanded] = useState(true);
  const [scrolled, setScrolled] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const profileRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();

  const isLoggedIn = Boolean(user);
  const userName = user?.name || t('Citizen');

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setProfileOpen(false);
  }, [location.pathname]);


  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [mobileOpen]);

  useEffect(() => {
    const onPointer = (event) => {
      if (profileRef.current && !profileRef.current.contains(event.target)) setProfileOpen(false);
    };
    const onKey = (event) => {
      if (event.key === 'Escape') {
        setProfileOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, []);



const [logoutLoading, setLogoutLoading] = useState(false);
const [logoutError, setLogoutError] = useState('');

const handleLogout = async () => {
  if (logoutLoading) return;

  setLogoutLoading(true);
  setLogoutError('');

  try {
    await logout();

    setProfileOpen(false);
    setConfirmLogout(false);
    setMobileOpen(false);

    navigate('/login', { replace: true });
  } catch (error) {
    console.error('Logout failed:', error);

    setLogoutError(
      error.response?.data?.message ||
      t('Unable to logout. Please try again.')
    );
  } finally {
    setLogoutLoading(false);
  }
};


  const desktopLink = ({ isActive }) =>
    `group relative inline-flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-[12px] xl:text-[13px] font-semibold whitespace-nowrap transition-colors ${
      isActive
        ? 'bg-saffron-100 text-saffron-800'
        : 'text-navy-900 hover:bg-navy-100'
    }`;

  return (
    <header className={`sticky top-0 z-50 border-b bg-[#EAF0F8] transition-colors ${
      scrolled
        ? 'border-navy-200'
        : 'border-navy-100'
    }`}>
<div className="w-full px-3 flex h-[4.5rem] items-center justify-between gap-3 xl:gap-5">{/* Brand */}
        <Link to="/" className="flex items-center gap-2.5 shrink-0 group ml-7" aria-label="JODO home">
          <BrandLogo variant="navbar" />
        </Link>


        {/* Desktop navigation */}
        <nav className="hidden xl:flex items-center justify-center gap-0.5 2xl:gap-1" aria-label="Primary">
          {navLinks.map(({ label, to, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/'} className={desktopLink}>
              <Icon size={14} className="opacity-75 transition-opacity group-hover:opacity-100" />
              <span>{t(label)}</span>
            </NavLink>
          ))}
        </nav>


        {/* Right-side language selector, desktop account actions, and mobile menu trigger */}
        <div className="flex items-center gap-2 shrink-0">
          <LanguageSelector />

          {/* Desktop account actions */}
          <div className="hidden xl:flex items-center gap-2 shrink-0">
            {isLoggedIn ? (
              <div className="relative" ref={profileRef}>
                <button
                  type="button"
                  onClick={() => setProfileOpen((open) => !open)}
                  aria-expanded={profileOpen}
                  aria-haspopup="menu"
                  className="flex items-center gap-2 rounded-full border border-navy-200 bg-[#EAF0F8] py-1 pl-1 pr-3 text-sm font-semibold text-navy-900 transition-colors hover:border-saffron-300 cursor-pointer"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-navy-100">
                    <User size={16} className="text-navy-800" />
                  </span>
                  <span className="max-w-24 truncate">{userName}</span>
                  <ChevronDown size={14} className={`transition-transform ${profileOpen ? 'rotate-180' : ''}`} />
                </button>
                {profileOpen && (
                  <div role="menu" className="absolute right-0 mt-2 w-56 overflow-hidden rounded-2xl border border-navy-200 bg-[#EAF0F8] py-2 shadow-sm z-50">
                    <p className="truncate px-4 py-2 text-xs text-navy-700">{t('Signed in as {name}', { name: userName })}</p>
                    <Link role="menuitem" to="/dashboard" onClick={() => setProfileOpen(false)} className="flex items-center gap-2 px-4 py-3 text-sm font-medium text-navy-900 transition-colors hover:bg-saffron-100 hover:text-saffron-800">
                      <LayoutDashboard size={15} /> {t('Dashboard')}
                    </Link>

<button
  type="button"
  className="btn-primary flex-1 disabled:opacity-50"
  onClick={handleLogout}
  disabled={logoutLoading}
>
  {logoutLoading ? t('Logging out...') : t('Logout')}
</button>

                  </div>
                )}
              </div>
            ) : (
              <>
                <Link to="/login" className="rounded-xl px-3 py-2 text-sm font-semibold text-navy-900 transition-colors hover:bg-navy-100">
                  {t('Login')}
                </Link>
                <Link to="/register" className="btn-primary !rounded-xl !py-2.5 !px-4 !text-sm">
                  {t('Join JODO')}
                </Link>
              </>
            )}
          </div>

          {/* Tablet/mobile menu trigger */}
          <button
            type="button"
            onClick={() => setMobileOpen((open) => !open)}
            className="xl:hidden flex h-11 w-11 items-center justify-center rounded-xl border border-navy-200 bg-[#EAF0F8] text-navy-900 transition-colors hover:border-saffron-300 hover:bg-saffron-50 cursor-pointer"
            aria-label={mobileOpen ? t('Close menu') : t('Open menu')}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav"
          >
            {mobileOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </div>


      {/* Mobile/tablet slide-in navigation drawer */}
      <div
        id="mobile-nav"
        aria-hidden={!mobileOpen}
        inert={!mobileOpen ? true : undefined}
        className={`fixed inset-0 z-[60] xl:hidden transition-opacity duration-300 ${
          mobileOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <div
          className="absolute inset-0 bg-navy-950/45 backdrop-blur-[2px]"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />

        <aside
          aria-label="Mobile navigation"
          className={`relative flex h-full w-[min(86vw,22rem)] flex-col bg-[#FAF7F2] text-navy-900 shadow-2xl transition-transform duration-300 ease-out ${
            mobileOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {/* Drawer Header with JODO Logo & Close Button */}
          <div className="flex items-center justify-between border-b border-[#E7E0D4] bg-[#FFFDF9] px-5 pb-4 pt-[max(1rem,env(safe-area-inset-top))]">
            <Link
              to="/"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2.5 shrink-0"
              aria-label="JODO home"
            >
              <BrandLogo variant="drawer" />
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label={t('Close menu')}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E2DAD0] bg-white text-navy-900 transition-colors hover:border-saffron-300 hover:bg-saffron-50 cursor-pointer"
            >
              <X size={20} />
            </button>
          </div>

          {/* Scrollable Navigation Links */}
          <nav className="flex-1 overflow-y-auto px-5 py-3" aria-label="Mobile">
            <div className="divide-y divide-[#EAE3D7]">
              {navLinks.slice(0, 2).map(({ label, to, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={to === '/'}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `group flex items-center justify-between py-3.5 px-2.5 my-0.5 rounded-xl text-[15px] font-semibold transition-colors ${
                      isActive
                        ? 'bg-saffron-100/80 text-saffron-900'
                        : 'text-navy-900 hover:bg-white/80'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span className="flex items-center gap-3">
                        <Icon
                          size={18}
                          className={isActive ? 'text-saffron-600' : 'text-navy-600 group-hover:text-navy-900'}
                        />
                        <span>{t(label)}</span>
                      </span>
                      <span className="flex items-center gap-2">
                        {isActive && <span className="h-2 w-2 rounded-full bg-saffron-500" aria-hidden="true" />}
                        <ChevronRight size={15} className="text-navy-400" />
                      </span>
                    </>
                  )}
                </NavLink>
              ))}
            </div>

            {/* Expandable Platform Section */}
            <div className="mt-2 border-t border-[#EAE3D7] pt-2">
              <button
                type="button"
                onClick={() => setExploreExpanded((open) => !open)}
                aria-expanded={exploreExpanded}
                className="flex w-full items-center justify-between rounded-xl px-2.5 py-2.5 text-left text-xs font-bold uppercase tracking-[0.12em] text-navy-600 hover:bg-white/60 cursor-pointer"
              >
                <span>{t('Explore JODO')}</span>
                <ChevronDown
                  size={16}
                  className={`text-navy-500 transition-transform duration-200 ${
                    exploreExpanded ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {exploreExpanded && (
                <div className="divide-y divide-[#EAE3D7] pl-1">
                  {navLinks.slice(2).map(({ label, to, icon: Icon }) => (
                    <NavLink
                      key={to}
                      to={to}
                      onClick={() => setMobileOpen(false)}
                      className={({ isActive }) =>
                        `group flex items-center justify-between py-3 px-2.5 my-0.5 rounded-xl text-[15px] font-semibold transition-colors ${
                          isActive
                            ? 'bg-saffron-100/80 text-saffron-900'
                            : 'text-navy-900 hover:bg-white/80'
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <span className="flex items-center gap-3">
                            <Icon
                              size={18}
                              className={isActive ? 'text-saffron-600' : 'text-navy-600 group-hover:text-navy-900'}
                            />
                            <span>{t(label)}</span>
                          </span>
                          <span className="flex items-center gap-2">
                            {isActive && <span className="h-2 w-2 rounded-full bg-saffron-500" aria-hidden="true" />}
                            <ChevronRight size={15} className="text-navy-400" />
                          </span>
                        </>
                      )}
                    </NavLink>
                  ))}
                </div>
              )}
            </div>
          </nav>

          {/* Account & Auth Footer */}
          <div className="border-t border-[#E7E0D4] bg-[#FFFDF9] px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {loading ? (
              <p className="py-2 text-xs font-medium text-navy-500">{t('Checking account…')}</p>
            ) : isLoggedIn ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2.5 px-1 pb-1">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-navy-100 text-navy-800">
                    <User size={15} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-navy-950">{userName}</p>
                    <p className="text-[11px] text-navy-500">{t('Citizen Account')}</p>
                  </div>
                </div>
                <NavLink
                  to="/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `btn-secondary w-full !py-2.5 !text-sm ${
                      isActive ? '!border-saffron-400 !bg-saffron-50 !text-saffron-900' : '!bg-white'
                    }`
                  }
                >
                  <LayoutDashboard size={16} /> {t('Dashboard')}
                </NavLink>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    setConfirmLogout(true);
                  }}
                  className="btn-outline w-full !py-2.5 !text-sm !border-red-200 !bg-white !text-red-600 hover:!bg-red-50"
                >
                  <LogOut size={16} /> {t('Logout')}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="btn-secondary w-full !bg-white !py-2.5 !text-sm"
                >
                  {t('Login')}
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                  className="btn-primary w-full !py-2.5 !text-sm"
                >
                  {t('Join JODO')}
                </Link>
              </div>
            )}
          </div>
        </aside>
      </div>



<Modal
  isOpen={confirmLogout}
  onClose={() => setConfirmLogout(false)}
  title={t('Log out of JODO?')}
>
  <p className="text-sm text-navy-600">
    {t('Your demo session on this browser will end. Saved community and event choices stay in local storage.')}
  </p>

  {logoutError && (
    <p className="mb-3 text-sm text-red-600" role="alert">
      {logoutError}
    </p>
  )}

  <div className="mt-6 flex gap-3">
    <button
      type="button"
      className="btn-secondary flex-1"
      onClick={() => setConfirmLogout(false)}
    >
      {t('Stay signed in')}
    </button>

    <button
      type="button"
      className="btn-primary flex-1 disabled:opacity-50"
      onClick={handleLogout}
      disabled={logoutLoading}
    >
      {logoutLoading ? t('Logging out...') : t('Logout')}
    </button>
  </div>
</Modal>

    </header>
  );
}
