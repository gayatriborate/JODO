import { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { languages } from '../data/india';
import { useAuth } from '../context/AuthContext';
import { StatusBadge } from '../components/common/index';
import { getUser } from '../services/auth';

import {
  getDistricts,
  getEvents,
  getMyCommunity,
  getMyEventRegistrations,
  getMyIssues,
  getNotifications,
  getStates,
  leaveCommunity,
  markAllNotificationsRead,
  markNotificationRead,
  updateUserProfile,
  getCommunityPaymentHistory,
} from '../services/userFeatures';
import {
  formatEventDateTime,
  getEventPhase,
  isPastEvent,
  parseEventTimestamp,
} from '../utils/eventDates';

import {
  User,
  Mail,
  Briefcase,
  Calendar,
  Bell,
  Users,
  LogIn,
  CheckCircle,
  MessageSquare,
  AlertTriangle,
  Edit3,
  Save,
  ChevronRight,
  TrendingUp,
  LogOut,
  Sparkles,
  ArrowRight,
  Activity,
  MapPin,
  Globe,
  Camera,
  CreditCard,
} from 'lucide-react';

const sectionTitle = 'text-xl sm:text-2xl font-bold text-navy-900 flex items-center gap-3';

const cardStyle = 'rounded-2xl border border-navy-100 bg-white p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg';

const profileFormFromUser = (user) => ({
  name: user?.name || '',
  email: user?.email || '',
  profession: user?.profile?.profession || '',
  state_id: user?.profile?.state_id ? String(user.profile.state_id) : '',
  district_id: user?.profile?.district_id ? String(user.profile.district_id) : '',
  state: user?.profile?.state?.name || '',
  district: user?.profile?.district?.name || '',
  city: user?.profile?.city || '',
  language: user?.profile?.preferred_language || '',
});

export default function Dashboard() {
  const navigate = useNavigate();
  const { user, setUser, logout } = useAuth();
  const [profileForm, setProfileForm] = useState(() => profileFormFromUser(user));
  const [profilePhoto, setProfilePhoto] = useState(null);
  const [profilePhotoName, setProfilePhotoName] = useState('');

  const [myIssues, setMyIssues] = useState([]);
  const [events, setEvents] = useState([]);
  const [registeredEvents, setRegisteredEvents] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [states, setStates] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [pageError, setPageError] = useState('');
  const [profileError, setProfileError] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [saved, setSaved] = useState(false);
  const [joinedCommunities, setJoinedCommunities] = useState([]);
  const [paymentHistory, setPaymentHistory] = useState([]);
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [referenceNow] = useState(() => Date.now());

  useEffect(() => {
    let active = true;
    setProfileForm(profileFormFromUser(user));
    Promise.all([
      getMyCommunity(),
      getMyIssues({ per_page: 100 }),
      getEvents({ per_page: 100 }),
      getMyEventRegistrations(),
      getNotifications(),
      getStates(),
      getCommunityPaymentHistory(),
    ])
      .then(([membershipResponse, issueResponse, eventResponse, registrationResponse, notificationResponse, stateResponse, paymentResponse]) => {
        if (!active) return;
        const joinedList = membershipResponse.data?.communities ||
          (membershipResponse.data?.community ? [membershipResponse.data.community] : []);
        setJoinedCommunities(joinedList.map((community) => ({
  ...community,
  members: Number(
    community.memberships_count ??
    community.members_count ??
    community.members?.length ??
    0
  ),
})));
        setMyIssues(issueResponse.data.data || []);
        setEvents(eventResponse.data.data || []);
        setRegisteredEvents((registrationResponse.data.data || [])
          .map((registration) => registration.event)
          .filter(Boolean));
        setNotifications((notificationResponse.data.data || []).map((notification) => ({
          ...notification,
          read: Boolean(notification.read_at),
          text: notification.data?.message || notification.data?.title || notification.type,
          time: notification.created_at,
          icon: Bell,
          color: 'text-saffron-600',
        })));
        setStates(stateResponse.data.data || []);
        setPaymentHistory(paymentResponse.data?.data || []);
      })
      .catch((requestError) => {
        if (active) setPageError(requestError.response?.data?.message || 'Unable to load your dashboard data.');
      })
      .finally(() => {
        if (active) setDashboardLoading(false);
      });

    return () => { active = false; };
  }, [user]);

  useEffect(() => {
    const stateId = profileForm.state_id;
    if (!stateId) {
      setDistricts([]);
      return;
    }

    let active = true;
    getDistricts(stateId)
      .then(({ data }) => {
        if (active) setDistricts(data.data || []);
      })
      .catch((requestError) => {
        if (active) setProfileError(requestError.response?.data?.message || 'Unable to load districts.');
      });

    return () => { active = false; };
  }, [profileForm.state_id]);

  const profileFields = [
    profileForm.name,
    profileForm.email,
    profileForm.profession,
    profileForm.state_id,
    profileForm.district_id,
    profileForm.city,
    profileForm.language,
  ];

  const profileCompletion = Math.round(
    (profileFields.filter(Boolean).length / profileFields.length) * 100
  );


  const registeredEventIds = useMemo(
    () => new Set(registeredEvents.map((event) => String(event.id))),
    [registeredEvents]
  );
  const joinedCommunityIds = useMemo(
    () => new Set(joinedCommunities.map((community) => String(community.id))),
    [joinedCommunities]
  );
  const upcomingEvents = useMemo(() => {
    return events
      .filter((event) => {
        if (isPastEvent(event, referenceNow)) return false;
        if (!event.community?.id) return true;
        return (
          joinedCommunityIds.has(String(event.community.id)) ||
          registeredEventIds.has(String(event.id))
        );
      })
      .sort((a, b) => {
        const phaseA = getEventPhase(a, referenceNow) === 'upcoming' ? 0 : 1;
        const phaseB = getEventPhase(b, referenceNow) === 'upcoming' ? 0 : 1;
        if (phaseA !== phaseB) return phaseA - phaseB;
        const startA = parseEventTimestamp(a.starts_at) ?? Number.MAX_SAFE_INTEGER;
        const startB = parseEventTimestamp(b.starts_at) ?? Number.MAX_SAFE_INTEGER;
        return startA - startB;
      })
      .slice(0, 3);
  }, [events, joinedCommunityIds, referenceNow, registeredEventIds]);
  const profileDistricts = districts;
  const userName = user?.name || '';
  const displayName = userName;

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

const handleLeave = async (communityId) => {
  const confirmed = window.confirm(
    'Are you sure you want to leave this community?'
  );

  if (!confirmed) return;

  try {
    await leaveCommunity(communityId);

    const { data } = await getMyCommunity();

    const joinedList =
      data?.communities ||
      (data?.community ? [data.community] : []);

   setJoinedCommunities(joinedList.map((community) => ({
  ...community,
  members: Number(
    community.memberships_count ??
    community.members_count ??
    community.members?.length ??
    0
  ),
})));
    

    setPageError('');
  } catch (requestError) {
    setPageError(
      requestError.response?.data?.message ||
      'Unable to leave this community.'
    );
  }
};

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileError('');
    const profileData = {
      name: profileForm.name.trim(),
      profession: profileForm.profession,
      city: profileForm.city,
      preferred_language: profileForm.language,
      state_id: profileForm.state_id || null,
      district_id: profileForm.district_id || null,
    };
    const requestData = profilePhoto ? new FormData() : profileData;
    if (profilePhoto) {
      Object.entries(profileData).forEach(([key, value]) => requestData.append(key, value ?? ''));
      requestData.append('profile_photo', profilePhoto);
    }

    try {
      await updateUserProfile(requestData);
      const { data } = await getUser();
      setUser(data.user);
      setProfileForm(profileFormFromUser(data.user));
      setProfilePhoto(null);
      setProfilePhotoName('');
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (requestError) {
      setProfileError(requestError.response?.data?.message || 'Unable to save profile changes.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleMarkRead = async (id) => {
    try {
      await markNotificationRead(id);
      setNotifications((current) => current.map((notification) =>
        notification.id === id ? { ...notification, read: true } : notification
      ));
    } catch (requestError) {
      setPageError(requestError.response?.data?.message || 'Unable to update notification.');
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsRead();
      setNotifications((current) => current.map((notification) => ({ ...notification, read: true })));
    } catch (requestError) {
      setPageError(requestError.response?.data?.message || 'Unable to update notifications.');
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-warm-50 flex items-center justify-center px-4">
        <div className="max-w-md w-full rounded-3xl bg-white border border-navy-100 shadow-xl text-center p-10">
          <div className="w-20 h-20 rounded-2xl bg-navy-50 flex items-center justify-center mx-auto mb-6">
            <LogIn className="w-10 h-10 text-navy-600" />
          </div>

          <h2 className="text-2xl font-bold text-navy-900 mb-3">
            Please Login First
          </h2>

          <p className="text-navy-500 mb-7">
            You need to be logged in to access your dashboard.
          </p>

          <Link to="/login" className="btn-primary inline-flex items-center gap-2">
            <LogIn className="w-5 h-5" />
            Go to Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-warm-50">

      {pageError && <p role="alert" className="container-custom mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{pageError}</p>}

      {/* Cinematic Hero - Left Aligned */}
      <section
        className="relative min-h-[460px] flex items-center justify-start overflow-hidden bg-navy-950"
        style={{
          backgroundImage:
            "linear-gradient(90deg, rgba(5,17,43,0.97) 0%, rgba(5,17,43,0.85) 50%, rgba(5,17,43,0.35) 100%), url('/images/dashboard/dashboard-hero.jpg')",
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      >
        <div className="absolute inset-0 bg-gradient-to-t from-navy-950/50 to-transparent" />

        {/* Complete Hero Content on Left */}
        <div className="container-custom relative z-10 w-full px-4 sm:px-6 lg:px-8 py-16">
          <div className="max-w-2xl text-left">

            <div className="inline-flex items-center gap-2 rounded-full border border-saffron-400/40 bg-saffron-400/10 px-4 py-2 text-saffron-300 text-xs sm:text-sm font-semibold mb-6">
              <Sparkles className="w-4 h-4" />
              YOUR JODO SPACE
            </div>

            <p
              className="text-saffron-400 font-medium mb-2"
              style={{ fontFamily: 'var(--font-hindi)' }}
            >
              स्वागत है
            </p>

            <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold text-white leading-tight">
              Welcome back,
              <span className="block text-saffron-400 mt-1">
                {displayName}!
              </span>
            </h1>

            <p className="text-navy-200 text-base sm:text-lg mt-5 max-w-xl leading-relaxed">
              Your citizen dashboard. Connect with communities, raise your voice
              and make a difference together.
            </p>

            <div className="flex flex-wrap justify-start gap-3 mt-8">
              <a
                href="#my-communities"
                className="inline-flex items-center gap-2 rounded-xl bg-saffron-500 hover:bg-saffron-600 text-navy-950 font-bold px-6 py-3 transition-all"
              >
                Explore Dashboard
                <ArrowRight className="w-4 h-4" />
              </a>

              <button
                onClick={handleLogout}
                className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 hover:bg-white/20 text-white font-semibold px-6 py-3 transition-all"
              >
                <LogOut className="w-4 h-4" />
                Logout
              </button>
            </div>
          </div>
        </div>

        {/* Right Side Information Card */}
        <div className="absolute right-10 bottom-10 hidden lg:flex items-center gap-3 rounded-2xl border border-white/20 bg-white/10 backdrop-blur-md px-5 py-4 text-white">
          <div className="w-11 h-11 rounded-xl bg-saffron-500 flex items-center justify-center text-navy-950">
            <Activity className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-navy-200">Your community journey</p>
            <p className="font-bold">Starts with one voice</p>
          </div>
        </div>
      </section>

      <div className="container-custom px-4 sm:px-6 lg:px-8 py-10 space-y-12">

        {/* Profile Summary */}
        <section>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <p className="text-saffron-600 text-xs font-bold tracking-widest uppercase mb-1">
                Account Overview
              </p>
              <h2 className={sectionTitle}>
                <User className="w-6 h-6 text-saffron-500" />
                Profile Summary
              </h2>
            </div>
            <span className="text-sm text-navy-500">
              {profileCompletion}% profile completed
            </span>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Full Name', value: profileForm.name || 'Citizen', icon: User },
              { label: 'Email Address', value: profileForm.email || 'Not provided', icon: Mail },
              { label: 'Profession', value: profileForm.profession || 'Not provided', icon: Briefcase },
              {
                label: 'Location',
                value: [profileForm.city, profileForm.district, profileForm.state].filter(Boolean).join(', ') || 'Not provided',
                icon: MapPin,
              },
              { label: 'Language', value: profileForm.language || 'Not provided', icon: Globe },
              {
                label: 'Member Since',
                value: user.created_at
                  ? new Date(user.created_at).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
                  : 'Not available',
                icon: Calendar,
              },
            ].map((item) => (
              <div key={item.label} className={cardStyle}>
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-xl bg-saffron-50 flex items-center justify-center">
                    <item.icon className="w-5 h-5 text-saffron-600" />
                  </div>
                  <p className="text-xs font-bold uppercase tracking-wider text-navy-400">
                    {item.label}
                  </p>
                </div>
                <p className="font-semibold text-navy-900 break-words">
                  {item.value}
                </p>
              </div>
            ))}

            <div className={cardStyle}>
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl bg-growth-50 flex items-center justify-center">
                  <TrendingUp className="w-5 h-5 text-growth-600" />
                </div>
                <p className="text-xs font-bold uppercase tracking-wider text-navy-400">
                  Profile Completion
                </p>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex-1 h-3 rounded-full bg-navy-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-saffron-500 transition-all"
                    style={{ width: `${profileCompletion}%` }}
                  />
                </div>
                <span className="font-bold text-saffron-600">
                  {profileCompletion}%
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Communities */}
        <section id="my-communities">
          <div className="mb-6">
            <p className="text-saffron-600 text-xs font-bold tracking-widest uppercase mb-1">
              Be Part of Change
            </p>
            <h2 className={sectionTitle}>
              <Users className="w-6 h-6 text-growth-600" />
              Your Active Communities
            </h2>
            <p className="text-sm text-navy-500 mt-2">
              All communities you have successfully joined appear here.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {joinedCommunities.length === 0 ? (
              <div className="sm:col-span-2 lg:col-span-3 rounded-2xl border-2 border-dashed border-navy-200 bg-white p-10 text-center">
                <Users className="w-12 h-12 text-navy-300 mx-auto mb-4" />
                <h3 className="font-bold text-navy-900 text-lg">
                  No Community Joined Yet
                </h3>
                <p className="text-sm text-navy-500 mt-2">
                  Explore all available communities and join the ones you are interested in.
                </p>
                <Link to="/communities" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-navy-900 px-5 py-3 text-sm font-bold text-white hover:bg-navy-800">
                  Explore Communities <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            ) : (
              joinedCommunities.map((c) => (
                <div key={c.id} className="rounded-2xl overflow-hidden bg-navy-900 text-white shadow-lg group">
                  <div className="h-2 bg-saffron-500" />
                  <div className="p-6">
                    <div className="flex justify-between items-start gap-3">
                      <span className="text-4xl">{c.icon}</span>
                      <span className="rounded-full bg-growth-500/15 text-growth-300 text-xs px-3 py-1 font-semibold">
                        <CheckCircle className="w-3 h-3 inline mr-1" />
                        Joined
                      </span>
                    </div>

                    <h3 className="text-xl font-bold mt-5">{c.name}</h3>
                    <p className="text-sm text-navy-300 mt-2">
                      {c.members.toLocaleString()} members
                    </p>
                    

                    <Link
                      to={`/community/${c.id}`}
                      className="mt-6 w-full flex items-center justify-center gap-2 rounded-xl bg-saffron-500 hover:bg-saffron-400 text-navy-950 px-4 py-3 text-sm font-bold transition-colors"
                    >
                      <MessageSquare className="w-4 h-4" />
                      Open Community
                    </Link>
                    <button
                      onClick={() => handleLeave(c.id)}
                      className="mt-6 w-full rounded-xl border border-white/20 hover:bg-white/10 px-4 py-3 text-sm font-semibold transition-colors"
                    >
                      Leave Community
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>


        </section>

        {/* Submissions and Events */}
        <div className="grid lg:grid-cols-2 gap-8">

          <section>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div>
                <p className="text-saffron-600 text-xs font-bold tracking-widest uppercase mb-1">
                  Raise Your Voice
                </p>
                <h2 className={sectionTitle}>
                  <AlertTriangle className="w-6 h-6 text-saffron-500" />
                  People's Voice Submissions
                </h2>
              </div>
              <Link
                to="/peoples-voice"
                className="inline-flex items-center gap-1 text-sm font-bold text-saffron-700 hover:text-saffron-800"
              >
                View all <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="space-y-4">
              {dashboardLoading ? (
                <div className={cardStyle}>Loading submissions...</div>
              ) : myIssues.length === 0 ? (
                <div className={cardStyle}>
                  <p className="text-sm text-navy-600">You have not submitted any issues.</p>
                  <Link
                    to="/peoples-voice"
                    className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-saffron-700 hover:text-saffron-800"
                  >
                    Submit a civic issue <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              ) : myIssues.map((sub) => (
                <Link key={sub.id} to="/peoples-voice" className={`${cardStyle} block`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-navy-900">
                        {sub.title}
                      </h3>
                      <div className="flex flex-wrap items-center gap-3 mt-3 text-xs text-navy-400">
                        <StatusBadge status={sub.status} />
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" />
                          {new Date(sub.created_at).toLocaleDateString('en-IN')}
                        </span>
                        <span>{sub.suggestions_count || 0} suggestions</span>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 shrink-0 text-navy-300" />
                  </div>
                </Link>
              ))}
            </div>
          </section>

          <section>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div>
                <p className="text-saffron-600 text-xs font-bold tracking-widest uppercase mb-1">
                  Stay Connected
                </p>
                <h2 className={sectionTitle}>
                  <Calendar className="w-6 h-6 text-navy-600" />
                  Upcoming Events
                </h2>
              </div>
              <Link
                to="/events"
                className="inline-flex items-center gap-1 text-sm font-bold text-saffron-700 hover:text-saffron-800"
              >
                Explore Events <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="space-y-4">
              {dashboardLoading ? (
                <div className={cardStyle}>Loading upcoming events...</div>
              ) : upcomingEvents.length === 0 ? (
                <div className={cardStyle}>
                  <p className="text-sm text-navy-600">No upcoming published events match your communities right now.</p>
                  <Link
                    to="/events"
                    className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-saffron-700 hover:text-saffron-800"
                  >
                    Browse all events <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              ) : upcomingEvents.map((ev) => {
                const isRegistered = registeredEventIds.has(String(ev.id));
                const phase = getEventPhase(ev, referenceNow);
                return (
                  <Link key={ev.id} to="/events" className={`${cardStyle} block`}>
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-bold text-navy-900">{ev.title}</h3>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {phase === 'ongoing' && (
                          <span className="inline-flex items-center rounded-full bg-saffron-100 px-2.5 py-1 text-xs font-bold text-saffron-800">
                            Ongoing
                          </span>
                        )}
                        {isRegistered && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-growth-50 px-2.5 py-1 text-xs font-bold text-growth-700">
                            <CheckCircle className="w-3.5 h-3.5" />
                            Registered
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-2 mt-3 text-xs text-navy-500">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        {formatEventDateTime(ev.starts_at)}
                        {ev.ends_at ? ` – ${formatEventDateTime(ev.ends_at)}` : ''}
                      </span>
                      {ev.venue && (
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5" />
                          {ev.venue}
                        </span>
                      )}
                      <span className="flex items-center gap-1">
                        <Users className="w-3.5 h-3.5" />
                        {ev.registrations_count ?? 0} registrations
                      </span>
                    </div>
                    {ev.community?.name && (
                      <p className="mt-2 text-sm text-navy-500">{ev.community.name}</p>
                    )}
                  </Link>
                );
              })}
            </div>

            <h3 className="font-bold text-navy-900 mt-8 mb-4">
              Registered Events
            </h3>

            <div className="space-y-3">
              {dashboardLoading ? (
                <div className="rounded-2xl bg-white border border-navy-100 p-5 text-sm text-navy-500">
                  Loading registered events...
                </div>
              ) : registeredEvents.length === 0 ? (
                <div className="rounded-2xl bg-white border border-navy-100 p-5 text-sm text-navy-500">
                  You have not registered for an event yet.
                </div>
              ) : (
                registeredEvents.map((event) => (
                  <Link
                    key={event.id}
                    to="/events"
                    className="block rounded-2xl border border-growth-200 bg-growth-50/50 p-5 transition-colors hover:bg-growth-50"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-bold text-navy-900">{event.title}</p>
                      <ChevronRight className="w-4 h-4 shrink-0 text-navy-400" />
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs text-navy-500">
                      <span>
                        {new Date(event.starts_at).toLocaleString('en-IN', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </span>
                      {event.venue && <span>{event.venue}</span>}
                      {event.community?.name && <span>{event.community.name}</span>}
                    </div>
                  </Link>
                ))
              )}
            </div>
          </section>
        </div>

        {/* Community Payment History */}
        <section>
          <div className="mb-5">
            <p className="text-saffron-600 text-xs font-bold tracking-widest uppercase mb-1">
              Community Payments
            </p>
            <h2 className={sectionTitle}>
              <CreditCard className="w-6 h-6 text-navy-600" />
              Payment History
            </h2>
          </div>

          <div className="rounded-2xl border border-navy-100 bg-white shadow-sm overflow-hidden divide-y divide-navy-100">
            {paymentHistory.length === 0 ? (
              <p className="p-5 text-sm text-navy-500">You have no community payment submissions.</p>
            ) : paymentHistory.map((payment) => (
              <div key={payment.id} className="flex flex-wrap items-center justify-between gap-4 p-5">
                <div>
                  <p className="text-sm font-bold text-navy-800">{payment.community?.name || 'Community payment'}</p>
                  <p className="mt-1 text-xs text-navy-400">
                    Submitted {payment.created_at ? new Date(payment.created_at).toLocaleString('en-IN') : ''}
                  </p>
                  {payment.rejection_reason && (
                    <p className="mt-2 text-xs font-semibold text-red-600">Reason: {payment.rejection_reason}</p>
                  )}
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-navy-800">₹{Number(payment.amount).toLocaleString('en-IN')}</p>
                  <p className={`mt-1 text-xs font-bold capitalize ${payment.status === 'approved' ? 'text-emerald-600' : payment.status === 'rejected' ? 'text-red-600' : 'text-amber-600'}`}>
                    {payment.status}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Notifications */}
        <section>
          <div className="flex flex-wrap items-center gap-3 mb-5">
            <div>
              <p className="text-saffron-600 text-xs font-bold tracking-widest uppercase mb-1">
                Important Updates
              </p>
              <h2 className={sectionTitle}>
                <Bell className="w-6 h-6 text-saffron-500" />
                Notifications
                <span className="rounded-full bg-saffron-100 text-saffron-700 text-xs px-3 py-1">
                  {notifications.filter((n) => !n.read).length} new
                </span>
              </h2>
            </div>

            <button
              type="button"
              onClick={handleMarkAllRead}
              className="ml-auto text-sm font-bold text-saffron-700 hover:text-saffron-800"
            >
              Mark all read
            </button>
          </div>

          <div className="rounded-2xl border border-navy-100 bg-white shadow-sm overflow-hidden divide-y divide-navy-100">
            {notifications.length === 0 ? (
              <p className="p-5 text-sm text-navy-500">You have no notifications.</p>
            ) : notifications.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => handleMarkRead(n.id)}
                aria-label={`${n.read ? 'Read' : 'Unread'} notification: ${n.text}`}
                className={`flex w-full items-center gap-4 p-5 text-left transition-colors hover:bg-navy-50 ${
                  n.read ? 'bg-white' : 'bg-saffron-50/50'
                }`}
              >
                <div className="w-11 h-11 rounded-xl bg-navy-50 flex items-center justify-center shrink-0">
                  <n.icon className={`w-5 h-5 ${n.color}`} />
                </div>

                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-navy-800">{n.text}</p>
                  <p className="text-xs text-navy-400 mt-1">{new Date(n.time).toLocaleString('en-IN')}</p>
                </div>

                {!n.read && (
                  <span className="w-2.5 h-2.5 rounded-full bg-saffron-500 shrink-0" />
                )}
              </button>
            ))}
          </div>
        </section>

        {/* Edit Profile */}
        <section>
          <div className="mb-5">
            <p className="text-saffron-600 text-xs font-bold tracking-widest uppercase mb-1">
              Personal Details
            </p>
            <h2 className={sectionTitle}>
              <Edit3 className="w-6 h-6 text-navy-600" />
              Edit Profile
            </h2>
          </div>

          <div className="rounded-3xl border border-navy-100 bg-white p-5 sm:p-8 shadow-sm max-w-3xl">
            <form onSubmit={handleSaveProfile} className="space-y-5">

              <div className="grid sm:grid-cols-2 gap-5">
                <label className="block text-sm font-semibold text-navy-700">
                  Full Name
                  <div className="relative mt-2">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-navy-400" />
                    <input
                      type="text"
                      value={profileForm.name}
                      onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                      className="input-field !pl-10"
                    />
                  </div>
                </label>

                <label className="block text-sm font-semibold text-navy-700">
                  Email Address
                  <div className="relative mt-2">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-navy-400" />
                    <input
                      type="email"
                      value={profileForm.email}
                      readOnly
                      className="input-field !pl-10"
                    />
                  </div>
                </label>

                <label className="block text-sm font-semibold text-navy-700">
                  Profession
                  <div className="relative mt-2">
                    <Briefcase className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-navy-400" />
                    <input
                      type="text"
                      value={profileForm.profession}
                      onChange={(e) => setProfileForm({ ...profileForm, profession: e.target.value })}
                      className="input-field !pl-10"
                    />
                  </div>
                </label>

                <label className="block text-sm font-semibold text-navy-700">
                  City / Village
                  <div className="relative mt-2">
                    <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-navy-400" />
                    <input
                      value={profileForm.city}
                      onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })}
                      className="input-field !pl-10"
                    />
                  </div>
                </label>
              </div>

              <div className="grid sm:grid-cols-2 gap-5">
                <label className="block text-sm font-semibold text-navy-700">
                  State / UT
                  <select
                    value={profileForm.state_id}
                    onChange={(e) => setProfileForm({
                      ...profileForm,
                      state_id: e.target.value,
                      state: states.find((state) => String(state.id) === e.target.value)?.name || '',
                      district_id: '',
                      district: '',
                    })}
                    className="input-field mt-2"
                  >
                    <option value="">Select state</option>
                    {states.map((state) => (
                      <option key={state.id} value={state.id}>
                        {state.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-sm font-semibold text-navy-700">
                  District
                  <select
                    value={profileForm.district_id}
                    onChange={(e) => setProfileForm({
                      ...profileForm,
                      district_id: e.target.value,
                      district: districts.find((district) => String(district.id) === e.target.value)?.name || '',
                    })}
                    disabled={!profileForm.state_id}
                    className="input-field mt-2"
                  >
                    <option value="">Select district</option>
                    {profileDistricts.map((district) => (
                      <option key={district.id} value={district.id}>
                        {district.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block text-sm font-semibold text-navy-700">
                Preferred Language
                <select
                  value={profileForm.language}
                  onChange={(e) => setProfileForm({
                    ...profileForm,
                    language: e.target.value,
                  })}
                  className="input-field mt-2"
                >
                  <option value="">Select language</option>
                  {languages.map((language) => (
                    <option key={language} value={language}>
                      {language}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-sm font-semibold text-navy-700">
                Profile Picture
                <div className="relative mt-2">
                  <Camera className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-navy-400" />
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0] || null;
                      setProfilePhoto(file);
                      setProfilePhotoName(file?.name || '');
                    }}
                    className="input-field !pl-10 text-sm"
                  />
                </div>

                {profilePhotoName && (
                  <span className="block mt-2 text-xs text-navy-400">
                    {profilePhotoName} — ready to upload.
                  </span>
                )}
              </label>

              <div className="flex flex-wrap items-center gap-4 pt-3">
                <button type="submit" disabled={savingProfile} className="btn-primary disabled:opacity-60">
                  <Save className="w-4 h-4" />
                  Save Changes
                </button>

                {saved && (
                  <span className="inline-flex items-center gap-2 text-sm font-semibold text-growth-600">
                    <CheckCircle className="w-4 h-4" />
                    Profile saved successfully!
                  </span>
                )}
              </div>
            </form>

            {profileError && <p role="alert" className="mt-4 text-sm text-red-600">{profileError}</p>}
          </div>
        </section>

      </div>
    </div>
  );
}
