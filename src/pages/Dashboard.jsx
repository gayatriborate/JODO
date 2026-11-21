import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { communities } from '../data/communities';
import { events } from '../data/events';
import { indianStates, languages } from '../data/india';
import { readDemoIds, writeDemoIds } from '../data/demoState';
import { clearDemoProfile } from '../data/demoState';
import { StatusBadge } from '../components/common/index';
import {
  User, Mail, Briefcase, Calendar, Bell, Clock, Users, LogIn,
  CheckCircle, MessageSquare, AlertTriangle, Heart, Star,
  Edit3, Save, ChevronRight, TrendingUp, Shield, LogOut
} from 'lucide-react';

const mockSubmissions = [
  { id: 1, title: 'Broken streetlights in Sector 12', status: 'Under Review', date: '2026-11-16', upvotes: 34 },
  { id: 2, title: 'Need speed breakers near school zone', status: 'In Progress', date: '2026-11-08', upvotes: 67 },
];

const mockNotifications = [
  { id: 1, icon: Heart, text: 'Your issue received 10 new upvotes', time: '2 hours ago', color: 'text-red-500' },
  { id: 2, icon: MessageSquare, text: 'New comment on "Broken streetlights in Sector 12"', time: '5 hours ago', color: 'text-blue-500' },
  { id: 3, icon: Users, text: 'Kisan Jodo community posted a new update', time: '1 day ago', color: 'text-growth-600' },
  { id: 4, icon: Calendar, text: 'Reminder: Nagrik Samvaad event in 3 days', time: '1 day ago', color: 'text-saffron-600' },
];

const mockActivities = [
  { id: 1, action: 'Joined', target: 'Yuva Jodo community', time: '2 days ago', icon: Users },
  { id: 2, action: 'Submitted issue', target: 'Need speed breakers near school zone', time: '5 days ago', icon: AlertTriangle },
  { id: 3, action: 'Upvoted issue', target: 'Water supply disruption in Block C', time: '1 week ago', icon: TrendingUp },
  { id: 4, action: 'RSVP\'d for', target: 'Kisan Samvaad – Farmer\'s Dialogue', time: '1 week ago', icon: Calendar },
  { id: 5, action: 'Joined', target: 'Citizen Jodo community', time: '2 weeks ago', icon: Users },
];

