import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, Globe, MessageCircle, Video } from 'lucide-react';
import { Modal } from '../common';

const footerSections = [
  {
    title: 'Platform',
    links: [
      { label: 'Home', to: '/' },
      { label: 'About Us', to: '/about' },
      { label: 'Communities', to: '/communities' },
      { label: "People's Voice", to: '/peoples-voice' },
    ],
  },
  {
    title: 'Explore',
    links: [
      { label: 'India Network', to: '/india-network' },
      { label: 'Events', to: '/events' },
      { label: 'Reports', to: '/reports' },
      { label: 'Leadership & Ideas', to: '/leadership' },
      { label: 'Dashboard', to: '/dashboard' },
    ],
  },
  {
    title: 'Communities',
    links: [
      { label: 'Kisan Jodo', to: '/community/1' },
      { label: 'Yuva Jodo', to: '/community/3' },
      { label: 'Mahila Jodo', to: '/community/5' },
      { label: 'All communities', to: '/communities' },
    ],
  },
];

const legalCopy = {
  Privacy: 'This frontend demo stores a display name, profile fields, joined communities, and event registrations in your browser only. Nothing is sent to a server, and no analytics account is connected.',
  Terms: 'JODO in this build is a demonstration interface. Submissions, registrations, and admin edits stay in the browser session or local storage and do not create official records.',
  Guidelines: 'Treat demo discussions with respect. Do not post private data about real people. Sample communities and issues are illustrative and are not live civic records.',
};

const socials = [
  { name: 'Website', icon: Globe },
  { name: 'Messages', icon: MessageCircle },
  { name: 'Video', icon: Video },
];
const currentYear = new Date().getFullYear();

export default function Footer() {
  const [legal, setLegal] = useState(null);
  const [socialNote, setSocialNote] = useState('');

  return (
    <footer className="bg-navy-950 text-white mt-auto">
      <div className="container-custom py-14">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-10">
          <div className="sm:col-span-2 lg:col-span-1">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-navy-900 font-black">J<span className="text-saffron-500">O</span></span>
              <span>
                <span className="block text-xl font-extrabold tracking-tight">JO<span className="text-saffron-400">DO</span></span>
                <span className="block text-saffron-400 text-xs font-medium" style={{ fontFamily: 'var(--font-hindi)' }}>
                  जोड़ो भारत
                </span>
              </span>
            </Link>
            <p className="text-navy-300 text-sm mt-4 leading-relaxed">
              Every voice matters. JODO is a citizen participation interface for communities, issues, events, and ideas.
            </p>
            <p className="text-navy-400 text-xs mt-3" style={{ fontFamily: 'var(--font-hindi)' }}>
              हर हाथ जुड़े, हर आवाज़ सुनी जाए।
            </p>
          </div>

          {footerSections.map((section) => (
            <div key={section.title}>
              <h4 className="text-xs font-bold text-white uppercase tracking-[0.16em] mb-4">{section.title}</h4>
              <ul className="space-y-2.5">
                {section.links.map((link) => (
                  <li key={link.to + link.label}>
                    <Link to={link.to} className="text-sm text-navy-300 hover:text-saffron-300 transition-colors">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div>
            <h4 className="text-xs font-bold text-white uppercase tracking-[0.16em] mb-4">Contact</h4>
            <p className="flex items-start gap-2 text-sm text-navy-300">
              <Mail className="w-4 h-4 mt-0.5 text-saffron-400 shrink-0" />
              <span>contact@jodo.demo — no inbox is monitored in this frontend demo.</span>
            </p>
            <div className="mt-4 flex gap-2">
              {socials.map(({ name, icon: Icon }) => (
                <button
                  key={name}
                  type="button"
                  aria-label={`${name} — demo only`}
                  onClick={() => setSocialNote(`${name} is not connected in this demo.`)}
                  className="w-10 h-10 rounded-xl border border-white/10 text-navy-200 hover:border-saffron-400 hover:text-saffron-300 transition-colors cursor-pointer flex items-center justify-center"
                >
                  <Icon className="w-4 h-4" />
                </button>
              ))}
            </div>
            {socialNote && <p className="mt-3 text-xs text-navy-400">{socialNote}</p>}
          </div>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="container-custom flex flex-col sm:flex-row items-center justify-between py-5 gap-3">
          <p className="text-xs text-navy-400 text-center sm:text-left">
            &copy; {currentYear} JODO — India&apos;s Citizen Participation Platform. Demo interface.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs">
            {Object.keys(legalCopy).map((name) => (
              <button key={name} type="button" onClick={() => setLegal(name)} className="text-navy-300 hover:text-saffron-300 cursor-pointer">
                {name === 'Guidelines' ? 'Community Guidelines' : name === 'Terms' ? 'Terms' : 'Privacy Policy'}
              </button>
            ))}
          </div>
        </div>
      </div>

      <Modal isOpen={Boolean(legal)} onClose={() => setLegal(null)} title={legal === 'Guidelines' ? 'Community Guidelines' : legal === 'Terms' ? 'Terms' : 'Privacy Policy'}>
        <p className="text-sm leading-relaxed text-navy-600">{legal ? legalCopy[legal] : ''}</p>
      </Modal>
    </footer>
  );
}
