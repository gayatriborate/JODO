import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { indianStates } from '../data/india';
import { communities } from '../data/communities';
import { PageHeader, SectionHeader, SearchBar } from '../components/common/index';
import { MapPin, Users, AlertTriangle, Calendar, ChevronDown, Landmark } from 'lucide-react';

const sampleIssues = [
  { id: 1, title: 'Road repair needed near main market', category: 'Infrastructure', status: 'Open', upvotes: 87, date: '2026-11-18' },
  { id: 2, title: 'Water supply irregular in ward 5', category: 'Utilities', status: 'Under Review', upvotes: 134, date: '2026-11-14' },
  { id: 3, title: 'Streetlights non-functional in colony area', category: 'Safety', status: 'In Progress', upvotes: 56, date: '2026-11-10' },
];

const sampleEvents = [
  { id: 1, title: 'Nagrik Samvaad – Community Dialogue', date: '2026-12-15', time: '10:00 AM', location: 'Community Hall', attendees: 120 },
  { id: 2, title: 'Swachh Abhiyaan – Cleanliness Drive', date: '2026-12-22', time: '7:00 AM', location: 'Central Park', attendees: 85 },
];
const unionTerritoryNames = new Set([
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
]);

export default function IndiaNetwork() {
  const [selectedState, setSelectedState] = useState('');
  const [selectedDistrict, setSelectedDistrict] = useState('');
  const [regionQuery, setRegionQuery] = useState('');

  const stateObj = useMemo(
    () => indianStates.find((s) => s.name === selectedState),
    [selectedState]
  );

  const districts = stateObj?.districts || [];
  const states = indianStates.filter((state) => !unionTerritoryNames.has(state.name));
  const unionTerritories = indianStates.filter((state) => unionTerritoryNames.has(state.name));

  const locationCommunities = useMemo(
    () => communities.slice(0, 6),
    []
  );

  const handleStateChange = (e) => {
    setSelectedState(e.target.value);
    setSelectedDistrict('');
  };

  const locationSelected = selectedState && selectedDistrict;

  return (
    <div className="min-h-screen bg-warm-50">
      <PageHeader
        title="India Network"
        hindi="भारत नेटवर्क"
        subtitle="Connecting every corner of India — explore communities, issues, and events by state and district."
      />

      {/* State & District Selection */}
      <section className="section-padding !py-12">
        <div className="container-custom">
          <SectionHeader
            title="Explore Your Region"
            subtitle="Select a state and district to discover communities, issues, and events near you."
            center
          />

          <div className="max-w-2xl mx-auto flex flex-col sm:flex-row gap-4">
            {/* State Dropdown */}
            <div className="flex-1 relative">
              <label className="block text-sm font-medium text-navy-700 mb-1.5">State / UT</label>
              <div className="relative">
                <select
                  value={selectedState}
                  onChange={handleStateChange}
                  className="input-field appearance-none pr-10 cursor-pointer"
                >
                  <option value="">— Select State —</option>
                  {indianStates.map((s) => (
                    <option key={s.name} value={s.name}>{s.name}</option>
                  ))}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-navy-400 pointer-events-none" />
              </div>
            </div>

            {/* District Dropdown */}
            <div className="flex-1 relative">
              <label className="block text-sm font-medium text-navy-700 mb-1.5">District</label>
              <div className="relative">
                <select
                  value={selectedDistrict}
                  onChange={(e) => setSelectedDistrict(e.target.value)}
                  className="input-field appearance-none pr-10 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  disabled={!selectedState}
                >
                  <option value="">— Select District —</option>
                  {districts.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-navy-400 pointer-events-none" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive map-style state and territory selector */}
      <section className="px-4 sm:px-6 lg:px-8 pb-12">
        <div className="container-custom">
          <div className="rounded-2xl border border-navy-200 bg-gradient-to-br from-navy-50 via-white to-saffron-50 p-5 sm:p-8">
            <div className="mb-5 max-w-md">
              <SearchBar value={regionQuery} onChange={setRegionQuery} placeholder="Search states or Union Territories" />
            </div>
            <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h3 className="text-2xl font-bold text-navy-900">Explore the India Network</h3>
                <p className="mt-1 text-sm text-navy-500">Choose a state or Union Territory to see its districts.</p>
              </div>
              <span className="badge-navy">{states.length} States · {unionTerritories.length} Union Territories</span>
            </div>
            <div className="space-y-6">
              {[
                { label: 'States', locations: states },
                { label: 'Union Territories', locations: unionTerritories },
              ].map(({ label, locations }) => (
                <div key={label}>
                  <h4 className="mb-3 text-sm font-bold uppercase tracking-wider text-navy-600">{label}</h4>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                    {locations.filter((state) => state.name.toLowerCase().includes(regionQuery.trim().toLowerCase())).map((state) => (
                      <button
                        key={state.name}
                        type="button"
                        aria-pressed={selectedState === state.name}
                        onClick={() => {
                          setSelectedState(state.name);
                          setSelectedDistrict('');
                        }}
                        className={`min-h-12 rounded-xl border px-3 py-2 text-left text-sm font-medium transition-colors ${
                          selectedState === state.name
                            ? 'border-saffron-500 bg-saffron-100 text-saffron-800'
                            : 'border-navy-100 bg-white text-navy-700 hover:border-saffron-300'
                        }`}
                      >
                        {state.name}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Location-based content — shown when state + district selected */}
      {locationSelected && (
        <>
          {/* Citizen Participation Stats */}
          <section className="px-4 sm:px-6 lg:px-8 pb-16">
            <div className="container-custom">
              <div className="bg-gradient-to-r from-navy-900 via-navy-800 to-navy-900 rounded-2xl p-8 text-white relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-saffron-500/10 rounded-full -translate-y-1/2 translate-x-1/2" />
                <div className="absolute bottom-0 left-0 w-48 h-48 bg-growth-500/10 rounded-full translate-y-1/2 -translate-x-1/2" />

                <div className="relative">
                  <div className="flex items-center gap-2 mb-1">
                    <MapPin className="w-5 h-5 text-saffron-400" />
                    <h3 className="text-xl font-bold">{selectedDistrict}, {selectedState}</h3>
                  </div>
                  <div className="flex items-center gap-2 mb-6">
                    <span className="badge bg-saffron-500/20 text-saffron-300 text-xs">📊 Sample Data</span>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                    {[
                      { label: 'Districts in this state', value: String(districts.length), icon: MapPin, color: 'text-saffron-400' },
                      { label: 'Sample community cards', value: String(locationCommunities.length), icon: Users, color: 'text-growth-400' },
                      { label: 'Sample issue cards', value: String(sampleIssues.length), icon: AlertTriangle, color: 'text-red-300' },
                      { label: 'Sample event cards', value: String(sampleEvents.length), icon: Calendar, color: 'text-blue-300' },
                    ].map((stat) => (
                      <div key={stat.label} className="text-center sm:text-left">
                        <stat.icon className={`w-6 h-6 ${stat.color} mb-2 mx-auto sm:mx-0`} />
                        <p className="text-2xl font-bold">{stat.value}</p>
                        <p className="text-navy-300 text-sm">{stat.label}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Communities by Location */}
          <section className="px-4 sm:px-6 lg:px-8 pb-16">
            <div className="container-custom">
              <SectionHeader
                title="Communities Near You"
                subtitle={`Explore communities active in ${selectedDistrict}, ${selectedState}`}
              />
              <p className="mb-4 text-xs text-navy-400">Sample community cards for demonstration; they are not mapped to this district.</p>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {locationCommunities.map((c) => (
                  <div key={c.id} className="card group hover:border-saffron-200">
                    <div className="flex items-start gap-4">
                      <span className="text-3xl">{c.icon}</span>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-bold text-navy-900 group-hover:text-saffron-600 transition-colors">{c.name}</h3>
                        <p className="text-sm text-navy-500 mt-0.5" style={{ fontFamily: 'var(--font-hindi)' }}>{c.hindi}</p>
                        <span className="badge-saffron mt-2 inline-block">{c.category}</span>
                      </div>
                    </div>
                    <p className="text-sm text-navy-600 mt-3 line-clamp-2">{c.description}</p>
                    <div className="flex items-center justify-between mt-4 pt-3 border-t border-navy-100">
                      <span className="text-xs text-navy-400 flex items-center gap-1">
                        <Users className="w-3.5 h-3.5" />
                        {c.members.toLocaleString()} members
                      </span>
                      <Link to={`/community/${c.id}`} className="text-sm font-medium text-saffron-600 hover:text-saffron-700">
                        View →
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Public Issues by Location */}
          <section className="px-4 sm:px-6 lg:px-8 pb-16">
            <div className="container-custom">
              <SectionHeader
                title="Public Issues"
                subtitle={`Issues raised by citizens in ${selectedDistrict}`}
              >
                <span className="badge bg-yellow-100 text-yellow-700 ml-3 mt-2 inline-block">📋 Sample Data</span>
              </SectionHeader>

              <div className="space-y-4">
                {sampleIssues.map((issue) => (
                  <div key={issue.id} className="card flex flex-col sm:flex-row sm:items-center gap-4">
                    <div className="flex-shrink-0 w-10 h-10 rounded-full bg-red-50 flex items-center justify-center">
                      <AlertTriangle className="w-5 h-5 text-red-500" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="font-semibold text-navy-900">{issue.title}</h4>
                      <div className="flex flex-wrap items-center gap-2 mt-1">
                        <span className="badge-navy">{issue.category}</span>
                        <span className={`badge ${
                          issue.status === 'Open' ? 'bg-blue-100 text-blue-700' :
                          issue.status === 'Under Review' ? 'bg-yellow-100 text-yellow-700' :
                          'bg-saffron-100 text-saffron-700'
                        }`}>{issue.status}</span>
                        <span className="text-xs text-navy-400">{issue.date}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 text-sm text-navy-500">
                      <span className="flex items-center gap-1">👍 {issue.upvotes}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Events by Location */}
          <section className="px-4 sm:px-6 lg:px-8 pb-20">
            <div className="container-custom">
              <SectionHeader
                title="Upcoming Events"
                subtitle={`Events happening in and around ${selectedDistrict}`}
              >
                <span className="badge bg-growth-100 text-growth-700 ml-3 mt-2 inline-block">📅 Demo Data</span>
              </SectionHeader>

              <div className="grid sm:grid-cols-2 gap-6">
                {sampleEvents.map((event) => (
                  <div key={event.id} className="card hover:border-growth-200">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-12 h-12 rounded-xl bg-growth-50 flex items-center justify-center">
                        <Calendar className="w-6 h-6 text-growth-600" />
                      </div>
                      <div>
                        <h4 className="font-bold text-navy-900">{event.title}</h4>
                        <p className="text-sm text-navy-500">{event.date} · {event.time}</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-3 border-t border-navy-100">
                      <span className="text-sm text-navy-500 flex items-center gap-1">
                        <MapPin className="w-4 h-4" />
                        {event.location}
                      </span>
                      <span className="text-sm text-navy-500 flex items-center gap-1">
                        <Users className="w-4 h-4" />
                        {event.attendees} attending
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </>
      )}

      {/* Prompt when nothing selected */}
      {!locationSelected && (
        <section className="px-4 sm:px-6 lg:px-8 pb-20">
          <div className="container-custom">
            <div className="text-center py-16">
              <div className="w-16 h-16 rounded-full bg-navy-100 flex items-center justify-center mx-auto mb-4">
                <Landmark className="w-8 h-8 text-navy-400" />
              </div>
              <h3 className="text-lg font-semibold text-navy-700 mb-2">Select a State & District</h3>
              <p className="text-navy-400 max-w-md mx-auto text-sm">
                Choose your state and district above to explore communities, public issues, events, and citizen participation in your region.
              </p>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
