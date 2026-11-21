import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, ChevronDown, User, LogOut, LayoutDashboard } from 'lucide-react';
import { clearDemoProfile } from '../../data/demoState';
import { Modal } from '../common';

const navLinks = [
  { label: 'Home', to: '/' },
  { label: 'About Us', to: '/about' },
  { label: 'Communities', to: '/communities' },
  { label: "People's Voice", to: '/peoples-voice' },
  { label: 'India Network', to: '/india-network' },
  { label: 'Events', to: '/events' },
  { label: 'Reports', to: '/reports' },
  { label: 'Leadership & Ideas', to: '/leadership' },
];

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const profileRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();

  const isLoggedIn = typeof window !== 'undefined' && (
    localStorage.getItem('jodo_logged_in') === 'true' ||
    sessionStorage.getItem('jodo_logged_in') === 'true'
  );
  const userName = typeof window !== 'undefined'
    ? localStorage.getItem('jodo_user_name') || sessionStorage.getItem('jodo_user_name') || 'Citizen'
    : 'Citizen';

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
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

  const handleLogout = () => {
    localStorage.removeItem('jodo_logged_in');
    localStorage.removeItem('jodo_user_name');
    sessionStorage.removeItem('jodo_logged_in');
    sessionStorage.removeItem('jodo_user_name');
    clearDemoProfile();
    setProfileOpen(false);
    setConfirmLogout(false);
    setMobileOpen(false);
    navigate('/login');
  };

  const desktopLink = ({ isActive }) =>
    `relative px-1.5 py-1 text-[13px] xl:text-sm font-medium transition-colors border-b-2 ${
      isActive
        ? 'text-saffron-600 border-saffron-500'
        : 'text-navy-700 border-transparent hover:text-saffron-600'
    }`;

  return (
    <header
      className={`sticky top-0 z-50 transition-all duration-300 ${
        scrolled
          ? 'bg-white/95 backdrop-blur-md shadow-sm border-b border-navy-100'
          : 'bg-white border-b border-navy-100/70'
      }`}
    >
      <div className="container-custom flex items-center justify-between h-[4.25rem] gap-4">
        <Link to="/" className="flex items-center gap-2.5 shrink-0" aria-label="JODO home">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-900 text-white shadow-sm">
            <span className="text-lg font-black tracking-tight">J<span className="text-saffron-400">O</span></span>
          </span>
          <span className="leading-tight">
            <span className="block text-xl font-extrabold text-navy-900 tracking-tight">
              JO<span className="text-saffron-500">DO</span>
            </span>
            <span className="hidden sm:block text-[11px] text-navy-500 font-medium" style={{ fontFamily: 'var(--font-hindi)' }}>
              जोड़ो भारत
            </span>
          </span>
        </Link>

        <nav className="hidden lg:flex items-center gap-1 xl:gap-2" aria-label="Primary">
          {navLinks.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.to === '/'} className={desktopLink}>
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden lg:flex items-center gap-3">
          {isLoggedIn ? (
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => setProfileOpen((open) => !open)}
                aria-expanded={profileOpen}
                aria-haspopup="menu"
                className="flex items-center gap-2 rounded-full border border-navy-100 bg-white py-1 pl-1 pr-3 text-sm font-medium text-navy-700 hover:border-saffron-300 transition-colors cursor-pointer"
              >
                <span className="w-8 h-8 rounded-full bg-saffron-100 flex items-center justify-center">
                  <User size={16} className="text-saffron-600" />
                </span>
                <span className="max-w-28 truncate">{userName}</span>
                <ChevronDown size={14} className={`transition-transform ${profileOpen ? 'rotate-180' : ''}`} />
              </button>

              {profileOpen && (
                <div role="menu" className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-navy-100 py-2 z-50">
                  <p className="px-4 py-2 text-xs text-navy-400 truncate">Signed in as {userName}</p>
                  <Link
                    role="menuitem"
                    to="/dashboard"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2 px-4 py-2.5 text-sm text-navy-700 hover:bg-saffron-50 hover:text-saffron-700 transition-colors"
                  >
                    <LayoutDashboard size={15} /> Dashboard
                  </Link>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => { setProfileOpen(false); setConfirmLogout(true); }}
                    className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                  >
                    <LogOut size={15} /> Logout
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <Link to="/login" className="text-sm font-semibold text-navy-700 hover:text-saffron-600 transition-colors">
                Login
              </Link>
              <Link to="/register" className="btn-primary !py-2 !px-5 !text-sm">
                Join JODO
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((open) => !open)}
          className="lg:hidden flex items-center justify-center w-11 h-11 rounded-xl text-navy-700 hover:bg-navy-50 transition-colors cursor-pointer"
          aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={mobileOpen}
          aria-controls="mobile-nav"
        >
          {mobileOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      {mobileOpen && (
        <div id="mobile-nav" className="lg:hidden border-t border-navy-100 bg-white shadow-xl max-h-[calc(100dvh-4.25rem)] overflow-y-auto">
          <nav className="container-custom py-4 space-y-1" aria-label="Mobile">
            {navLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `block px-4 py-3 rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-saffron-50 text-saffron-700'
                      : 'text-navy-700 hover:bg-navy-50'
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}

            <div className="border-t border-navy-100 pt-3 mt-3 space-y-2">
              {isLoggedIn ? (
                <>
                  <Link to="/dashboard" onClick={() => setMobileOpen(false)} className="btn-secondary w-full">
                    <LayoutDashboard size={16} /> Dashboard
                  </Link>
                  <button type="button" onClick={() => { setMobileOpen(false); setConfirmLogout(true); }} className="btn-outline w-full !text-red-600 !border-red-200">
                    <LogOut size={16} /> Logout
                  </button>
                </>
              ) : (
                <>
                  <Link to="/login" onClick={() => setMobileOpen(false)} className="btn-secondary w-full">Login</Link>
                  <Link to="/register" onClick={() => setMobileOpen(false)} className="btn-primary w-full">Join JODO</Link>
                </>
              )}
            </div>
          </nav>
        </div>
      )}

      <Modal isOpen={confirmLogout} onClose={() => setConfirmLogout(false)} title="Log out of JODO?">
        <p className="text-sm text-navy-600">Your demo session on this browser will end. Saved community and event choices stay in local storage.</p>
        <div className="mt-6 flex gap-3">
          <button type="button" className="btn-secondary flex-1" onClick={() => setConfirmLogout(false)}>Stay signed in</button>
          <button type="button" className="btn-primary flex-1" onClick={handleLogout}>Logout</button>
        </div>
      </Modal>
    </header>
  );
}