export default function Dashboard() {
  const navigate = useNavigate();
  const isLoggedIn = localStorage.getItem('jodo_logged_in') === 'true' || sessionStorage.getItem('jodo_logged_in') === 'true';
  const userName = localStorage.getItem('jodo_user_name') || sessionStorage.getItem('jodo_user_name') || 'Citizen';
  const [displayName, setDisplayName] = useState(userName);

  const [joinedIds, setJoinedIds] = useState(() => [...readDemoIds('jodo_joined_communities', ['1', '3', '5', '11'])].map(Number));
  const [registeredEventIds] = useState(() => readDemoIds('jodo_registered_events'));
  const [profileForm, setProfileForm] = useState({
    name: userName,
    email: localStorage.getItem('jodo_user_email') || 'citizen@jodo.in',
    profession: localStorage.getItem('jodo_user_profession') || 'Community Volunteer',
    state: localStorage.getItem('jodo_user_state') || '',
    district: localStorage.getItem('jodo_user_district') || '',
    city: localStorage.getItem('jodo_user_city') || '',
    language: localStorage.getItem('jodo_user_language') || '',
  });
  const [profilePhotoName, setProfilePhotoName] = useState(() => localStorage.getItem('jodo_profile_photo_name') || '');
  const [saved, setSaved] = useState(false);
  const [notifications, setNotifications] = useState(() => mockNotifications.map((notification) => ({ ...notification, read: false })));
  const profileDistricts = indianStates.find((state) => state.name === profileForm.state)?.districts || [];
  const profileFields = [profileForm.name, profileForm.email, profileForm.profession, profileForm.state, profileForm.district, profileForm.city, profileForm.language];
  const profileCompletion = Math.round((profileFields.filter(Boolean).length / profileFields.length) * 100);

  const handleLogout = () => {
    localStorage.removeItem('jodo_logged_in');
    localStorage.removeItem('jodo_user_name');
    sessionStorage.removeItem('jodo_logged_in');
    sessionStorage.removeItem('jodo_user_name');
    clearDemoProfile();
    navigate('/login');
  };

  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-warm-50 flex items-center justify-center px-4">
        <div className="card max-w-md w-full text-center py-12">
          <div className="w-20 h-20 rounded-full bg-navy-100 flex items-center justify-center mx-auto mb-6">
            <LogIn className="w-10 h-10 text-navy-400" />
          </div>
          <h2 className="text-2xl font-bold text-navy-900 mb-3">Please Login First</h2>
          <p className="text-navy-500 mb-6">
            You need to be logged in to access your dashboard.
          </p>
          <Link to="/login" className="btn-primary">
            <LogIn className="w-5 h-5" />
            Go to Login
          </Link>
        </div>
      </div>
    );
  }

  const joinedCommunities = communities.filter((c) => joinedIds.includes(c.id));
  const suggestedCommunities = communities.filter((c) => !joinedIds.includes(c.id) && c.featured).slice(0, 4);
  const upcomingEvents = events.slice(0, 2);
  const registeredEvents = events.filter((event) => registeredEventIds.has(String(event.id)));

  const handleLeave = (id) => {
    setJoinedIds((prev) => {
      const next = prev.filter((i) => i !== id);
      writeDemoIds('jodo_joined_communities', new Set(next.map(String)));
      return next;
    });
  };

  const handleJoin = (id) => {
    setJoinedIds((prev) => {
      const next = [...new Set([...prev, id])];
      writeDemoIds('jodo_joined_communities', new Set(next.map(String)));
      return next;
    });
  };

  const handleSaveProfile = (e) => {
    e.preventDefault();
    const storage = localStorage.getItem('jodo_logged_in') === 'true' ? localStorage : sessionStorage;
    storage.setItem('jodo_user_name', profileForm.name.trim() || 'Citizen');
    localStorage.setItem('jodo_user_email', profileForm.email.trim());
    localStorage.setItem('jodo_user_profession', profileForm.profession.trim());
    localStorage.setItem('jodo_user_state', profileForm.state);
    localStorage.setItem('jodo_user_district', profileForm.district);
    localStorage.setItem('jodo_user_city', profileForm.city.trim());
    localStorage.setItem('jodo_user_language', profileForm.language);
    localStorage.setItem('jodo_profile_photo_name', profilePhotoName);
    setDisplayName(profileForm.name.trim() || 'Citizen');
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div className="min-h-screen bg-warm-50">
      {/* Demo Dashboard Banner */}
      <div className="bg-gradient-to-r from-saffron-500 to-saffron-600 text-white">
        <div className="container-custom px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-center gap-2 text-sm">
          <Shield className="w-4 h-4" />
          <span className="font-medium">Demo Dashboard</span>
          <span className="opacity-80">— All data shown here is for demonstration purposes</span>
        </div>
      </div>

      {/* Welcome Section */}
      <section className="bg-gradient-to-br from-navy-900 via-navy-800 to-navy-900 text-white px-4 sm:px-6 lg:px-8 py-10 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-saffron-500/5 rounded-full -translate-y-1/2 translate-x-1/2" />
        <div className="container-custom relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-saffron-400 text-sm font-medium mb-1" style={{ fontFamily: 'var(--font-hindi)' }}>
              स्वागत है
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold">Welcome back, {displayName}!</h1>
            <p className="text-navy-300 mt-2">Your citizen dashboard — stay connected, stay informed.</p>
          </div>
          <button
            onClick={handleLogout}
            className="btn-outline !border-white/30 !text-white hover:!bg-white/10 self-start"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>
      </section>

      <div className="container-custom px-4 sm:px-6 lg:px-8 py-10 space-y-10">

        {/* Profile Summary Card */}
        <div className="card bg-gradient-to-r from-white to-saffron-50/30">
          <h2 className="text-lg font-bold text-navy-900 mb-4 flex items-center gap-2">
            <User className="w-5 h-5 text-saffron-500" />
            Profile Summary
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <p className="text-xs text-navy-400 uppercase tracking-wider mb-1">Name</p>
              <p className="font-semibold text-navy-900">{profileForm.name || 'Citizen'}</p>
            </div>
            <div>
              <p className="text-xs text-navy-400 uppercase tracking-wider mb-1">Email</p>
              <p className="font-semibold text-navy-900">{profileForm.email || 'Not provided'}</p>
            </div>
            <div>
              <p className="text-xs text-navy-400 uppercase tracking-wider mb-1">Profession</p>
              <p className="font-semibold text-navy-900">{profileForm.profession || 'Not provided'}</p>
            </div>
            <div>
              <p className="text-xs text-navy-400 uppercase tracking-wider mb-1">Location</p>
              <p className="font-semibold text-navy-900">{[profileForm.city, profileForm.district, profileForm.state].filter(Boolean).join(', ') || 'Not provided'}</p>
            </div>
            <div>
              <p className="text-xs text-navy-400 uppercase tracking-wider mb-1">Preferred Language</p>
              <p className="font-semibold text-navy-900">{profileForm.language || 'Not provided'}</p>
            </div>
            <div>
              <p className="text-xs text-navy-400 uppercase tracking-wider mb-1">Member Since</p>
              <p className="font-semibold text-navy-900">November 2026</p>
            </div>
            <div>
              <p className="text-xs text-navy-400 uppercase tracking-wider mb-1">Profile Completion</p>
              <div className="flex items-center gap-3 mt-1">
                <div className="flex-1 h-2.5 rounded-full bg-navy-100 overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-saffron-400 to-saffron-500 rounded-full" style={{ width: `${profileCompletion}%` }} />
                </div>
                <span className="text-sm font-bold text-saffron-600">{profileCompletion}%</span>
              </div>
            </div>
          </div>
        </div>

        {/* Two-column layout: communities + voice */}
        <div className="grid lg:grid-cols-2 gap-10">

          {/* My Communities */}
          <div>
            <h2 className="text-xl font-bold text-navy-900 mb-4 flex items-center gap-2">
              <Users className="w-5 h-5 text-growth-500" />
              My Communities
            </h2>
            <div className="space-y-3">
              {joinedCommunities.length === 0 ? (
                <div className="card text-center py-8">
                  <p className="text-navy-400 text-sm">You haven't joined any communities yet.</p>
                </div>
              ) : (
                joinedCommunities.map((c) => (
                  <div key={c.id} className="card !p-4 flex items-center gap-3">
                    <span className="text-2xl">{c.icon}</span>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-navy-900 truncate">{c.name}</p>
                      <p className="text-xs text-navy-400">{c.members.toLocaleString()} members</p>
                    </div>
                    <button
                      onClick={() => handleLeave(c.id)}
                      className="text-xs font-medium text-red-500 hover:text-red-600 hover:bg-red-50 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                    >
                      Leave
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Suggested Communities */}
            <h3 className="text-lg font-bold text-navy-900 mt-8 mb-3 flex items-center gap-2">
              <Star className="w-5 h-5 text-saffron-500" />
              Suggested Communities
            </h3>
            <div className="space-y-3">
              {suggestedCommunities.map((c) => (
                <div key={c.id} className="card !p-4 flex items-center gap-3 border-dashed">
                  <span className="text-2xl">{c.icon}</span>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-navy-900 truncate">{c.name}</p>
                    <p className="text-xs text-navy-400">{c.members.toLocaleString()} members</p>
                  </div>
                  {joinedIds.includes(c.id) ? (
                    <span className="badge-green text-xs flex items-center gap-1">
                      <CheckCircle className="w-3 h-3" />
                      Joined
                    </span>
                  ) : (
                    <button
                      onClick={() => handleJoin(c.id)}
                      className="text-xs font-medium text-growth-600 hover:text-growth-700 hover:bg-growth-50 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                    >
                      + Join
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* My People's Voice Submissions */}
          <div>
            <h2 className="text-xl font-bold text-navy-900 mb-4 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-saffron-500" />
              My People's Voice Submissions
            </h2>
            <div className="space-y-3">
              {mockSubmissions.map((sub) => (
                <div key={sub.id} className="card !p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-navy-900">{sub.title}</p>
                      <div className="flex items-center gap-3 mt-2">
                        <StatusBadge status={sub.status} />
                        <span className="text-xs text-navy-400">{sub.date}</span>
                        <span className="text-xs text-navy-400">👍 {sub.upvotes}</span>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-navy-300 flex-shrink-0 mt-1" />
                  </div>
                </div>
              ))}
              <span className="badge bg-yellow-100 text-yellow-700 text-xs mt-2 inline-block">📋 Sample Data</span>
            </div>

            {/* Upcoming Events */}
            <h2 className="text-xl font-bold text-navy-900 mt-8 mb-4 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-blue-500" />
              Upcoming Events
            </h2>
            <div className="space-y-3">
              {upcomingEvents.map((ev) => (
                <div key={ev.id} className="card !p-4 hover:border-blue-200">
                  <h4 className="font-semibold text-navy-900">{ev.title}</h4>
                  <p className="text-sm text-navy-500 mt-1" style={{ fontFamily: 'var(--font-hindi)' }}>{ev.hindi}</p>
                  <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-navy-400">
                    <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" />{ev.date}</span>
                    <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" />{ev.time}</span>
                    <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5" />{ev.attendees} attending</span>
                  </div>
                </div>
              ))}
            </div>
            <h3 className="mt-7 mb-3 text-lg font-bold text-navy-900">Registered Events</h3>
            <div className="space-y-3">
              {registeredEvents.length === 0 ? (
                <div className="card !p-4 text-sm text-navy-500">You have not registered for a demo event yet.</div>
              ) : registeredEvents.map((event) => (
                <div key={event.id} className="card !p-4 border-growth-200">
                  <p className="font-semibold text-navy-900">{event.title}</p>
                  <p className="mt-1 text-xs text-navy-500">{event.date} · {event.location}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Notifications */}
        <div>
          <h2 className="text-xl font-bold text-navy-900 mb-4 flex items-center gap-2">
            <Bell className="w-5 h-5 text-saffron-500" />
            Notifications
            <span className="badge bg-saffron-100 text-saffron-700 text-xs ml-1">{notifications.filter((notification) => !notification.read).length} new</span>
            <button
              type="button"
              onClick={() => setNotifications((current) => current.map((notification) => ({ ...notification, read: true })))}
              className="ml-auto text-sm font-medium text-saffron-700 hover:text-saffron-800"
            >
              Mark all read
            </button>
          </h2>
          <div className="card !p-0 divide-y divide-navy-100">
            {notifications.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => setNotifications((current) => current.map((notification) => notification.id === n.id ? { ...notification, read: true } : notification))}
                aria-label={`${n.read ? 'Read' : 'Unread'} notification: ${n.text}`}
                className={`flex w-full items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-navy-50/50 ${n.read ? 'bg-white' : 'bg-saffron-50/40'}`}
              >
                <div className={`w-9 h-9 rounded-full bg-navy-50 flex items-center justify-center flex-shrink-0`}>
                  <n.icon className={`w-4.5 h-4.5 ${n.color}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-navy-800">{n.text}</p>
                  <p className="text-xs text-navy-400 mt-0.5">{n.time}</p>
                </div>
                {!n.read && <span className="h-2 w-2 rounded-full bg-saffron-500" aria-hidden="true" />}
              </button>
            ))}
          </div>
        </div>

        {/* Recent Activities Timeline */}
        <div>
          <h2 className="text-xl font-bold text-navy-900 mb-4 flex items-center gap-2">
            <Clock className="w-5 h-5 text-navy-500" />
            Recent Activities
          </h2>
          <div className="card">
            <div className="relative pl-8">
              {/* Timeline line */}
              <div className="absolute left-3 top-2 bottom-2 w-0.5 bg-navy-100" />

              <div className="space-y-6">
                {mockActivities.map((a) => (
                  <div key={a.id} className="relative">
                    {/* Timeline dot */}
                    <div className="absolute -left-5 top-1 w-4 h-4 rounded-full bg-white border-2 border-saffron-400 z-10" />
                    <div>
                      <p className="text-sm text-navy-800">
                        <span className="font-medium">{a.action}</span>{' '}
                        <span className="text-navy-600">{a.target}</span>
                      </p>
                      <p className="text-xs text-navy-400 mt-0.5 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {a.time}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Profile Edit Section */}
        <div>
          <h2 className="text-xl font-bold text-navy-900 mb-4 flex items-center gap-2">
            <Edit3 className="w-5 h-5 text-navy-500" />
            Edit Profile
          </h2>
          <div className="card max-w-xl">
            <form onSubmit={handleSaveProfile} className="space-y-5">
              <div>
                <label className="block text-sm font-medium text-navy-700 mb-1.5">Full Name</label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-navy-400" />
                  <input
                    type="text"
                    value={profileForm.name}
                    onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                    className="input-field !pl-10"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-navy-700 mb-1.5">Email</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-navy-400" />
                  <input
                    type="email"
                    value={profileForm.email}
                    onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                    className="input-field !pl-10"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-navy-700 mb-1.5">Profession</label>
                <div className="relative">
                  <Briefcase className="absolute left-3 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-navy-400" />
                  <input
                    type="text"
                    value={profileForm.profession}
                    onChange={(e) => setProfileForm({ ...profileForm, profession: e.target.value })}
                    className="input-field !pl-10"
                  />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm font-medium text-navy-700">
                  State / UT
                  <select
                    value={profileForm.state}
                    onChange={(event) => setProfileForm({ ...profileForm, state: event.target.value, district: '' })}
                    className="input-field mt-1.5"
                  >
                    <option value="">Select state</option>
                    {indianStates.map((state) => <option key={state.name}>{state.name}</option>)}
                  </select>
                </label>
                <label className="block text-sm font-medium text-navy-700">
                  District
                  <select
                    value={profileForm.district}
                    onChange={(event) => setProfileForm({ ...profileForm, district: event.target.value })}
                    disabled={!profileForm.state}
                    className="input-field mt-1.5"
                  >
                    <option value="">Select district</option>
                    {profileDistricts.map((district) => <option key={district}>{district}</option>)}
                  </select>
                </label>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm font-medium text-navy-700">
                  City / Village
                  <input value={profileForm.city} onChange={(event) => setProfileForm({ ...profileForm, city: event.target.value })} className="input-field mt-1.5" />
                </label>
                <label className="block text-sm font-medium text-navy-700">
                  Preferred Language
                  <select value={profileForm.language} onChange={(event) => setProfileForm({ ...profileForm, language: event.target.value })} className="input-field mt-1.5">
                    <option value="">Select language</option>
                    {languages.map((language) => <option key={language}>{language}</option>)}
                  </select>
                </label>
              </div>
              <label className="block text-sm font-medium text-navy-700">
                Profile picture
                <input type="file" accept="image/*" onChange={(event) => setProfilePhotoName(event.target.files?.[0]?.name || '')} className="input-field mt-1.5 text-sm" />
                {profilePhotoName && <span className="mt-1 block text-xs text-navy-400">{profilePhotoName} — file name only; no upload occurs.</span>}
              </label>

              <div className="flex items-center gap-3">
                <button type="submit" className="btn-primary">
                  <Save className="w-4 h-4" />
                  Save Changes
                </button>
                {saved && (
                  <span className="inline-flex items-center gap-1.5 text-sm text-growth-600 font-medium animate-pulse">
                    <CheckCircle className="w-4 h-4" />
                    Profile saved successfully!
                  </span>
                )}
              </div>
            </form>
            <p className="text-xs text-navy-400 mt-4">Demo Dashboard — profile settings are saved in this browser only.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
