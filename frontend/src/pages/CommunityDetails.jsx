
  import { useState, useEffect } from 'react';
  import { useParams, Link } from 'react-router-dom';
  import {
    User,
    Users,
    Calendar,
    ArrowLeft,
    ArrowRight,
    MessageCircle,
    Megaphone,
  } from 'lucide-react';

  import { EmptyState } from '../components/common/index';
  import {
    getCommunity,
    getCommunities,
    getEvents,
    getMyCommunity,
    getMyEventRegistrations,
    resolveMediaUrl,
  } from '../services/userFeatures';
  import { useAuth } from '../context/AuthContext';
  import { useLanguage } from '../context/LanguageContext';
  import CommunityChat from './CommunityChat';
  import CommunityAnnouncementList from '../components/common/CommunityAnnouncementList';
  import EventRegistrationFormModal from '../components/events/EventRegistrationFormModal';

  const COMMUNITY_IMAGES = {
    'Agriculture & Rural': '/images/community/agriculture.jpg',
    'Labour & Workers': '/images/community/agriculture.jpg',
    'Youth & Students': '/images/community/youth.jpg',
    'Women & Gender': '/images/community/women.jpg',
    'Education & Academia': '/images/community/education.jpg',
    'Health & Wellness': '/images/community/health.jpg',
    'Legal & Governance': '/images/community/citizen.jpg',
    'Finance & Business': '/images/community/business.jpg',
    'Technology & Engineering': '/images/community/technology.jpg',
    'Media & Arts': '/images/community/technology.jpg',
    'Sports & Fitness': '/images/community/youth.jpg',
    'Environment & Climate': '/images/home/environment.jpg',
    'Social & Civic': '/images/community/social.png',
    'Service & Defence': '/images/community/citizen.jpg',
    'Marginalised & Identity': '/images/community/citizen.jpg',
  };

  const DEFAULT_COMMUNITY_IMAGE = '/images/community/citizen.jpg';

  const getFallbackCommunityImage = (community) =>
    COMMUNITY_IMAGES[community?.category] || DEFAULT_COMMUNITY_IMAGE;

  const getCommunityImage = (community) => {
    const raw = community?.image_url || community?.image;

    if (typeof raw === 'string') {
      const trimmed = raw.trim();
      if (trimmed && trimmed !== 'default') {
        if (/^\/images\//i.test(trimmed)) {
          return trimmed;
        }
        const normalized = /^(?:https?:\/\/|\/|data:|blob:)/i.test(trimmed)
          ? trimmed
          : `/storage/${trimmed.replace(/^\/+/, '')}`;
        const resolved = resolveMediaUrl(normalized);
        if (resolved) {
          return resolved;
        }
      }
    }

    return getFallbackCommunityImage(community);
  };

  const getActiveCoordinator = (community) => {
    const list = Array.isArray(community?.coordinators) ? community.coordinators : [];
    const activeRecord =
      list.find((item) => item?.is_active !== false) ||
      list[0] ||
      community?.coordinator ||
      null;

    if (!activeRecord) return null;

    const person = activeRecord.user || activeRecord;
    const name = typeof person?.name === 'string' ? person.name.trim() : '';
    const rawPhoto =
      person?.profile?.profile_photo_url ||
      person?.profile?.profile_photo ||
      person?.profile_photo_url ||
      person?.profile_photo ||
      person?.avatar ||
      '';

    let photo = '';
    if (typeof rawPhoto === 'string' && rawPhoto.trim()) {
      const trimmed = rawPhoto.trim();
      const normalized = /^(?:https?:\/\/|\/|data:|blob:)/i.test(trimmed)
        ? trimmed
        : `/storage/${trimmed.replace(/^\/+/, '')}`;
      photo = resolveMediaUrl(normalized);
    }

    return name || photo ? { name, photo } : null;
  };

  const getInitials = (name) => {
    if (!name) return '';
    return name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('');
  };

  export default function CommunityDetails() {
    const { id } = useParams();
    const { user } = useAuth();
    const { t, intlLocale } = useLanguage();

    const [community, setCommunity] = useState(null);
    const [related, setRelated] = useState([]);
    const [activities, setActivities] = useState([]);
    const [registeredEventIds, setRegisteredEventIds] = useState(new Set());
    const [registrationOpen, setRegistrationOpen] = useState(false);
    const [registrationEvent, setRegistrationEvent] = useState(null);
    const [eventMessage, setEventMessage] = useState('');

    const [loading, setLoading] = useState(true);
    const [membershipLoading, setMembershipLoading] = useState(true);
    const [isJoined, setIsJoined] = useState(false);

    const [error, setError] = useState('');
    const [tab, setTab] = useState('about');
    const [coordinatorImgFailed, setCoordinatorImgFailed] = useState(false);

    // Load community details, related communities and events
   

// 1. Load community details and related communities
useEffect(() => {
  let active = true;
  setCoordinatorImgFailed(false);

  const loadCommunity = async () => {
    setLoading(true);
    setError('');

    try {
      const [communityResult, communitiesResult] =
        await Promise.allSettled([
          getCommunity(id),
          getCommunities(),
        ]);

      if (!active) return;

      if (communityResult.status === 'fulfilled') {
        const response = communityResult.value;

        const communityData =
          response.data?.community ||
          response.data?.data ||
          response.data;

        setCommunity(communityData || null);
      } else {
        console.error(
          'Community loading error:',
          communityResult.reason
        );

        setCommunity(null);
        setError(
          communityResult.reason?.response?.data?.message ||
          'Unable to load community details.'
        );
      }

      if (communitiesResult.status === 'fulfilled') {
        const response = communitiesResult.value;

        const allCommunities =
          response.data?.data ||
          response.data?.communities ||
          [];

        setRelated(
          allCommunities.filter(
            (item) => String(item.id) !== String(id)
          )
        );
      } else {
        setRelated([]);
      }
    } catch (err) {
      if (active) {
        console.error('Community page error:', err);
        setError('Unable to load community details.');
        setCommunity(null);
      }
    } finally {
      if (active) setLoading(false);
    }
  };

  loadCommunity();

  return () => {
    active = false;
  };
}, [id]);

// 2. Check whether the logged-in user is a member of this community
useEffect(() => {
  let active = true;

  const checkMembership = async () => {
    setMembershipLoading(true);

    try {
      const response = await getMyCommunity();

      if (!active) return;

      const data = response.data;

      const memberships =
        data?.communities ||
        data?.memberships ||
        (data?.community ? [data.community] : []);

      const joined = memberships.some((item) => {
        const communityId =
          item?.id ??
          item?.community_id ??
          item?.community?.id;

        const status = item?.membership_status || item?.status || 'active';

        return String(communityId) === String(id) && status === 'active';
      });

      setIsJoined(joined);
    } catch (err) {
      console.error('Membership loading error:', err);
      if (active) setIsJoined(false);
    } finally {
      if (active) setMembershipLoading(false);
    }
  };

  checkMembership();

  return () => {
    active = false;
  };
}, [id]);

// 3. Load events only after membership is confirmed
useEffect(() => {
  let active = true;

  const loadEvents = async () => {
    if (!isJoined) {
      setActivities([]);
      return;
    }

    try {
      const [eventsResponse, registrationsResponse] =
        await Promise.all([
          getEvents({
            community_id: id,
            per_page: 100,
          }),
          getMyEventRegistrations(),
        ]);

      if (!active) return;

      setActivities(
        eventsResponse.data?.data ||
        eventsResponse.data?.events ||
        []
      );
      setRegisteredEventIds(new Set(
        (registrationsResponse.data?.data || [])
          .filter((registration) => registration.event)
          .map((registration) => String(registration.event.id))
      ));
    } catch (err) {
      console.error('Community events loading error:', err);

      if (active) {
        setActivities([]);
      }
    }
  };

  loadEvents();

  return () => {
    active = false;
  };
}, [id, isJoined]);




    const handleEventRegistration = (event) => {
      if (!user) {
        setEventMessage(t('Please log in to register for this event.'));
        return;
      }

      if (registeredEventIds.has(String(event.id))) {
        setEventMessage(t('You are already registered for this event.'));
        return;
      }

      setRegistrationEvent(event);
      setRegistrationOpen(true);
    };

    const handleEventRegistrationSuccess = (event) => {
      setRegisteredEventIds((current) => {
        const next = new Set(current);
        next.add(String(event.id));
        return next;
      });
      setEventMessage(t('Event registration successful.'));
    };

    const formatDate = (date) =>
      new Date(date).toLocaleDateString(intlLocale, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });

    if (loading || membershipLoading) {
      return (
        <div className="min-h-screen flex items-center justify-center text-navy-600">
          {t('Loading community...')}
        </div>
      );
    }

    if (!community) {
      return (
        <div className="min-h-screen bg-warm-50 flex items-center justify-center px-4">
          <div className="max-w-lg text-center">
            <EmptyState
              icon="🔒"
              title={t('Community Not Available')}
              message={error || t('Unable to load this community.')}
            />
            <Link
              to="/communities"
              className="mt-5 inline-flex rounded-xl bg-navy-900 px-5 py-3 text-sm font-bold text-white"
            >
              {t('Back to All Communities')}
            </Link>
          </div>
        </div>
      );
    }

    if (!isJoined) {
      return (
        <div className="min-h-screen bg-warm-50 flex items-center justify-center px-4">
          <div className="max-w-lg text-center">
            <EmptyState
              icon="🔒"
              title={t('Community Access Required')}
              message={t('Join this community to view its dashboard.')}
            />
            <Link
              to="/communities"
              className="mt-5 inline-flex rounded-xl bg-orange-500 hover:bg-orange-600 px-5 py-3 text-sm font-bold text-white"
            >
              {t('Back to All Communities')}
            </Link>
          </div>
        </div>
      );
    }

    const tabs = [
      { id: 'about', label: 'About', icon: Users },
      { id: 'discussions', label: 'Discussions', icon: MessageCircle },
      { id: 'announcements', label: 'Announcements', icon: Megaphone },
      { id: 'activities', label: 'Activities', icon: Calendar },
    ];

    const memberCount = Number(
  community.memberships_count ??
  community.members_count ??
  community.members?.length ??
  0
);
    const coordinator = getActiveCoordinator(community);
    const coordinatorInitials = getInitials(coordinator?.name);

    return (
      <div className="min-h-screen bg-[#f7f8fc]">

        <section className="relative min-h-[400px] sm:min-h-[460px] overflow-hidden">
          <img
            src={getCommunityImage(community)}
            alt={community.name}
            className="absolute inset-0 w-full h-full object-cover"
            onError={(event) => {
              if (event.currentTarget.dataset.fallbackApplied) return;
              event.currentTarget.dataset.fallbackApplied = '1';
              event.currentTarget.src = getFallbackCommunityImage(community);
            }}
          />

          <div className="absolute inset-0 bg-gradient-to-r from-[#071629]/95 via-[#0b2038]/75 to-[#0b2038]/30" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#071629]/75 via-transparent to-[#071629]/20" />

          <div className="container-custom relative z-10 px-4 sm:px-6 lg:px-8 pt-8 pb-16 sm:pt-12 sm:pb-20">
            <Link
              to="/communities"
              className="inline-flex items-center gap-2 text-white/75 hover:text-white text-sm font-medium transition-colors mb-10"
            >
              <ArrowLeft className="w-4 h-4" />
              {t('Back to Communities')}
            </Link>

            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
              <div className="max-w-3xl">
                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl overflow-hidden border border-white/20 mb-6 shadow-xl">
                  <img
                    key={`square-${community.id}`}
                    src={getCommunityImage(community)}
                    alt={community.name}
                    className="w-full h-full object-cover"
                    onError={(event) => {
                      if (event.currentTarget.dataset.fallbackApplied) return;
                      event.currentTarget.dataset.fallbackApplied = '1';
                      event.currentTarget.src = getFallbackCommunityImage(community);
                    }}
                  />
                </div>

                <span className="inline-flex items-center rounded-full bg-orange-500/20 border border-orange-400/30 text-orange-200 px-4 py-1.5 text-xs sm:text-sm font-semibold mb-4">
                  {t(community.category)}
                </span>

                <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold text-white tracking-tight">
                  {community.name}
                </h1>

                <div className="flex items-center gap-2 text-white/80 mt-5">
                  <Users className="w-5 h-5 text-orange-400" />
                  <span className="font-medium">
                    {t('{count} members', { count: Number(memberCount).toLocaleString(intlLocale) })}
                  </span>
                </div>
              </div>

              <span className="shrink-0 rounded-2xl bg-green-600 px-7 py-3.5 text-sm font-bold text-white shadow-xl">
                {t('✓ Joined Community')}
              </span>
            </div>
          </div>
        </section>

        <div className="container-custom px-4 sm:px-6 lg:px-8 py-10 sm:py-12 space-y-10">

          {error && (
            <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
              {error}
            </p>
          )}

          <div className="bg-white rounded-2xl p-2 border border-slate-200 shadow-sm">
            <div
              className="flex gap-2 overflow-x-auto"
              role="tablist"
              aria-label={t('Community sections')}
            >
              {tabs.map(({ id: tabId, label, icon: Icon }) => (
                <button
                  key={tabId}
                  type="button"
                  role="tab"
                  aria-selected={tab === tabId}
                  onClick={() => setTab(tabId)}
                  className={`flex items-center justify-center gap-2 shrink-0 rounded-xl px-4 sm:px-5 py-3 text-sm font-semibold transition-all ${
                    tab === tabId
                      ? 'bg-[#10243d] text-white shadow-md'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {t(label)}
                </button>
              ))}
            </div>
          </div>

          {tab === 'about' && (
            <section>
              <div className="mb-6">
                <span className="text-orange-600 text-xs font-bold uppercase tracking-widest">
                  {t('Community Overview')}
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#10243d] mt-2">
                  {t('About Community')}
                </h2>
              </div>

              <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-sm">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-2xl overflow-hidden shrink-0">
                    <img
                      key={`about-${community.id}`}
                      src={getCommunityImage(community)}
                      alt={community.name}
                      className="w-full h-full object-cover"
                      onError={(event) => {
                        if (event.currentTarget.dataset.fallbackApplied) return;
                        event.currentTarget.dataset.fallbackApplied = '1';
                        event.currentTarget.src = getFallbackCommunityImage(community);
                      }}
                    />
                  </div>

                  <div className="flex-1">
                    <h3 className="text-lg font-bold text-[#10243d]">
                      {community.name}
                    </h3>

                    <p className="text-slate-600 leading-relaxed mt-3">
                      {community.description}
                    </p>

                    <div className="flex flex-wrap items-center gap-3 mt-6">
                      {community.category && String(community.category).trim() && (
                        <span className="bg-orange-50 text-orange-700 rounded-full px-4 py-2 text-sm font-semibold">
                          {t(community.category)}
                        </span>
                      )}

                      <span
                        title={coordinator?.name || t('Community Coordinator')}
                        aria-label={coordinator?.name || t('Community Coordinator')}
                        className="w-9 h-9 rounded-full overflow-hidden border border-slate-200 bg-slate-100 text-[#10243d] flex items-center justify-center shrink-0 text-xs font-bold"
                      >
                        {coordinator?.photo && !coordinatorImgFailed ? (
                          <img
                            src={coordinator.photo}
                            alt={coordinator.name || t('Community Coordinator')}
                            className="w-full h-full object-cover"
                            onError={() => setCoordinatorImgFailed(true)}
                          />
                        ) : coordinatorInitials ? (
                          coordinatorInitials
                        ) : (
                          <User className="w-4 h-4 text-slate-500" />
                        )}
                      </span>

                      <span className="bg-slate-50 text-slate-600 rounded-full px-4 py-2 text-sm flex items-center gap-2">
                        <Users className="w-4 h-4" />
                        {t('{count} members', { count: Number(memberCount).toLocaleString(intlLocale) })}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          )}

          {tab === 'discussions' && (
            <section>
              <div className="mb-6">
                <span className="text-orange-600 text-xs font-bold uppercase tracking-widest">
                  {t('Community Conversations')}
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#10243d] mt-2">
                  {t('Community Discussions')}
                </h2>
                <p className="text-slate-500 mt-2">
                  {t('Connect, share ideas and discuss topics with your community.')}
                </p>
              </div>

              <CommunityChat embedded />
            </section>
          )}
          {tab === 'announcements' && (
  <CommunityAnnouncementList communityId={id} />
)}

          {tab === 'activities' && (
            <section>
              <div className="mb-6">
                <span className="text-orange-600 text-xs font-bold uppercase tracking-widest">
                  {t('Events & Programs')}
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#10243d] mt-2">
                  {t('Community Activities')}
                </h2>
                <p className="text-slate-500 mt-2">
                  {t('Take part in events, workshops and community initiatives.')}
                </p>
              </div>

              {eventMessage && (
                <p role="status" className="mb-5 rounded-xl bg-blue-50 p-4 text-sm font-semibold text-blue-700">
                  {eventMessage}
                </p>
              )}

              {activities.length === 0 ? (
                <EmptyState
                  icon="📅"
                  title={t('No published events')}
                  message={t('There are no published events for this community yet.')}
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                  {activities.map((event) => (
                    <article
                      key={event.id}
                      className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all duration-300"
                    >
                      {event.image && (
                        <img
                          src={event.image}
                          alt={event.title}
                          className="mb-5 h-44 w-full rounded-2xl object-cover"
                        />
                      )}

                      <div className="w-14 h-14 rounded-2xl bg-orange-50 flex items-center justify-center">
                        <Calendar className="w-6 h-6 text-orange-600" />
                      </div>

                      <h3 className="text-lg font-bold text-[#10243d] mt-5">
                        {event.title}
                      </h3>

                      <div className="flex items-center gap-2 text-sm text-slate-400 mt-3">
                        <Calendar className="w-4 h-4 text-orange-500" />
                        {formatDate(event.starts_at)}
                        {event.starts_at && (
                          <span>
                            {' • '}
                            {new Date(event.starts_at).toLocaleTimeString(intlLocale, {
                              hour: 'numeric',
                              minute: '2-digit',
                            })}
                          </span>
                        )}
                      </div>

                      {event.venue && (
                        <div className="mt-2 text-sm text-slate-500">
                          {t('Venue: {venue}', { venue: event.venue })}
                        </div>
                      )}

                      <p className="text-slate-600 mt-4 leading-relaxed">
                        {event.description || t('No event description provided.')}
                      </p>

                      <div className="mt-5 pt-4 border-t border-slate-100">
                        {registeredEventIds.has(String(event.id)) ? (
                          <span className="inline-flex rounded-xl bg-green-50 px-4 py-2 text-sm font-bold text-green-700">
                            {t('✓ Registered')}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleEventRegistration(event)}
                            className="rounded-xl bg-[#10243d] px-5 py-2.5 text-sm font-bold text-white hover:bg-orange-600 disabled:opacity-60"
                          >
                            {t('Register')}
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {related.length > 0 && (
            <section className="pt-4">
              <div className="mb-7">
                <span className="text-orange-600 text-xs font-bold uppercase tracking-widest">
                  {t('Discover More')}
                </span>

                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#10243d] mt-2">
                  {t('Related Communities')}
                </h2>

                <p className="text-slate-500 mt-2">
                  {t('Explore more communities connected to your interests.')}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {related.map((item) => (
                  <Link
                    key={item.id}
                    to={`/community/${item.id}`}
                    className="group overflow-hidden rounded-3xl bg-white border border-slate-200 shadow-sm hover:shadow-xl hover:-translate-y-1.5 transition-all duration-300"
                  >
                    <div className="relative h-48 overflow-hidden">
                      <img
                        src={getCommunityImage(item)}
                        alt={item.name}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                        loading="lazy"
                        onError={(event) => {
                          if (event.currentTarget.dataset.fallbackApplied) return;
                          event.currentTarget.dataset.fallbackApplied = '1';
                          event.currentTarget.src = getFallbackCommunityImage(item);
                        }}
                      />

                      <div className="absolute inset-0 bg-gradient-to-t from-[#071629]/80 via-transparent to-black/10" />

                      <span className="absolute top-3 left-3 bg-white/90 text-[#10243d] text-xs font-semibold px-3 py-1.5 rounded-full">
                        {t(item.category)}
                      </span>

                      <span className="absolute bottom-3 right-3 w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-md border border-white/20 flex items-center justify-center text-2xl">
                        {item.icon}
                      </span>
                    </div>

                    <div className="p-5">
                      <h3 className="text-lg font-extrabold text-[#10243d] group-hover:text-orange-600 transition-colors">
                        {item.name}
                      </h3>

                      <div className="flex items-center justify-between mt-4 pt-4 border-t border-slate-100">
                        <span className="flex items-center gap-1.5 text-sm text-slate-500">
                          <Users className="w-4 h-4" />
                          {Number(item.memberships_count ?? item.members ?? 0).toLocaleString(intlLocale)}
                        </span>

                        <span className="flex items-center gap-1 text-sm font-bold text-orange-600 group-hover:gap-2 transition-all">
                          {t('Explore')}
                          <ArrowRight className="w-4 h-4" />
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          <section className="relative overflow-hidden rounded-3xl bg-[#10243d] p-8 sm:p-10 text-white">
            <div className="absolute -right-20 -top-20 w-64 h-64 bg-orange-500/10 rounded-full blur-3xl" />
            <div className="absolute -left-20 -bottom-20 w-64 h-64 bg-green-500/10 rounded-full blur-3xl" />

            <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6">
              <div>
                <span className="text-orange-400 text-sm font-bold uppercase tracking-wider">
                  {t('Be Part of the Community')}
                </span>

                <h2 className="text-2xl sm:text-3xl font-extrabold mt-2">
                  {t('Your Voice Matters')}
                </h2>

                <p className="text-slate-300 mt-3 max-w-xl">
                  {t('Connect with people, share ideas and make a meaningful difference together.')}
                </p>
              </div>

              <span className="shrink-0 rounded-xl bg-green-600 px-7 py-3 font-bold text-white">
                {t('✓ Joined Community')}
              </span>
            </div>
          </section>
        </div>
        <EventRegistrationFormModal
          isOpen={registrationOpen}
          onClose={() => setRegistrationOpen(false)}
          event={registrationEvent}
          user={user}
          onSuccess={handleEventRegistrationSuccess}
        />
      </div>
    );
  }
