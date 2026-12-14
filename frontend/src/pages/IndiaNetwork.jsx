
import { useState, useMemo, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { SectionHeader, SearchBar } from '../components/common';
import { useLanguage } from '../context/LanguageContext';
import {
  getCommunities,
  getDistricts,
  getEvents,
  getIssues,
  getStates,
} from '../services/userFeatures';
import {
  MapPin,
  Users,
  AlertTriangle,
  Calendar,
  ChevronDown,
  Landmark,
  ArrowRight,
  Globe2,
  Building2,
  Sparkles,
} from 'lucide-react';

const scrollToSection = (id) => {
  document.getElementById(id)?.scrollIntoView({
    behavior: 'smooth',
  });
};

// Supports both normal Laravel arrays and paginated responses.
const getList = (response) => {
  const result = response?.data?.data ?? response?.data ?? [];
  return Array.isArray(result) ? result : [];
};

const formatDate = (value, intlLocale = 'en-IN', unavailableText = 'Date not available') => {
  if (!value) return unavailableText;

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return String(value);

  return date.toLocaleDateString(intlLocale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

const getLocationId = (record, key) => {
  const relation = record?.[key.replace('_id', '')];

  return (
    record?.[key] ??
    relation?.id ??
    relation?.[`${key.replace('_id', '')}_id`] ??
    null
  );
};

const belongsToSelectedDistrict = (record, stateId, districtId) => {
  const recordDistrictId = getLocationId(record, 'district_id');
  const recordStateId = getLocationId(record, 'state_id');

  // Only show records that have an explicit matching district.
  if (recordDistrictId != null) {
    return String(recordDistrictId) === String(districtId);
  }

  // State-only records cannot be confirmed as district-specific.
  if (recordStateId != null) {
    return false;
  }

  return false;
};

export default function IndiaNetwork() {
  const { t, intlLocale } = useLanguage();
  const [selectedStateId, setSelectedStateId] = useState('');
  const [selectedDistrictId, setSelectedDistrictId] = useState('');
  const [regionQuery, setRegionQuery] = useState('');

  const [states, setStates] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [locationCommunities, setLocationCommunities] = useState([]);
  const [regionIssues, setRegionIssues] = useState([]);
  const [upcomingEvents, setUpcomingEvents] = useState([]);

  const [loadingLocations, setLoadingLocations] = useState(true);
  const [loadingDistricts, setLoadingDistricts] = useState(false);
  const [loadingRegion, setLoadingRegion] = useState(false);
  const [error, setError] = useState('');

  const selectedState = states.find(
    (state) => String(state.id) === String(selectedStateId)
  );

  const selectedDistrict = districts.find(
    (district) => String(district.id) === String(selectedDistrictId)
  );

  const stateGroups = useMemo(() => {
    const isUnionTerritory = (state) => {
      const type = String(
        state.type ?? state.category ?? state.kind ?? ''
      ).toLowerCase();

      return (
        type === 'union_territory' ||
        type === 'union territory' ||
        type === 'ut'
      );
    };

    return {
      states: states.filter((state) => !isUnionTerritory(state)),
      unionTerritories: states.filter(isUnionTerritory),
    };
  }, [states]);

  const locationSelected = Boolean(selectedState && selectedDistrict);

  // Load states and Union Territories.
  useEffect(() => {
    let active = true;

    getStates()
      .then((response) => {
        if (active) {
          setStates(getList(response));
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(
            requestError.response?.data?.message ||
              t('Unable to load states and Union Territories.')
          );
        }
      })
      .finally(() => {
        if (active) setLoadingLocations(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // Load districts whenever the selected state changes.
  useEffect(() => {
    if (!selectedStateId) {
      setDistricts([]);
      setSelectedDistrictId('');
      return undefined;
    }

    let active = true;

    setLoadingDistricts(true);
    setDistricts([]);
    setSelectedDistrictId('');

    getDistricts(selectedStateId)
      .then((response) => {
        if (active) {
          setDistricts(getList(response));
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(
            requestError.response?.data?.message ||
              t('Unable to load districts.')
          );
        }
      })
      .finally(() => {
        if (active) setLoadingDistricts(false);
      });

    return () => {
      active = false;
    };
  }, [selectedStateId]);

  // Load regional information after a district is selected.
  useEffect(() => {
    if (!selectedStateId || !selectedDistrictId) {
      setLocationCommunities([]);
      setRegionIssues([]);
      setUpcomingEvents([]);
      return undefined;
    }

    let active = true;

    setLoadingRegion(true);
    setError('');

    Promise.all([
      getIssues({
        state_id: selectedStateId,
        district_id: selectedDistrictId,
        per_page: 100,
      }),
      getCommunities({
        state_id: selectedStateId,
        district_id: selectedDistrictId,
        per_page: 100,
      }),
      getEvents({
        state_id: selectedStateId,
        district_id: selectedDistrictId,
        per_page: 100,
      }),
    ])
      .then(([issueResponse, communityResponse, eventResponse]) => {
        if (!active) return;

        const issues = getList(issueResponse);
        const communities = getList(communityResponse);
        const events = getList(eventResponse);

        setRegionIssues(issues);
        setLocationCommunities(
          communities.filter((community) =>
            belongsToSelectedDistrict(
              community,
              selectedStateId,
              selectedDistrictId
            )
          )
        );
        setUpcomingEvents(
          events.filter((event) =>
            belongsToSelectedDistrict(
              event,
              selectedStateId,
              selectedDistrictId
            )
          )
        );
      })
      .catch((requestError) => {
        if (active) {
          setError(
            requestError.response?.data?.message ||
              t('Unable to load regional information.')
          );
        }
      })
      .finally(() => {
        if (active) setLoadingRegion(false);
      });

    return () => {
      active = false;
    };
  }, [selectedStateId, selectedDistrictId]);

  const handleStateChange = (event) => {
    setSelectedStateId(event.target.value);
    setSelectedDistrictId('');
    setError('');
  };

  const handleStateCardClick = (state) => {
    setSelectedStateId(String(state.id));
    setSelectedDistrictId('');
    scrollToSection('explore-region');
  };

  const filteredStateGroups = [
    {
      label: 'States',
      locations: stateGroups.states,
    },
    {
      label: 'Union Territories',
      locations: stateGroups.unionTerritories,
    },
  ];

  return (
    <div className="min-h-screen bg-warm-50">

      {/* HERO SECTION */}
      <section className="relative min-h-[480px] sm:min-h-[580px] overflow-hidden">
        <img
          src="/images/network/network-india.jpg"
          alt="India Network Community"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />

        <div className="absolute inset-0 bg-gradient-to-r from-[#061629]/95 via-[#071b30]/80 to-[#071b30]/30" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#061629]/80 via-transparent to-black/10" />

        <div className="container-custom relative z-10 px-4 sm:px-6 lg:px-8 py-20 sm:py-28">
          <div className="max-w-3xl">

            <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-orange-400/30 bg-orange-500/15 text-orange-300 text-sm font-semibold backdrop-blur-sm">
              <Landmark className="w-4 h-4" />
              {t('One Nation · Connected Communities')}
            </span>

            <h1 className="mt-6 text-4xl sm:text-5xl lg:text-7xl font-extrabold text-white leading-tight">
              {t('India Network')}
              <span className="block mt-2 text-orange-400">
                {t('Pan-India Network')}
              </span>
            </h1>

            <div className="w-20 h-1.5 rounded-full bg-orange-500 mt-6" />

            <p className="mt-6 text-white/80 text-base sm:text-lg lg:text-xl leading-relaxed max-w-2xl">
              {t("Discover the strength of India's communities. Connect with people, explore local initiatives, raise concerns, and bring positive change to every corner of the nation.")}
            </p>

            <div className="flex flex-wrap gap-4 mt-8">
              <button
                type="button"
                onClick={() => scrollToSection('explore-region')}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-navy-900 font-bold transition-all duration-300 hover:-translate-y-1 shadow-lg shadow-orange-500/20"
              >
                <MapPin className="w-5 h-5" />
                {t('Explore Your Region')}
              </button>

              <button
                type="button"
                onClick={() => scrollToSection('india-states')}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border border-white/25 bg-white/10 backdrop-blur-md text-white font-semibold hover:bg-white/20 transition-all duration-300"
              >
                {t('Discover States')}
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>

            {/* Dynamic location counts */}
            <div className="grid grid-cols-3 gap-3 sm:gap-6 mt-12 max-w-xl">
              <div className="border-l-2 border-orange-500 pl-3 sm:pl-4">
                <p className="text-2xl sm:text-3xl font-extrabold text-white">
                  {loadingLocations ? '—' : stateGroups.states.length}
                </p>
                <p className="text-xs sm:text-sm text-white/60 mt-1">
                  {t('States')}
                </p>
              </div>

              <div className="border-l-2 border-orange-500 pl-3 sm:pl-4">
                <p className="text-2xl sm:text-3xl font-extrabold text-white">
                  {loadingLocations ? '—' : stateGroups.unionTerritories.length}
                </p>
                <p className="text-xs sm:text-sm text-white/60 mt-1">
                  {t('Union Territories')}
                </p>
              </div>

              <div className="border-l-2 border-orange-500 pl-3 sm:pl-4">
                <p className="text-2xl sm:text-3xl font-extrabold text-white">
                  {t('1 Nation')}
                </p>
                <p className="text-xs sm:text-sm text-white/60 mt-1">
                  {t('Connected Together')}
                </p>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* REGION SELECTOR */}
      <section
        id="explore-region"
        className="section-padding !py-14 scroll-mt-20"
      >
        <div className="container-custom">
          <SectionHeader
            title={t('Explore Your Region')}
            subtitle={t('Select a state and district to discover communities, issues, and events near you.')}
            center
          />

          <div className="max-w-3xl mx-auto">
            <div className="bg-white rounded-2xl border border-navy-100 shadow-sm p-5 sm:p-8">

              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 rounded-xl bg-orange-50 flex items-center justify-center">
                  <MapPin className="w-6 h-6 text-orange-500" />
                </div>

                <div>
                  <h3 className="font-bold text-navy-900">
                    {t('Select Your Location')}
                  </h3>
                  <p className="text-sm text-navy-500">
                    {t('Choose your state and district')}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

                <div>
                  <label className="block text-sm font-semibold text-navy-700 mb-2">
                    {t('State / UT')}
                  </label>

                  <div className="relative">
                    <select
                      value={selectedStateId}
                      onChange={handleStateChange}
                      className="input-field appearance-none pr-10 cursor-pointer"
                      disabled={loadingLocations}
                    >
                      <option value="">{t('— Select State —')}</option>

                      {states.map((state) => (
                        <option key={state.id} value={state.id}>
                          {state.name}
                        </option>
                      ))}
                    </select>

                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-navy-400 pointer-events-none" />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-navy-700 mb-2">
                    {t('District')}
                  </label>

                  <div className="relative">
                    <select
                      value={selectedDistrictId}
                      onChange={(event) => setSelectedDistrictId(event.target.value)}
                      className="input-field appearance-none pr-10 cursor-pointer disabled:opacity-50"
                      disabled={!selectedStateId || loadingDistricts}
                    >
                      <option value="">
                        {loadingDistricts ? t('Loading districts...') : t('— Select District —')}
                      </option>

                      {districts.map((district) => (
                        <option key={district.id} value={district.id}>
                          {district.name}
                        </option>
                      ))}
                    </select>

                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-navy-400 pointer-events-none" />
                  </div>
                </div>

              </div>

              {locationSelected && (
                <div className="mt-5 flex items-center gap-2 bg-growth-50 text-growth-700 rounded-xl px-4 py-3 text-sm">
                  <MapPin className="w-4 h-4" />
                  {t('Selected location:')}
                  <strong>
                    {selectedDistrict.name}, {selectedState.name}
                  </strong>
                </div>
              )}

              {error && (
                <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {error}
                </div>
              )}

            </div>
          </div>
        </div>
      </section>

      {/* STATES AND UNION TERRITORIES */}
      <section
        id="india-states"
        className="px-4 sm:px-6 lg:px-8 pb-12 scroll-mt-20"
      >
        <div className="container-custom">
          <div className="rounded-2xl border border-navy-200 bg-white p-5 sm:p-8 shadow-sm">

            <div className="mb-5 max-w-md">
              <SearchBar
                value={regionQuery}
                onChange={setRegionQuery}
                placeholder="Search states or Union Territories"
              />
            </div>

            <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <div className="flex items-center gap-2 text-orange-500 mb-2">
                  <Globe2 className="w-5 h-5" />
                  <span className="text-xs font-bold uppercase tracking-widest">
                    {t('India Explorer')}
                  </span>
                </div>

                <h3 className="text-2xl sm:text-3xl font-bold text-navy-900">
                  {t('Explore the India Network')}
                </h3>

                <p className="mt-1 text-sm text-navy-500">
                  {t('Choose a state or Union Territory to see its districts.')}
                </p>
              </div>

              <span className="badge-navy">
                {t('{states} States · {uts} Union Territories', {
                  states: stateGroups.states.length,
                  uts: stateGroups.unionTerritories.length,
                })}
              </span>
            </div>

            {loadingLocations ? (
              <p className="py-8 text-center text-sm text-navy-500">
                {t('Loading locations...')}
              </p>
            ) : states.length === 0 ? (
              <p className="py-8 text-center text-sm text-navy-500">
                {t('No locations are currently available.')}
              </p>
            ) : (
              <div className="space-y-8">
                {filteredStateGroups.map(({ label, locations }) => {
                  const filteredLocations = locations.filter((state) =>
                    state.name
                      ?.toLowerCase()
                      .includes(regionQuery.trim().toLowerCase())
                  );

                  return (
                    <div key={label}>
                      <div className="flex items-center gap-2 mb-4">
                        <div className="w-8 h-8 rounded-lg bg-orange-50 flex items-center justify-center">
                          <Landmark className="w-4 h-4 text-orange-500" />
                        </div>

                        <h4 className="text-sm font-bold uppercase tracking-wider text-navy-600">
                          {t(label)}
                        </h4>

                        <span className="text-xs text-navy-400">
                          ({filteredLocations.length})
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                        {filteredLocations.map((state) => {
                          const isSelected =
                            String(selectedStateId) === String(state.id);

                          return (
                            <button
                              key={state.id}
                              type="button"
                              aria-pressed={isSelected}
                              onClick={() => handleStateCardClick(state)}
                              className={`group min-h-12 rounded-xl border px-3 py-3 text-left text-sm font-medium transition-all duration-200 hover:-translate-y-0.5 ${
                                isSelected
                                  ? 'border-orange-500 bg-orange-50 text-orange-800 shadow-sm'
                                  : 'border-navy-100 bg-white text-navy-700 hover:border-orange-300 hover:bg-orange-50/50'
                              }`}
                            >
                              <span className="flex items-center justify-between gap-2">
                                <span>{state.name}</span>

                                <ArrowRight
                                  className={`w-4 h-4 transition-transform ${
                                    isSelected
                                      ? 'text-orange-500'
                                      : 'text-navy-300 group-hover:text-orange-400 group-hover:translate-x-0.5'
                                  }`}
                                />
                              </span>
                            </button>
                          );
                        })}

                        {filteredLocations.length === 0 && (
                          <p className="col-span-full text-sm text-navy-400 py-3">
                            {t('No locations found.')}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

          </div>
        </div>
      </section>

      {/* LOCATION CONTENT */}
      {locationSelected && (
        <>
          {/* PARTICIPATION STATS */}
          <section className="px-4 sm:px-6 lg:px-8 pb-16">
            <div className="container-custom">
              <div className="relative overflow-hidden rounded-2xl bg-navy-900 p-6 sm:p-8 text-white">

                <div className="absolute -right-16 -top-16 w-56 h-56 bg-orange-500/10 rounded-full blur-3xl" />
                <div className="absolute -left-16 -bottom-16 w-56 h-56 bg-blue-500/10 rounded-full blur-3xl" />

                <div className="relative z-10">
                  <div className="flex items-center gap-2 mb-8">
                    <MapPin className="w-5 h-5 text-orange-400" />
                    <h3 className="text-xl sm:text-2xl font-bold">
                      {selectedDistrict.name}, {selectedState.name}
                    </h3>
                  </div>

                  {loadingRegion ? (
                    <p className="text-navy-200">
                      {t('Loading regional information...')}
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                      {[
                        {
                          label: 'Districts in this state',
                          value: districts.length,
                          icon: MapPin,
                          color: 'text-orange-400',
                        },
                        {
                          label: 'Communities in this district',
                          value: locationCommunities.length,
                          icon: Users,
                          color: 'text-green-400',
                        },
                        {
                          label: 'Public issues',
                          value: regionIssues.length,
                          icon: AlertTriangle,
                          color: 'text-orange-300',
                        },
                        {
                          label: 'Published events',
                          value: upcomingEvents.length,
                          icon: Calendar,
                          color: 'text-blue-300',
                        },
                      ].map((stat) => (
                        <div key={stat.label} className="text-center sm:text-left">
                          <stat.icon className={`w-6 h-6 ${stat.color} mb-2 mx-auto sm:mx-0`} />
                          <p className="text-2xl sm:text-3xl font-bold">
                            {stat.value}
                          </p>
                          <p className="text-navy-300 text-sm mt-1">
                            {t(stat.label)}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* COMMUNITIES */}
          <section className="px-4 sm:px-6 lg:px-8 pb-16">
            <div className="container-custom">
              <SectionHeader
                title={t('Communities Near You')}
                subtitle={t('Communities listed for {district}, {state}', { district: selectedDistrict.name, state: selectedState.name })}
              />

              {loadingRegion ? (
                <p className="text-center py-8 text-navy-500">
                  {t('Loading communities...')}
                </p>
              ) : locationCommunities.length === 0 ? (
                <p className="text-center py-8 text-navy-500">
                  {t('No communities are currently listed for this district.')}
                </p>
              ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {locationCommunities.map((community) => (
                    <div
                      key={community.id}
                      className="card group hover:border-orange-200 transition-all duration-300 hover:-translate-y-1"
                    >
                      <div className="flex items-start gap-4">
                        <div className="w-12 h-12 rounded-xl bg-orange-50 flex items-center justify-center">
                          <Building2 className="w-6 h-6 text-orange-500" />
                        </div>

                        <div className="flex-1 min-w-0">
                          <h3 className="font-bold text-navy-900 group-hover:text-orange-600 transition-colors">
                            {community.name}
                          </h3>

                          {community.category && (
                            <span className="badge-saffron mt-2 inline-block">
                              {t(community.category)}
                            </span>
                          )}
                        </div>
                      </div>

                      {community.description && (
                        <p className="text-sm text-navy-600 mt-3 line-clamp-2">
                          {community.description}
                        </p>
                      )}

                      <div className="flex items-center justify-between mt-4 pt-3 border-t border-navy-100">
                        <span className="text-xs text-navy-400 flex items-center gap-1">
                          <Users className="w-3.5 h-3.5" />
                          {t('{count} members', {
                            count: community.members_count ??
                              community.members_count_total ??
                              community.members ??
                              0,
                          })}
                        </span>

                        <Link
                          to={`/community/${community.id}`}
                          className="text-sm font-semibold text-orange-600 hover:text-orange-700"
                        >
                          {t('View')} <ArrowRight className="w-3.5 h-3.5 inline" />
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* PUBLIC ISSUES */}
          <section className="px-4 sm:px-6 lg:px-8 pb-16">
            <div className="container-custom">
              <SectionHeader
                title={t('Public Issues')}
                subtitle={t('Issues raised by citizens in {district}', { district: selectedDistrict.name })}
              />

              {loadingRegion ? (
                <p className="text-center py-8 text-navy-500">
                  {t('Loading issues...')}
                </p>
              ) : regionIssues.length === 0 ? (
                <p className="text-center py-8 text-navy-500">
                  {t('No public issues are currently available for this district.')}
                </p>
              ) : (
                <div className="space-y-4">
                  {regionIssues.map((issue) => (
                    <div
                      key={issue.id}
                      className="card flex flex-col sm:flex-row sm:items-center gap-4 hover:border-orange-200 transition-all"
                    >
                      <div className="flex-shrink-0 w-11 h-11 rounded-full bg-orange-50 flex items-center justify-center">
                        <AlertTriangle className="w-5 h-5 text-orange-600" />
                      </div>

                      <div className="flex-1 min-w-0">
                        <h4 className="font-semibold text-navy-900">
                          {issue.title ?? issue.subject ?? t('Untitled issue')}
                        </h4>

                        <div className="flex flex-wrap items-center gap-2 mt-2">
                          {(issue.category?.name ?? issue.category) && (
                            <span className="badge-navy">
                              {t(issue.category?.name ?? issue.category)}
                            </span>
                          )}

                          {issue.status && (
                            <span className="badge bg-orange-100 text-orange-800">
                              {t(issue.status?.name ?? issue.status)}
                            </span>
                          )}

                          <span className="text-xs text-navy-400">
                            {formatDate(issue.created_at ?? issue.date, intlLocale, t('Date not available'))}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* EVENTS */}
          <section className="px-4 sm:px-6 lg:px-8 pb-20">
            <div className="container-custom">
              <SectionHeader
                title={t('Upcoming Events')}
                subtitle={t('Published events listed for {district}', { district: selectedDistrict.name })}
              />

              {loadingRegion ? (
                <p className="text-center py-8 text-navy-500">
                  {t('Loading events...')}
                </p>
              ) : upcomingEvents.length === 0 ? (
                <p className="text-center py-8 text-navy-500">
                  {t('No published events are currently available for this district.')}
                </p>
              ) : (
                <div className="grid sm:grid-cols-2 gap-6">
                  {upcomingEvents.map((event) => (
                    <div
                      key={event.id}
                      className="card hover:border-green-200 transition-all duration-300 hover:-translate-y-1"
                    >
                      <div className="flex items-center gap-3 mb-4">
                        <div className="w-12 h-12 rounded-xl bg-green-50 flex items-center justify-center">
                          <Calendar className="w-6 h-6 text-green-600" />
                        </div>

                        <div className="min-w-0">
                          <h4 className="font-bold text-navy-900">
                            {event.title ?? event.name ?? t('Untitled event')}
                          </h4>

                          <p className="text-sm text-navy-500 mt-1">
                            {formatDate(
                              event.start_date ??
                              event.event_date ??
                              event.date,
                              intlLocale,
                              t('Date not available')
                            )}
                            {event.start_time ? ` · ${event.start_time}` : ''}
                          </p>
                        </div>
                      </div>

                      {event.description && (
                        <p className="text-sm text-navy-600 mb-4 line-clamp-2">
                          {event.description}
                        </p>
                      )}

                      <div className="flex items-center justify-between pt-3 border-t border-navy-100">
                        <span className="text-sm text-navy-500 flex items-center gap-1">
                          <MapPin className="w-4 h-4" />
                          {event.location ?? event.venue ?? selectedDistrict.name}
                        </span>

                        {event.registrations_count != null && (
                          <span className="text-sm text-navy-500 flex items-center gap-1">
                            <Users className="w-4 h-4" />
                            {t('{count} registered', { count: event.registrations_count })}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </>
      )}

      {/* EMPTY STATE */}
      {!locationSelected && (
        <section className="px-4 sm:px-6 lg:px-8 pb-20">
          <div className="container-custom">
            <div className="relative overflow-hidden rounded-3xl border border-navy-100 bg-white px-6 py-14 sm:py-20 text-center shadow-sm">

              <div className="absolute -top-20 -right-20 w-48 h-48 rounded-full bg-orange-100/70 blur-3xl" />
              <div className="absolute -bottom-20 -left-20 w-48 h-48 rounded-full bg-blue-100/70 blur-3xl" />

              <div className="relative z-10">
                <div className="w-16 h-16 rounded-2xl bg-navy-50 flex items-center justify-center mx-auto mb-5">
                  <Landmark className="w-8 h-8 text-navy-400" />
                </div>

                <h3 className="text-xl sm:text-2xl font-bold text-navy-800 mb-3">
                  {t('Select a State & District')}
                </h3>

                <p className="text-navy-400 max-w-md mx-auto text-sm sm:text-base leading-relaxed">
                  {t('Choose your state and district above to explore communities, public issues, events, and citizen participation in your region.')}
                </p>

                <button
                  type="button"
                  onClick={() => scrollToSection('explore-region')}
                  className="mt-6 inline-flex items-center gap-2 bg-navy-900 text-white px-5 py-3 rounded-xl font-semibold hover:bg-navy-800 transition-colors"
                >
                  {t('Select Location')}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

            </div>
          </div>
        </section>
      )}

    </div>
  );
}
