
import { useState, useMemo, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  CalendarDays,
  Clock,
  Users,
  Star,
  Eye,
  ArrowRight,
  CalendarCheck,
  Sparkles,
  Ticket,
  ChevronDown,
} from 'lucide-react';

import {
  Modal,
  EmptyState,
  SearchBar,
  ClearFilters,
} from '../components/common/index';

import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import {
  getEvents,
  getMyEventRegistrations,
  getMyEventProposals,
  resolveMediaUrl,
} from '../services/userFeatures';
import {
  formatEventDate,
  formatEventDateTime,
  formatEventTime,
  getEventPhase,
  isPastEvent,
  isUpcomingEvent,
  parseEventTimestamp,
} from '../utils/eventDates';
import eventCover from '../assets/event-cover.svg';
import EventProposalFormModal from '../components/events/EventProposalFormModal';
import EventRegistrationFormModal from '../components/events/EventRegistrationFormModal';

function formatDate(dateStr) {
  return formatEventDate(dateStr);
}

function formatTime(dateStr) {
  return formatEventTime(dateStr);
}

export default function Events() {
  const { t, intlLocale } = useLanguage();
  const [search, setSearch] = useState('');
  const [selectedCommunity, setSelectedCommunity] = useState('All');
  const [activePeriod, setActivePeriod] = useState('Upcoming');
  const [events, setEvents] = useState([]);
  const [registeredSet, setRegisteredSet] = useState(new Set());
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [registrationOpen, setRegistrationOpen] = useState(false);
  const [registrationEvent, setRegistrationEvent] = useState(null);
  const [proposalOpen, setProposalOpen] = useState(false);
  const [proposalToEdit, setProposalToEdit] = useState(null);
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const refreshEvents = async () => {
    const { data } = await getEvents({ per_page: 100 });
    setEvents(data.data || []);
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      getEvents({ per_page: 100 }),
      user ? getMyEventRegistrations() : Promise.resolve({ data: { data: [] } }),
    ])
      .then(([eventResponse, registrationResponse]) => {
        if (!active) return;
        setEvents(eventResponse.data.data || []);
        setRegisteredSet(new Set((registrationResponse.data.data || [])
          .filter((registration) => registration.event)
          .map((registration) => String(registration.event.id))));
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || t('Unable to load events.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [user]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('propose') === '1') {
      if (user) {
        setProposalToEdit(null);
        setProposalOpen(true);
      }
      return;
    }

    const editId = params.get('editProposal');
    if (!editId || !user) return undefined;

    let active = true;
    getMyEventProposals()
      .then((response) => {
        if (!active) return;
        const proposal = (response.data?.data || []).find(
          (item) => String(item.id) === String(editId)
        );
        if (proposal && proposal.approval_status === 'changes_requested') {
          setProposalToEdit(proposal);
          setProposalOpen(true);
        }
      })
      .catch(() => {
        if (active) setNotice(t('Unable to load your event proposal.'));
      });

    return () => { active = false; };
  }, [location.search, user, t]);

  const openRegistration = (event) => {
    if (!user) {
      navigate('/login', { state: { from: location } });
      return;
    }

    if (registeredSet.has(String(event.id))) {
      setNotice(t('You are already registered for this event.'));
      return;
    }

    setShowDetailModal(false);
    setRegistrationEvent(event);
    setRegistrationOpen(true);
  };

  const handleRegistrationSuccess = async (event) => {
    setRegisteredSet((current) => new Set([...current, String(event.id)]));
    setNotice(t('Event registration successful.'));
    try {
      await refreshEvents();
    } catch (requestError) {
      setError(requestError.response?.data?.message || t('Your registration was saved, but the event list could not be refreshed.'));
    }
  };

  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setNowMs(Date.now());
    }, 60000);
    return () => window.clearInterval(intervalId);
  }, []);

  const matchesSearchAndCommunity = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return (event) => {
      const matchesCommunity =
        selectedCommunity === 'All' || String(event.community?.id) === selectedCommunity;
      const matchesSearch = !needle ||
        `${event.title || ''} ${event.community?.name || ''} ${event.description || ''} ${event.venue || ''}`
          .toLowerCase()
          .includes(needle);
      return matchesCommunity && matchesSearch;
    };
  }, [search, selectedCommunity]);

  const filtered = useMemo(() => {
    return events
      .filter((event) => {
        if (!matchesSearchAndCommunity(event)) return false;
        const past = isPastEvent(event, nowMs);
        return activePeriod === 'Upcoming' ? !past : past;
      })
      .sort((a, b) => {
        if (activePeriod === 'Past') {
          const endA = parseEventTimestamp(a.ends_at) ?? parseEventTimestamp(a.starts_at) ?? 0;
          const endB = parseEventTimestamp(b.ends_at) ?? parseEventTimestamp(b.starts_at) ?? 0;
          return endB - endA;
        }
        const phaseA = getEventPhase(a, nowMs) === 'upcoming' ? 0 : 1;
        const phaseB = getEventPhase(b, nowMs) === 'upcoming' ? 0 : 1;
        if (phaseA !== phaseB) return phaseA - phaseB;
        const startA = parseEventTimestamp(a.starts_at) ?? Number.MAX_SAFE_INTEGER;
        const startB = parseEventTimestamp(b.starts_at) ?? Number.MAX_SAFE_INTEGER;
        return startA - startB;
      });
  }, [activePeriod, events, matchesSearchAndCommunity, nowMs]);

  const featured = useMemo(() => {
    return events
      .filter((event) => matchesSearchAndCommunity(event) && isUpcomingEvent(event, nowMs))
      .sort((a, b) => {
        const startA = parseEventTimestamp(a.starts_at) ?? Number.MAX_SAFE_INTEGER;
        const startB = parseEventTimestamp(b.starts_at) ?? Number.MAX_SAFE_INTEGER;
        return startA - startB;
      })
      .slice(0, 2);
  }, [events, matchesSearchAndCommunity, nowMs]);

  const communities = useMemo(
    () => [...new Map(events.filter((event) => event.community)
      .map((event) => [String(event.community.id), event.community])).values()],
    [events]
  );

  const openDetail = (event) => {
    setSelectedEvent(event);
    setShowDetailModal(true);
  };

  const scrollToEvents = () => {
    document.getElementById('all-events')?.scrollIntoView({
      behavior: 'smooth',
    });
  };

  const registeredCount = registeredSet.size;

  return (
    <div className="min-h-screen bg-warm-50">
      {notice && <div role="status" className="toast">{notice}</div>}

      {/* ================= HERO SECTION ================= */}
      <section className="relative min-h-[480px] sm:min-h-[580px] overflow-hidden">

        {/* Background Image */}
        <img
          src="/images/events/events-hero.jpg"
          alt="Community events and gatherings"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />

        {/* Dark Overlay */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#061629]/95 via-[#071b30]/80 to-[#071b30]/30" />

        <div className="absolute inset-0 bg-gradient-to-t from-[#061629]/80 via-transparent to-black/10" />

        {/* Hero Content */}
        <div className="container-custom relative z-10 px-4 sm:px-6 lg:px-8 py-20 sm:py-28">

          <div className="max-w-3xl">

            {/* Badge */}
            <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-orange-400/30 bg-orange-500/15 text-orange-300 text-sm font-semibold backdrop-blur-sm">
              <Sparkles className="w-4 h-4" />
              {t('Connect · Participate · Grow')}
            </span>

            {/* Heading */}
            <h1 className="mt-6 text-4xl sm:text-5xl lg:text-7xl font-extrabold text-white leading-tight">
              {t('Community')}
              <span className="block text-orange-400 mt-2">
                {t('Events')}
              </span>
              <span className="block text-white/80 text-2xl sm:text-3xl lg:text-4xl mt-3">
                {t('Events · Shared Change')}
              </span>
            </h1>

            {/* Accent */}
            <div className="w-20 h-1.5 rounded-full bg-orange-500 mt-6" />

            {/* Description */}
            <p className="mt-6 text-white/80 text-base sm:text-lg lg:text-xl leading-relaxed max-w-2xl">
              {t('Be part of meaningful conversations, workshops, community activities, and initiatives. Meet people, share ideas, and create a positive impact together.')}
            </p>

            {/* Buttons */}
            <div className="flex flex-wrap gap-4 mt-8">

              <button
                type="button"
                onClick={scrollToEvents}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-navy-900 font-bold transition-all duration-300 hover:-translate-y-1 shadow-lg shadow-orange-500/20"
              >
                <CalendarCheck className="w-5 h-5" />
                {t('Explore Events')}
              </button>

              <button
                type="button"
                onClick={() => {
                  setActivePeriod('Upcoming');
                  scrollToEvents();
                }}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border border-white/25 bg-white/10 backdrop-blur-md text-white font-semibold hover:bg-white/20 transition-all duration-300"
              >
                {t('Upcoming Events')}
                <ArrowRight className="w-4 h-4" />
              </button>

              {user && (
                <button
                  type="button"
                  onClick={() => {
                    setProposalToEdit(null);
                    setProposalOpen(true);
                  }}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border border-orange-300/60 bg-orange-500/15 text-orange-100 font-semibold hover:bg-orange-500/25 transition-all duration-300"
                >
                  <CalendarCheck className="w-4 h-4" />
                  {t('Propose an Event')}
                </button>
              )}

            </div>

            {/* Hero Stats */}
            <div className="grid grid-cols-3 gap-3 sm:gap-6 mt-12 max-w-xl">

              <div className="border-l-2 border-orange-500 pl-3 sm:pl-4">
                <p className="text-2xl sm:text-3xl font-extrabold text-white">
                  {events.length}
                </p>
                <p className="text-xs sm:text-sm text-white/60 mt-1">
                  {t('Community Events')}
                </p>
              </div>

              <div className="border-l-2 border-orange-500 pl-3 sm:pl-4">
                <p className="text-2xl sm:text-3xl font-extrabold text-white">
                  {communities.length}
                </p>
                <p className="text-xs sm:text-sm text-white/60 mt-1">
                  {t('Communities Hosting Events')}
                </p>
              </div>

              <div className="border-l-2 border-orange-500 pl-3 sm:pl-4">
                <p className="text-2xl sm:text-3xl font-extrabold text-white">
                  {registeredCount}
                </p>
                <p className="text-xs sm:text-sm text-white/60 mt-1">
                  {t('Your Registrations')}
                </p>
              </div>

            </div>

          </div>
        </div>
      </section>

      {/* ================= FEATURED EVENTS ================= */}
      {!loading && (
        <section className="px-4 sm:px-6 lg:px-8 pt-14 pb-10">
          <div className="container-custom">

            {/* Section Header */}
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-7">

              <div>
                <div className="flex items-center gap-2 text-orange-500 mb-2">
                  <Star className="w-5 h-5 fill-orange-500" />
                  <span className="text-xs font-bold uppercase tracking-widest">
                    {t('Spotlight')}
                  </span>
                </div>

                <h2 className="text-2xl sm:text-3xl font-extrabold text-navy-900">
                  {t('Next on the Calendar')}
                </h2>

                <p className="text-navy-500 mt-1 text-sm">
                  {t('The nearest upcoming published events from the database.')}
                </p>
              </div>

              <span className="inline-flex items-center gap-2 bg-orange-50 text-orange-700 border border-orange-100 rounded-full px-4 py-2 text-sm font-semibold w-fit">
                <Sparkles className="w-4 h-4" />
                {t('Published Events')}
              </span>

            </div>

            {featured.length === 0 ? (
              <div className="rounded-2xl border border-navy-100 bg-white p-6 text-center text-sm text-navy-500 shadow-sm">
                {t('No upcoming events scheduled right now')}
              </div>
            ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

              {featured.map((event) => {
                const isRegistered = registeredSet.has(String(event.id));

                return (
                  <div
                    key={event.id}
                    className="group relative overflow-hidden rounded-2xl bg-white border border-navy-100 shadow-sm hover:shadow-xl hover:border-orange-200 transition-all duration-300"
                  >

                    {/* Card Image */}
                    <div className="relative h-48 sm:h-56 overflow-hidden">
<img
  src={resolveMediaUrl(event.image) || eventCover}
  alt={event.title}
  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
  onError={(e) => {
    e.currentTarget.onerror = null;
    e.currentTarget.src = eventCover;
  }}
/>

                      <div className="absolute inset-0 bg-gradient-to-t from-navy-950/90 via-navy-900/20 to-transparent" />

                      <span className="absolute top-4 left-4 inline-flex items-center gap-1.5 rounded-full bg-orange-500 text-navy-900 px-3 py-1.5 text-xs font-bold shadow-lg">
                        <Star className="w-3.5 h-3.5 fill-current" />
                        {t('Coming Up')}
                      </span>

                      <span className="absolute top-4 right-4 text-4xl drop-shadow-lg">
                        📅
                      </span>

                      <div className="absolute bottom-4 left-4 right-4">
                        <span className="text-orange-300 text-xs font-bold uppercase tracking-wider">
                          {event.community?.name || t('No community assigned')}
                        </span>

                        <h3 className="text-xl sm:text-2xl font-extrabold text-white mt-1">
                          {event.title}
                        </h3>

                      </div>

                    </div>

                    {/* Card Content */}
                    <div className="p-5 sm:p-6">

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-navy-600">

                        <div className="flex items-start gap-2">
                          <CalendarDays className="w-4 h-4 text-orange-500 mt-0.5 shrink-0" />
                          <span>{formatEventDate(event.starts_at, undefined, intlLocale)}</span>
                        </div>

                        <div className="flex items-start gap-2">
                          <Clock className="w-4 h-4 text-orange-500 mt-0.5 shrink-0" />
                          <span>
                            {formatEventTime(event.starts_at, undefined, intlLocale)}
                            {event.ends_at ? ` · ${t('Ends {datetime}', { datetime: formatEventDateTime(event.ends_at, undefined, intlLocale) })}` : ''}
                          </span>
                        </div>

                      </div>

                      <p className="text-sm text-navy-600 mt-4 leading-relaxed line-clamp-3">
                        {event.description}
                      </p>

                      {/* Footer */}
                      <div className="flex flex-wrap items-center justify-between gap-3 mt-5 pt-4 border-t border-navy-100">

                        <span className="inline-flex items-center gap-1.5 text-sm text-navy-500">
                          <Users className="w-4 h-4" />
                          {t('{count} registrations', { count: event.registrations_count })}
                        </span>

                        <div className="flex items-center gap-2">

                          <button
                            type="button"
                            onClick={() => openDetail(event)}
                            className="px-3 py-2 rounded-xl text-sm font-semibold text-navy-600 border border-navy-200 hover:border-orange-300 hover:text-orange-600 transition-all inline-flex items-center gap-1.5"
                          >
                            <Eye className="w-4 h-4" />
                            {t('Details')}
                          </button>

                          <button
                            type="button"
                            onClick={() => openRegistration(event)}
                            className={`px-4 py-2 rounded-xl text-sm font-bold transition-all ${
                              isRegistered
                                ? 'bg-green-100 text-green-800 hover:bg-green-200'
                                : 'bg-orange-500 text-navy-900 hover:bg-orange-400'
                            }`}
                          >
                            {isRegistered ? t('✓ Registered') : t('Register')}
                          </button>

                        </div>

                      </div>
                    </div>

                  </div>
                );
              })}

            </div>
            )}
          </div>
        </section>
      )}

  {/* ================= ALL EVENTS & FILTERS ================= */}
  <section
    id="all-events"
    className="px-4 sm:px-6 lg:px-8 pt-10 pb-5 scroll-mt-20"
  >
    <div className="container-custom">

      <div className="rounded-2xl border border-navy-100 bg-white p-5 sm:p-7 shadow-sm">

        {/* Section Heading */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">

          <div>
            <div className="flex items-center gap-2 text-orange-500 mb-2">
              <Ticket className="w-5 h-5" />
              <span className="text-xs font-bold uppercase tracking-widest">
                {t('Event Directory')}
              </span>
            </div>

            <h2 className="text-2xl sm:text-3xl font-extrabold text-navy-900">
              {t('Explore All Events')}
            </h2>

            <p className="text-sm text-navy-500 mt-1">
              {t('Find your next community experience.')}
            </p>
          </div>

          <div className="rounded-xl bg-navy-50 px-4 py-3">
            <p className="text-xs text-navy-500">{t('Events Found')}</p>
            <p className="text-2xl font-bold text-navy-900">
              {filtered.length}
            </p>
          </div>

        </div>

        {/* Search and State Filter */}
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_220px]">

          <div className="relative">
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder="Search events, communities, or descriptions..."
            />
          </div>

          <div className="relative">
            <select
              aria-label={t('Filter events by community')}
              value={selectedCommunity}
              onChange={(event) => setSelectedCommunity(event.target.value)}
              className="input-field appearance-none pr-10"
            >
              <option value="All">{t('All communities')}</option>
              {communities.map((community) => (
                <option key={community.id} value={community.id}>
                  {community.name}
                </option>
              ))}
            </select>

            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-navy-400 pointer-events-none" />
          </div>

        </div>

        {/* Period Filter */}
        <div className="flex flex-wrap gap-2 mt-5">
          {['Upcoming', 'Past'].map((period) => (
            <button
              key={period}
              type="button"
              aria-pressed={activePeriod === period}
              onClick={() => setActivePeriod(period)}
              className={`rounded-xl px-5 py-2.5 text-sm font-bold transition-all ${
                activePeriod === period
                  ? 'bg-navy-900 text-white shadow-md'
                  : 'bg-navy-50 text-navy-600 hover:bg-navy-100'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <CalendarDays className="w-4 h-4" />
                {period === 'Upcoming' ? t('Upcoming Events') : t('Past Events')}
              </span>
            </button>
          ))}
        </div>

        {/* Results & Clear */}
        <div className="flex items-center justify-between gap-3 mt-6 pt-5 border-t border-navy-100">

          <p className="text-sm text-navy-500">
            {t(filtered.length === 1 ? 'Showing {count} event' : 'Showing {count} events', { count: filtered.length })}
          </p>

          <ClearFilters
            visible={
              Boolean(search) ||
              selectedCommunity !== 'All' ||
              activePeriod !== 'Upcoming'
            }
            onClear={() => {
              setSearch('');
              setSelectedCommunity('All');
              setActivePeriod('Upcoming');
            }}
          />

        </div>

      </div>
    </div>
  </section>

  {/* ================= EVENT CARDS ================= */}
  <section className="px-4 sm:px-6 lg:px-8 pt-6 pb-16">
    <div className="container-custom">

  {error && <p role="alert" className="mb-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
  {loading ? (
    <p className="py-12 text-center text-navy-600">{t('Loading events...')}</p>
  ) : filtered.length === 0 ? (
        <EmptyState
          icon="📅"
          title={activePeriod === 'Upcoming' ? t('No upcoming events') : t('No past events')}
          message={
            activePeriod === 'Upcoming'
              ? t('There are no upcoming published events matching your filters.')
              : t('There are no past published events matching your filters.')
          }
        />
      ) : (

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">

          {filtered.map((event) => {
            const isRegistered = registeredSet.has(String(event.id));
            const phase = getEventPhase(event, nowMs);

            return (
              <div
                key={event.id}
                className="group bg-white border border-navy-100 rounded-2xl overflow-hidden shadow-sm hover:shadow-xl hover:border-orange-200 hover:-translate-y-1 transition-all duration-300 flex flex-col"
              >

                {/* Image */}
                <div className="relative h-48 overflow-hidden">

                 <img
  src={resolveMediaUrl(event.image) || eventCover}
  alt={event.title}
  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
  onError={(e) => {
    e.currentTarget.onerror = null;
    e.currentTarget.src = eventCover;
  }}
/>

                  <div className="absolute inset-0 bg-gradient-to-t from-navy-950/80 via-navy-900/10 to-transparent" />

                  {/* Category */}
                  <span className="absolute top-4 left-4 rounded-full bg-white/90 backdrop-blur-md px-3 py-1.5 text-xs font-bold text-navy-800 shadow-sm">
                    {event.community?.name || t('No community assigned')}
                  </span>

                  <span
                    className={`absolute top-4 right-4 rounded-full px-3 py-1 text-xs font-bold shadow-sm ${
                      phase === 'upcoming'
                        ? 'bg-orange-500 text-navy-900'
                        : phase === 'ongoing'
                          ? 'bg-growth-500 text-white'
                          : 'bg-navy-900/80 text-white'
                    }`}
                  >
                    {phase === 'upcoming' ? t('Coming Up') : phase === 'ongoing' ? t('Ongoing') : t('Past Event')}
                  </span>

                  {/* Emoji */}
                  <span className="absolute bottom-4 right-4 text-4xl drop-shadow-lg">
                    📅
                  </span>

                  {/* Title */}
                  <div className="absolute bottom-4 left-4 right-14">
                    <h3 className="text-lg font-bold text-white leading-snug">
                      {event.title}
                    </h3>
                  </div>

                </div>

                {/* Content */}
                <div className="p-5 flex-1 flex flex-col">

                  {/* Details */}
                  <div className="space-y-2.5 text-sm text-navy-600">

                    <div className="flex items-start gap-2">
                      <CalendarDays className="w-4 h-4 text-orange-500 mt-0.5 shrink-0" />
                      <span>{formatEventDate(event.starts_at, undefined, intlLocale)}</span>
                    </div>

                    <div className="flex items-start gap-2">
                      <Clock className="w-4 h-4 text-orange-500 mt-0.5 shrink-0" />
                      <span>
                        {formatEventTime(event.starts_at, undefined, intlLocale)}
                        {event.ends_at ? ` · ${t('Ends {datetime}', { datetime: formatEventDateTime(event.ends_at, undefined, intlLocale) })}` : ''}
                      </span>
                    </div>

                  </div>

                  {/* Description */}
                  <p className="text-sm text-navy-500 mt-4 leading-relaxed line-clamp-3">
                    {event.description || t('No event description provided.')}
                  </p>

                  {/* Attendees */}
                  <div className="mt-auto pt-4 mt-5 border-t border-navy-100 flex items-center justify-between">

                    <span className="flex items-center gap-1.5 text-sm text-navy-500">
                      <Users className="w-4 h-4 text-orange-500" />
                      {t('{count} registrations', { count: event.registrations_count })}
                    </span>

                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 mt-4">

                    <button
                      type="button"
                      onClick={() => openDetail(event)}
                      className="flex-1 px-3 py-2.5 rounded-xl text-sm font-semibold text-navy-700 border border-navy-200 hover:border-orange-300 hover:bg-orange-50 transition-all flex items-center justify-center gap-1.5"
                    >
                      <Eye className="w-4 h-4" />
                      {t('Details')}
                    </button>

                    <button
                      type="button"
                      onClick={() => openRegistration(event)}
                                  className={`flex-1 px-3 py-2.5 rounded-xl text-sm font-bold transition-all ${
                        isRegistered
                          ? 'bg-green-100 text-green-800 hover:bg-green-200'
                          : 'bg-orange-500 text-navy-900 hover:bg-orange-400'
                      }`}
                    >
                      {isRegistered ? t('✓ Registered') : t('Register')}
                    </button>

                  </div>

                </div>

              </div>
            );
          })}

        </div>
      )}

    </div>
  </section>

  {/* ================= EVENT DETAIL MODAL ================= */}
  <Modal
    isOpen={showDetailModal}
    onClose={() => setShowDetailModal(false)}
    title={selectedEvent?.title || ''}
  >
    {selectedEvent && (
      <div className="space-y-5">

        {/* Modal Image */}
        <div className="relative overflow-hidden rounded-xl h-44">

        <img
  src={resolveMediaUrl(selectedEvent.image) || eventCover}
  alt={selectedEvent.title}
  className="w-full h-full object-cover"
  onError={(e) => {
    e.currentTarget.onerror = null;
    e.currentTarget.src = eventCover;
  }}
/>

          <div className="absolute inset-0 bg-gradient-to-t from-navy-950/80 to-transparent" />

          <span className="absolute bottom-4 left-4 text-4xl">
            📅
          </span>

          <span className="absolute top-4 left-4 badge-saffron">
            {selectedEvent.community?.name || t('No community assigned')}
          </span>

        </div>

        {/* Event Details */}
        <div className="rounded-xl bg-navy-50 p-4 space-y-3">

          <p className="flex items-center gap-3 text-sm text-navy-700">
            <CalendarDays className="w-4 h-4 text-orange-500 shrink-0" />
            {formatEventDate(selectedEvent.starts_at, undefined, intlLocale)}
          </p>

          <p className="flex items-center gap-3 text-sm text-navy-700">
            <Clock className="w-4 h-4 text-orange-500 shrink-0" />
            <span>
              {formatEventTime(selectedEvent.starts_at, undefined, intlLocale)}
              {selectedEvent.ends_at ? ` · ${t('Ends {datetime}', { datetime: formatEventDateTime(selectedEvent.ends_at, undefined, intlLocale) })}` : ''}
            </span>
          </p>

          <p className="flex items-center gap-3 text-sm text-navy-700">
            <Users className="w-4 h-4 text-orange-500 shrink-0" />
            {t('{count} registrations', { count: selectedEvent.registrations_count })}
          </p>

        </div>

        {/* Description */}
        <div>
          <h4 className="font-bold text-navy-900 mb-2">
            {t('About this event')}
          </h4>
          <p className="text-navy-600 text-sm leading-relaxed">
            {selectedEvent.description}
          </p>
        </div>

        {/* Organizer */}
        <div className="border-t border-navy-100 pt-3">
          <p className="text-sm text-navy-500">
            {t('Organised by:')}
            <span className="font-semibold text-navy-800 ml-1">
              {selectedEvent.community?.name || t('No community assigned')}
            </span>
          </p>
        </div>

        {/* Register */}
        <button
          type="button"
          onClick={() => openRegistration(selectedEvent)}
          className={`w-full py-3.5 rounded-xl font-bold transition-all ${
            registeredSet.has(String(selectedEvent.id))
              ? 'bg-green-100 text-green-800 hover:bg-green-200'
              : 'bg-orange-500 text-navy-900 hover:bg-orange-400'
          }`}
        >
          {registeredSet.has(String(selectedEvent.id))
            ? t('✓ You are Registered')
            : t('Register for this Event')}
        </button>

      </div>
    )}
  </Modal>

  <EventRegistrationFormModal
    isOpen={registrationOpen}
    onClose={() => setRegistrationOpen(false)}
    event={registrationEvent}
    user={user}
    onSuccess={handleRegistrationSuccess}
  />

  <EventProposalFormModal
    isOpen={proposalOpen}
    onClose={() => setProposalOpen(false)}
    user={user}
    initialProposal={proposalToEdit}
    onSubmitted={() => {
      setNotice(t('Event proposal submitted for approval.'));
      setProposalToEdit(null);
    }}
  />

</div>
);
}
