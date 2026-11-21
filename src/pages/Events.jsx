import { useState, useMemo } from 'react';
import { CalendarDays, Clock, MapPin, Users, Star, Eye } from 'lucide-react';
import { PageHeader, FilterTabs, Modal, EmptyState, SearchBar, ClearFilters } from '../components/common/index';
import { events, eventCategories } from '../data/events';
import { readDemoIds, writeDemoIds } from '../data/demoState';
import eventCover from '../assets/event-cover.svg';

const categoryEmoji = {
  'Community Meeting': '🤝',
  Workshop: '🛠️',
  'Public Discussion': '🗣️',
  'Volunteer Activity': '🙋',
  'Social Activity': '🌱',
  Conference: '🎤',
  Networking: '🔗',
  'Community Service': '❤️',
  'Cultural Event': '🎨',
  'Citizen Meeting': '🏛️',
  'Sports Event': '⚽',
};

function formatDate(dateStr) {
  return new Date(dateStr).toLocaleDateString('en-IN', {
    weekday: 'short',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export default function Events() {
  const [activeCategory, setActiveCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [selectedState, setSelectedState] = useState('All');
  const [activePeriod, setActivePeriod] = useState('Upcoming');
  const [registeredSet, setRegisteredSet] = useState(() => readDemoIds('jodo_registered_events'));
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState(null);

  const toggleRegister = (id) => {
    setRegisteredSet((prev) => {
      const next = new Set(prev);
      const eventId = String(id);
      if (next.has(eventId)) next.delete(eventId);
      else next.add(eventId);
      writeDemoIds('jodo_registered_events', next);
      return next;
    });
  };

  const [today] = useState(() => new Date().toLocaleDateString('en-CA'));

  const filtered = useMemo(() => {
    return events.filter((e) => {
      const matchesCategory = activeCategory === 'All' || e.category === activeCategory;
      const matchesState = selectedState === 'All' || e.state === selectedState;
      const matchesSearch = `${e.title} ${e.category} ${e.location} ${e.state} ${e.description}`.toLowerCase().includes(search.trim().toLowerCase());
      const matchesPeriod = activePeriod === 'Upcoming' ? e.date >= today : e.date < today;
      return matchesCategory && matchesState && matchesSearch && matchesPeriod;
    });
  }, [activeCategory, activePeriod, search, selectedState, today]);

  const featured = useMemo(() => filtered.filter((event) => event.featured), [filtered]);
  const eventStates = useMemo(() => [...new Set(events.map((event) => event.state))].sort(), []);

  const openDetail = (event) => {
    setSelectedEvent(event);
    setShowDetailModal(true);
  };

  return (
    <div className="min-h-screen bg-warm-50">
      <PageHeader
        title="Events"
        hindi="कार्यक्रम"
        subtitle="Explore sample events, workshops, and gatherings from across India. Details, attendee totals, and registrations are frontend demo data only."
      />

      {/* Featured Events */}
      <section className="section-padding !pb-10">
        <div className="container-custom">
          <div className="flex items-center gap-2 mb-6">
            <Star className="w-5 h-5 text-saffron-500 fill-saffron-500" />
            <h2 className="text-xl font-bold text-navy-900">Featured Events</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {featured.map((event) => {
              const isRegistered = registeredSet.has(event.id);
              return (
                <div
                  key={event.id}
                  className="card bg-gradient-to-br from-white to-saffron-50 border-saffron-200 hover:shadow-lg"
                >
                  <img src={eventCover} alt="" aria-hidden="true" className="mb-4 h-32 w-full rounded-xl object-cover" />
                  <div className="flex items-start gap-4">
                    <span className="text-5xl">{categoryEmoji[event.category] || '📅'}</span>
                    <div className="flex-1 min-w-0">
                      <span className="badge-saffron mb-2">{event.category}</span>
                      <h3 className="text-xl font-bold text-navy-900 mt-1">{event.title}</h3>
                      <p
                        className="text-sm text-saffron-600"
                        style={{ fontFamily: 'var(--font-hindi)' }}
                      >
                        {event.hindi}
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 space-y-1.5 text-sm text-navy-600">
                    <p className="flex items-center gap-2">
                      <CalendarDays className="w-4 h-4 text-navy-400" />
                      {formatDate(event.date)}
                    </p>
                    <p className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-navy-400" />
                      {event.time}
                    </p>
                    <p className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-navy-400" />
                      {event.location}
                    </p>
                  </div>
                  <p className="text-sm text-navy-600 mt-3 leading-relaxed line-clamp-2">
                    {event.description}
                  </p>
                  <div className="flex items-center justify-between mt-5 pt-4 border-t border-navy-100">
                    <span className="flex items-center gap-1.5 text-sm text-navy-500">
                      <Users className="w-4 h-4" />
                      {event.attendees} attendees
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => openDetail(event)}
                        className="px-3 py-1.5 rounded-lg text-sm font-medium text-navy-600 border border-navy-200 hover:border-saffron-300 hover:text-saffron-600 transition-all cursor-pointer flex items-center gap-1"
                      >
                        <Eye className="w-3.5 h-3.5" /> Details
                      </button>
                      <button
                        onClick={() => toggleRegister(event.id)}
                        className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all cursor-pointer ${
                          isRegistered
                            ? 'bg-growth-100 text-growth-700 hover:bg-growth-200'
                            : 'bg-saffron-500 text-white hover:bg-saffron-600'
                        }`}
                      >
                        {isRegistered ? '✓ Registered' : 'Register'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Filter & All Events */}
      <section className="px-4 sm:px-6 lg:px-8">
        <div className="container-custom space-y-5">
          <h2 className="section-title text-2xl">All Events</h2>
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_12rem]">
            <SearchBar value={search} onChange={setSearch} placeholder="Search events, categories, or locations..." />
            <select aria-label="Filter events by state" value={selectedState} onChange={(event) => setSelectedState(event.target.value)} className="input-field">
              <option value="All">All states</option>
              {eventStates.map((state) => <option key={state}>{state}</option>)}
            </select>
          </div>
          <div className="flex flex-wrap gap-2" aria-label="Event time period">
            {['Upcoming', 'Past'].map((period) => (
              <button
                key={period}
                type="button"
                aria-pressed={activePeriod === period}
                onClick={() => setActivePeriod(period)}
                className={`rounded-full px-4 py-2 text-sm font-semibold ${activePeriod === period ? 'bg-navy-900 text-white' : 'bg-navy-100 text-navy-600 hover:bg-navy-200'}`}
              >
                {period} events
              </button>
            ))}
          </div>
          <FilterTabs
            categories={eventCategories}
            active={activeCategory}
            onChange={setActiveCategory}
          />
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-navy-500">
              Showing <span className="font-semibold text-navy-700">{filtered.length}</span>{' '}
              {filtered.length === 1 ? 'event' : 'events'}
            </p>
            <ClearFilters
              visible={Boolean(search) || selectedState !== 'All' || activeCategory !== 'All' || activePeriod !== 'Upcoming'}
              onClear={() => { setSearch(''); setSelectedState('All'); setActiveCategory('All'); setActivePeriod('Upcoming'); }}
            />
          </div>
        </div>
      </section>

      {/* Events Grid */}
      <section className="section-padding !pt-6">
        <div className="container-custom">
          {filtered.length === 0 ? (
            <EmptyState
              icon="📅"
              title="No events found"
              message="Try changing your filter to discover more events."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filtered.map((event) => {
                const isRegistered = registeredSet.has(event.id);
                return (
                  <div
                    key={event.id}
                    className="card flex flex-col justify-between hover:border-saffron-200"
                  >
                    <div>
                      <img src={eventCover} alt="" aria-hidden="true" className="mb-4 h-28 w-full rounded-xl object-cover" />
                      <div className="flex items-start justify-between mb-3">
                        <span className="text-4xl">
                          {categoryEmoji[event.category] || '📅'}
                        </span>
                        {event.featured && (
                          <span className="badge-saffron text-[10px]">
                            <Star className="w-3 h-3 mr-1 fill-saffron-500 text-saffron-500" />
                            Featured
                          </span>
                        )}
                      </div>
                      <h3 className="font-bold text-navy-900 text-lg">{event.title}</h3>
                      <p
                        className="text-sm text-saffron-600 mb-2"
                        style={{ fontFamily: 'var(--font-hindi)' }}
                      >
                        {event.hindi}
                      </p>
                      <span className="badge-navy mb-3">{event.category}</span>
                      <div className="mt-3 space-y-1 text-sm text-navy-600">
                        <p className="flex items-center gap-2">
                          <CalendarDays className="w-4 h-4 text-navy-400 shrink-0" />
                          {formatDate(event.date)}
                        </p>
                        <p className="flex items-center gap-2">
                          <Clock className="w-4 h-4 text-navy-400 shrink-0" />
                          {event.time}
                        </p>
                        <p className="flex items-center gap-2">
                          <MapPin className="w-4 h-4 text-navy-400 shrink-0" />
                          {event.location}
                        </p>
                      </div>
                      <p className="text-sm text-navy-600 mt-3 leading-relaxed line-clamp-2">
                        {event.description}
                      </p>
                    </div>

                    <div className="mt-5 pt-4 border-t border-navy-100">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-sm text-navy-500">
                          <Users className="w-4 h-4" />
                          {event.attendees}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => openDetail(event)}
                            className="px-3 py-1.5 rounded-lg text-sm font-medium text-navy-600 border border-navy-200 hover:border-saffron-300 hover:text-saffron-600 transition-all cursor-pointer flex items-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" /> Details
                          </button>
                          <button
                            onClick={() => toggleRegister(event.id)}
                            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all cursor-pointer ${
                              isRegistered
                                ? 'bg-growth-100 text-growth-700 hover:bg-growth-200'
                                : 'bg-saffron-500 text-white hover:bg-saffron-600'
                            }`}
                          >
                            {isRegistered ? '✓ Registered' : 'Register'}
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

      {/* Event Detail Modal */}
      <Modal
        isOpen={showDetailModal}
        onClose={() => setShowDetailModal(false)}
        title={selectedEvent?.title || ''}
      >
        {selectedEvent && (
          <div className="space-y-4">
            <img src={eventCover} alt="" aria-hidden="true" className="h-36 w-full rounded-xl object-cover" />
            <div className="flex items-center gap-3">
              <span className="text-5xl">{categoryEmoji[selectedEvent.category] || '📅'}</span>
              <div>
                <span className="badge-saffron">{selectedEvent.category}</span>
                <p
                  className="text-saffron-600 text-sm mt-1"
                  style={{ fontFamily: 'var(--font-hindi)' }}
                >
                  {selectedEvent.hindi}
                </p>
              </div>
            </div>

            <div className="space-y-2 text-sm text-navy-600">
              <p className="flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-navy-400" />
                {formatDate(selectedEvent.date)}
              </p>
              <p className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-navy-400" />
                {selectedEvent.time}
              </p>
              <p className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-navy-400" />
                {selectedEvent.location}, {selectedEvent.state}
              </p>
              <p className="flex items-center gap-2">
                <Users className="w-4 h-4 text-navy-400" />
                {selectedEvent.attendees} attendees
              </p>
            </div>

            <div className="pt-3 border-t border-navy-100">
              <p className="text-navy-700 leading-relaxed">{selectedEvent.description}</p>
            </div>

            <p className="text-xs text-navy-400">
              Organised by: <span className="font-medium text-navy-600">{selectedEvent.community}</span>
            </p>

            <button
              onClick={() => toggleRegister(selectedEvent.id)}
              className={`w-full py-3 rounded-xl font-semibold transition-all cursor-pointer ${
                registeredSet.has(selectedEvent.id)
                  ? 'bg-growth-100 text-growth-700 hover:bg-growth-200'
                  : 'bg-saffron-500 text-white hover:bg-saffron-600'
              }`}
            >
              {registeredSet.has(selectedEvent.id) ? '✓ Registered' : 'Register for this Event'}
            </button>

            <p className="text-xs text-navy-400 italic text-center">
              📌 Demo event. Registration is for demonstration only.
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
