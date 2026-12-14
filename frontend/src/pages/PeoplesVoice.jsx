import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Send, Eye, EyeOff, ChevronDown, AlertCircle, CheckCircle2 } from 'lucide-react';
import { SearchBar, FilterTabs, StatusBadge, Modal, EmptyState, ClearFilters } from '../components/common/index';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import {
  createIssue,
  createIssueSuggestion,
  getDistricts,
  getIssue,
  getIssues,
  getMyIssues,
  getStates,
} from '../services/userFeatures';

export default function PeoplesVoice() {
  const { user } = useAuth();
  const { t, intlLocale } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [activeStatus, setActiveStatus] = useState('All');
  const [selectedFilterState, setSelectedFilterState] = useState('All');
  const [selectedFilterDistrict, setSelectedFilterDistrict] = useState('All');
  const [issues, setIssues] = useState([]);
  const [categories, setCategories] = useState([]);
  const [statuses, setStatuses] = useState([]);
  const [states, setStates] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [filterDistricts, setFilterDistricts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedIssue, setSelectedIssue] = useState(null);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [createdIssue, setCreatedIssue] = useState(null);
  const [submitError, setSubmitError] = useState('');
  const [trackQuery, setTrackQuery] = useState('');
  const [trackMessage, setTrackMessage] = useState('');
  const [suggestion, setSuggestion] = useState('');
  const [suggestionError, setSuggestionError] = useState('');
  const [suggestionNotice, setSuggestionNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Form state
  const [formTitle, setFormTitle] = useState('');
  const [formCategory, setFormCategory] = useState('');
  const [formState, setFormState] = useState('');
  const [formDistrict, setFormDistrict] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formVisibility, setFormVisibility] = useState('public');
  const [formErrors, setFormErrors] = useState({});

  useEffect(() => {
    let active = true;
    getStates()
      .then(({ data }) => {
        if (active) setStates(data.data || []);
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || t('Unable to load locations.'));
      });

    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    const params = { per_page: 100 };
    if (search.trim()) params.search = search.trim();
    if (activeCategory !== 'All') params.category = activeCategory;
    if (activeStatus !== 'All') params.status = activeStatus;
    if (selectedFilterState !== 'All') params.state_id = selectedFilterState;
    if (selectedFilterDistrict !== 'All') params.district_id = selectedFilterDistrict;

    setLoading(true);
    getIssues(params)
      .then(({ data }) => {
        if (!active) return;
        setIssues((data.data || []).map((issue) => ({
          ...issue,
          stateName: issue.state?.name || '',
          districtName: issue.district?.name || '',
          trackingId: issue.tracking_id,
          date: issue.created_at,
        })));
        setCategories(data.categories || []);
        setStatuses(data.statuses || []);
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || t('Unable to load issues.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [activeCategory, activeStatus, search, selectedFilterDistrict, selectedFilterState]);

  useEffect(() => {
    if (formState) {
      getDistricts(formState)
        .then(({ data }) => setDistricts(data.data || []))
        .catch((requestError) => setFormErrors((current) => ({
          ...current,
          district: requestError.response?.data?.message || t('Unable to load districts.'),
        })));
    } else {
      setDistricts([]);
    }
  }, [formState]);

  useEffect(() => {
    if (selectedFilterState !== 'All') {
      getDistricts(selectedFilterState)
        .then(({ data }) => setFilterDistricts(data.data || []))
        .catch((requestError) => setError(requestError.response?.data?.message || t('Unable to load districts.')));
    } else {
      setFilterDistricts([]);
    }
  }, [selectedFilterState]);

  const validate = () => {
    const errs = {};
    if (!formTitle.trim()) errs.title = t('Title is required');
    if (!formCategory.trim()) errs.category = t('Category is required');
    if (!formState) errs.state = t('Please select a state');
    if (!formDistrict) errs.district = t('Please select a district');
    if (!formDescription.trim()) errs.description = t('Description is required');
    if (formDescription.trim().length > 0 && formDescription.trim().length < 20)
      errs.description = t('Description must be at least 20 characters');
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    if (!user) {
      navigate('/login', { state: { from: location } });
      return;
    }

    setSubmitting(true);
    setSubmitError('');
    try {
      const { data } = await createIssue({
        title: formTitle.trim(),
        category: formCategory.trim(),
        state_id: Number(formState),
        district_id: Number(formDistrict),
        description: formDescription.trim(),
        visibility: formVisibility,
      });
      setCreatedIssue(data.issue);
      setSubmitSuccess(true);
      setFormTitle('');
      setFormCategory('');
      setFormState('');
      setFormDistrict('');
      setFormDescription('');
      setFormVisibility('public');
      setFormErrors({});
      try {
        const { data: issueList } = await getIssues({ per_page: 100 });
        setIssues((issueList.data || []).map((issue) => ({
          ...issue,
          stateName: issue.state?.name || '',
          districtName: issue.district?.name || '',
          trackingId: issue.tracking_id,
          date: issue.created_at,
        })));
      } catch (requestError) {
        setError(requestError.response?.data?.message || t('Issue submitted, but the public issue list could not be refreshed.'));
      }
    } catch (requestError) {
      setSubmitError(requestError.response?.data?.message || t('Unable to submit your issue.'));
    } finally {
      setSubmitting(false);
    }
  };

  const openDetail = async (issue) => {
    setShowDetailModal(true);
    setSelectedIssue(issue);
    setSuggestionError('');
    try {
      const { data } = await getIssue(issue.id);
      setSelectedIssue({ ...data.issue, stateName: data.issue.state?.name || '', districtName: data.issue.district?.name || '' });
    } catch (requestError) {
      setSuggestionError(requestError.response?.data?.message || t('Unable to load issue details.'));
    }
  };

  const handleTrack = async (event) => {
    event.preventDefault();
    if (!user) {
      navigate('/login', { state: { from: location } });
      return;
    }
    try {
      const { data } = await getMyIssues({ search: trackQuery.trim(), per_page: 1 });
      const found = data.data?.[0];
      if (found) {
        setTrackMessage('');
        openDetail(found);
      } else {
        setTrackMessage(t('No issue belonging to your account matches that tracking ID.'));
      }
    } catch (requestError) {
      setTrackMessage(requestError.response?.data?.message || t('Unable to look up this issue.'));
    }
  };

  const handleSuggestion = async (event) => {
    event.preventDefault();
    if (!user) {
      navigate('/login', { state: { from: location } });
      return;
    }
    if (!suggestion.trim() || !selectedIssue) return;
    setSubmitting(true);
    setSuggestionError('');
    try {
      await createIssueSuggestion(selectedIssue.id, { message: suggestion.trim() });
      setSuggestion('');
      setSuggestionNotice(t('Suggestion submitted.'));
      const { data } = await getIssue(selectedIssue.id);
      setSelectedIssue({ ...data.issue, stateName: data.issue.state?.name || '', districtName: data.issue.district?.name || '' });
    } catch (requestError) {
      setSuggestionError(requestError.response?.data?.message || t('Unable to submit your suggestion.'));
    } finally {
      setSubmitting(false);
    }
  };

  const openSubmitModal = () => {
    setSubmitSuccess(false);
    setSubmitError('');
    if (!user) {
      navigate('/login', { state: { from: location } });
      return;
    }
    setShowSubmitModal(true);
  };

  const filtered = issues;

  const filtersActive = Boolean(search) || activeCategory !== 'All' || activeStatus !== 'All' || selectedFilterState !== 'All' || selectedFilterDistrict !== 'All';

  return (
    <div className="min-h-screen bg-warm-50">
      {/* PEOPLE'S VOICE HERO */}
<section className="relative min-h-[420px] sm:min-h-[500px] overflow-hidden">

  {/* Background Image */}
  <img
    src="/images/voice/people-voice.jpg"
    alt="People of India coming together"
    className="absolute inset-0 w-full h-full object-cover object-center"
  />

  {/* Dark Overlay */}
  <div className="absolute inset-0 bg-gradient-to-r from-[#071629]/95 via-[#0b2038]/80 to-[#0b2038]/35" />

  {/* Bottom Overlay */}
  <div className="absolute inset-0 bg-gradient-to-t from-[#071629]/70 via-transparent to-black/10" />

  {/* Hero Content */}
  <div className="container-custom relative z-10 px-4 sm:px-6 lg:px-8 py-20 sm:py-24">

    <div className="max-w-3xl">

      {/* Badge */}
      <span className="inline-flex items-center gap-2 rounded-full bg-orange-500/20 border border-orange-400/30 text-orange-300 px-4 py-2 text-sm font-bold mb-6">
        {t('🇮🇳 Citizen Participation')}
      </span>

      {/* Heading */}
      <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-white leading-tight">
        {t("People's Voice")}
        <span className="block text-orange-400 mt-2">
          {t('Voice of the People')}
        </span>
      </h1>

      {/* Accent */}
      <div className="w-20 h-1.5 bg-orange-500 rounded-full mt-6" />

      {/* Description */}
      <p className="text-white/80 text-base sm:text-lg lg:text-xl mt-6 leading-relaxed max-w-2xl">
        {t('Raise issues that matter. Share your concerns, support your community, and help create a better India. Every voice matters.')}
      </p>

      {/* Buttons */}
      <div className="flex flex-wrap gap-4 mt-8">

        <button
          onClick={openSubmitModal}
          className="inline-flex items-center gap-2 bg-orange-500 hover:bg-orange-400 text-[#10243d] font-bold px-6 py-3.5 rounded-xl transition-all duration-300 hover:-translate-y-1 shadow-lg"
        >
          <Send className="w-4 h-4" />
          {t('Raise Your Voice')}
        </button>

        <a
          href="#browse-issues"
         className="inline-flex items-center gap-2 bg-orange-500 hover:bg-orange-400 text-[#10243d] font-bold px-6 py-3.5 rounded-xl transition-all duration-300 hover:-translate-y-1 shadow-lg"
        >
          {t('Explore Issues')}
        </a>

      </div>

    </div>
  </div>
</section>

      {/* Intro Section */}
      <section className="section-padding !pb-10">
        <div className="container-custom">
          <div className="card border-saffron-200 bg-saffron-50">
            <div className="flex flex-col md:flex-row items-start md:items-center gap-6">
              <div className="flex-1">
                <h2 className="text-2xl font-bold text-navy-900 mb-2">{t('Your Voice, Your Power')}</h2>
                <p className="text-navy-600 leading-relaxed">
                  {t('JODO lets signed-in citizens submit and track civic issues. Public issues can be viewed by everyone; private issues are visible only to you and authorized administrators.')}
                </p>
              </div>
              <button
                onClick={openSubmitModal}
                className="btn-primary shrink-0"
              >
                <Send className="w-4 h-4" />
                {t('Submit an Issue')}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Browse Issues */}
      {/* Browse Issues */}
<section
  id="browse-issues"
  className="px-4 sm:px-6 lg:px-8 pb-4"
>
        <div className="container-custom space-y-5">
          <h2 className="section-title text-2xl">{t('Browse Public Issues')}</h2>
          <form onSubmit={handleTrack} className="card !p-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
            <label className="text-sm font-medium text-navy-700">
              {t('Track your issue')}
              <input value={trackQuery} onChange={(event) => setTrackQuery(event.target.value)} placeholder={t('Enter your issue tracking ID')} className="input-field mt-1.5" />
            </label>
            <button type="submit" className="btn-secondary">{t('Look up')}</button>
            {trackMessage && <p role="status" className="sm:col-span-2 text-sm text-navy-500">{trackMessage}</p>}
          </form>
          <div className="max-w-md">
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder="Search issues by title, category, state..."
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-medium text-navy-500">
              {t('State')}
              <select
                value={selectedFilterState}
                onChange={(event) => {
                  setSelectedFilterState(event.target.value);
                  setSelectedFilterDistrict('All');
                }}
                className="input-field mt-1.5 text-sm"
              >
                <option value="All">{t('All states')}</option>
                {states.map((state) => <option key={state.id} value={state.id}>{state.name}</option>)}
              </select>
            </label>
            <label className="text-xs font-medium text-navy-500">
              {t('District')}
              <select
                value={selectedFilterDistrict}
                onChange={(event) => setSelectedFilterDistrict(event.target.value)}
                className="input-field mt-1.5 text-sm"
                disabled={selectedFilterState === 'All'}
              >
                <option value="All">{t('All districts')}</option>
                {filterDistricts.map((district) => <option key={district.id} value={district.id}>{district.name}</option>)}
              </select>
            </label>
          </div>
          <div>
            <p className="text-xs font-medium text-navy-500 mb-2 uppercase tracking-wider">{t('Category')}</p>
            <FilterTabs categories={['All', ...categories]} active={activeCategory} onChange={setActiveCategory} />
          </div>
          <div>
            <p className="text-xs font-medium text-navy-500 mb-2 uppercase tracking-wider">{t('Status')}</p>
            <FilterTabs categories={['All', ...statuses]} active={activeStatus} onChange={setActiveStatus} />
          </div>
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-navy-500">
              {t(filtered.length === 1 ? 'Showing {count} issue' : 'Showing {count} issues', { count: filtered.length })}
            </p>
            <ClearFilters
              visible={filtersActive}
              onClear={() => {
                setSearch('');
                setActiveCategory('All');
                setActiveStatus('All');
                setSelectedFilterState('All');
                setSelectedFilterDistrict('All');
              }}
            />
          </div>
        </div>
      </section>

      {/* Issue List */}
      <section className="section-padding !pt-4">
        <div className="container-custom">
          {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
          {loading ? (
            <p className="py-12 text-center text-navy-600">{t('Loading issues...')}</p>
          ) : filtered.length === 0 ? (
            <EmptyState
              icon="📭"
              title={t('No issues found')}
              message={t('Try changing your filters or search to discover issues.')}
            />
          ) : (
            <div className="space-y-4">
              {filtered.map((issue) => (
                <button
                  key={issue.id}
                  onClick={() => openDetail(issue)}
                  className="card w-full text-left hover:border-saffron-200 cursor-pointer"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-2">
                        <span className="badge-saffron">{t(issue.category)}</span>
                        <StatusBadge status={issue.status} />
                      </div>
                      <h3 className="font-semibold text-navy-900 text-lg">{issue.title}</h3>
                      <p className="text-xs text-navy-400 mt-1">
                        📍 {issue.districtName}, {issue.stateName} ·{' '}
                        {new Date(issue.date).toLocaleDateString(intlLocale, {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </p>
                      <p className="text-sm text-navy-600 mt-2 leading-relaxed line-clamp-2">
                        {issue.description}
                      </p>
                    </div>
                    <div className="flex sm:flex-col items-center sm:items-end gap-4 sm:gap-2 shrink-0">
                      <span className="flex items-center gap-1.5 text-sm text-navy-500">
                        {t('{count} suggestions', { count: issue.suggestions_count || 0 })}
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Submit Issue Modal */}
      <Modal
        isOpen={showSubmitModal}
        onClose={() => {
          setShowSubmitModal(false);
          setSubmitSuccess(false);
          setFormErrors({});
        }}
        title={t('Submit an Issue')}
      >
        {submitSuccess ? (
          <div className="text-center py-8">
            <CheckCircle2 className="w-16 h-16 text-growth-500 mx-auto mb-4" />
            <h3 className="text-xl font-bold text-navy-900 mb-2">{t('Issue Submitted')}</h3>
            <p className="text-navy-500">{t('Your issue has been saved to your account.')}</p>
            <p className="mt-4 rounded-lg bg-navy-50 p-3 text-sm font-semibold text-navy-800">
              {t('Tracking ID:')} <span className="text-saffron-700">{createdIssue?.tracking_id}</span>
            </p>
            <button type="button" onClick={() => setShowSubmitModal(false)} className="btn-secondary mt-5">{t('Close')}</button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Title */}
            <div>
              <label className="block text-sm font-medium text-navy-700 mb-1">{t('Issue Title *')}</label>
              <input
                type="text"
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder={t('Brief title of the issue')}
                className="input-field"
              />
              {formErrors.title && (
                <p className="text-red-500 text-xs mt-1 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" /> {formErrors.title}
                </p>
              )}
            </div>

            {/* Category */}
            <div>
              <label className="block text-sm font-medium text-navy-700 mb-1">{t('Category *')}</label>
              <input
                type="text"
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value)}
                placeholder={t('Enter a category')}
                className="input-field"
              />
              {formErrors.category && (
                <p className="text-red-500 text-xs mt-1 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" /> {formErrors.category}
                </p>
              )}
            </div>

            {/* State & District */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-navy-700 mb-1">{t('State *')}</label>
                <div className="relative">
                  <select
                    value={formState}
                    onChange={(e) => {
                      setFormState(e.target.value);
                      setFormDistrict('');
                    }}
                    className="input-field appearance-none pr-10"
                  >
                    <option value="">{t('Select state')}</option>
                    {states.map((state) => (
                      <option key={state.id} value={state.id}>{state.name}</option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-navy-400 pointer-events-none" />
                </div>
                {formErrors.state && (
                  <p className="text-red-500 text-xs mt-1 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> {formErrors.state}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-navy-700 mb-1">{t('District *')}</label>
                <div className="relative">
                  <select
                    value={formDistrict}
                    onChange={(e) => setFormDistrict(e.target.value)}
                    className="input-field appearance-none pr-10"
                    disabled={!formState}
                  >
                    <option value="">{t('Select district')}</option>
                    {districts.map((district) => (
                      <option key={district.id} value={district.id}>{district.name}</option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-navy-400 pointer-events-none" />
                </div>
                {formErrors.district && (
                  <p className="text-red-500 text-xs mt-1 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> {formErrors.district}
                  </p>
                )}
              </div>
            </div>

            {/* Description */}
            <div>
              <label className="block text-sm font-medium text-navy-700 mb-1">{t('Description *')}</label>
              <textarea
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                rows={4}
                placeholder={t('Describe the issue in detail (at least 20 characters)')}
                className="input-field resize-none"
              />
              {formErrors.description && (
                <p className="text-red-500 text-xs mt-1 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" /> {formErrors.description}
                </p>
              )}
            </div>

            {/* Visibility */}
            <div>
              <label className="block text-sm font-medium text-navy-700 mb-2">{t('Visibility')}</label>
              <div className="flex gap-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="visibility"
                    value="public"
                    checked={formVisibility === 'public'}
                    onChange={(e) => setFormVisibility(e.target.value)}
                    className="accent-saffron-500"
                  />
                  <Eye className="w-4 h-4 text-navy-500" />
                  <span className="text-sm text-navy-700">{t('Public')}</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="visibility"
                    value="private"
                    checked={formVisibility === 'private'}
                    onChange={(e) => setFormVisibility(e.target.value)}
                    className="accent-saffron-500"
                  />
                  <EyeOff className="w-4 h-4 text-navy-500" />
                  <span className="text-sm text-navy-700">{t('Private')}</span>
                </label>
              </div>
            </div>

            {submitError && <p role="alert" className="text-sm text-red-600">{submitError}</p>}
            <button type="submit" disabled={submitting} className="btn-primary w-full disabled:opacity-60">
              <Send className="w-4 h-4" />
              {t('Submit Issue')}
            </button>
          </form>
        )}
      </Modal>

      {/* Issue Detail Modal */}
      <Modal
        isOpen={showDetailModal}
        onClose={() => setShowDetailModal(false)}
        title={selectedIssue?.title || ''}
      >
        {selectedIssue && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <span className="badge-saffron">{t(selectedIssue.category)}</span>
              <StatusBadge status={selectedIssue.status} />
            </div>
            <div className="text-sm text-navy-500">
              📍 {selectedIssue.districtName || selectedIssue.district?.name}, {selectedIssue.stateName || selectedIssue.state?.name} ·{' '}
              {new Date(selectedIssue.created_at || selectedIssue.date).toLocaleDateString(intlLocale, {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </div>
            {(selectedIssue.tracking_id || selectedIssue.trackingId) && (
              <p className="rounded-lg bg-navy-50 p-3 text-sm text-navy-700">
                {t('Tracking ID:')} <span className="font-semibold">{selectedIssue.tracking_id || selectedIssue.trackingId}</span>
              </p>
            )}
            <p className="text-navy-700 leading-relaxed">{selectedIssue.description}</p>
            <div className="border-t border-navy-100 pt-4">
              <h3 className="text-sm font-semibold text-navy-800">{t('Status history')}</h3>
              <ol className="mt-4 space-y-3">
                {(selectedIssue.history || []).map((update, index) => (
                    <li key={`${update.status}-${update.created_at}-${index}`} className="flex gap-3">
                      <span className="mt-0.5 h-3 w-3 shrink-0 rounded-full bg-saffron-500" />
                      <span className="text-sm text-navy-600">
                        <strong>{t(update.status)}</strong>
                        {update.note && <span className="block text-navy-500">{update.note}</span>}
                        <span className="block text-xs text-navy-400">{new Date(update.created_at).toLocaleString(intlLocale)}</span>
                      </span>
                    </li>
                ))}
              </ol>
            </div>
            <div className="border-t border-navy-100 pt-4">
              <h3 className="text-sm font-semibold text-navy-800">
                {t('Suggestions ({count})', { count: selectedIssue.suggestions_count || (selectedIssue.suggestions || []).length })}
              </h3>
              <div className="mt-3 space-y-3">
                {(selectedIssue.suggestions || []).map((item) => (
                  <p key={item.id} className="rounded-lg bg-navy-50 p-3 text-sm text-navy-700">
                    {item.message}
                    <span className="mt-1 block text-xs text-navy-400">
                      {item.is_anonymous ? t('Anonymous') : item.name || t('Citizen')} · {new Date(item.created_at).toLocaleDateString(intlLocale)}
                    </span>
                  </p>
                ))}
              </div>
              {user ? (
                <form onSubmit={handleSuggestion} className="mt-4 space-y-2">
                  <textarea
                    value={suggestion}
                    onChange={(event) => setSuggestion(event.target.value)}
                    rows={3}
                    maxLength={5000}
                    placeholder={t('Share a suggestion')}
                    className="input-field resize-none"
                  />
                  {suggestionError && <p role="alert" className="text-sm text-red-600">{suggestionError}</p>}
                  {suggestionNotice && <p role="status" className="text-sm text-growth-700">{suggestionNotice}</p>}
                  <button type="submit" disabled={submitting || !suggestion.trim()} className="btn-secondary disabled:opacity-60">
                    {t('Submit suggestion')}
                  </button>
                </form>
              ) : (
                <button type="button" onClick={() => navigate('/login', { state: { from: location } })} className="btn-secondary mt-4">
                  {t('Sign in to submit a suggestion')}
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
