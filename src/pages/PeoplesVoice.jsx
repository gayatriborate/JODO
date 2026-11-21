import { useState, useMemo } from 'react';
import { ThumbsUp, MessageCircle, Send, Upload, Eye, EyeOff, ChevronDown, AlertCircle, CheckCircle2 } from 'lucide-react';
import { PageHeader, SearchBar, FilterTabs, StatusBadge, Modal, EmptyState, ClearFilters } from '../components/common/index';
import { issues, issueCategories, issueStatuses } from '../data/issues';
import { indianStates } from '../data/india';

export default function PeoplesVoice() {
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [activeStatus, setActiveStatus] = useState('All');
  const [selectedFilterState, setSelectedFilterState] = useState('All');
  const [selectedFilterDistrict, setSelectedFilterDistrict] = useState('All');
  const [userIssues, setUserIssues] = useState([]);
  const [attachment, setAttachment] = useState(null);
  const [trackingId, setTrackingId] = useState('');
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedIssue, setSelectedIssue] = useState(null);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [trackQuery, setTrackQuery] = useState('');
  const [trackMessage, setTrackMessage] = useState('');

  // Form state
  const [formTitle, setFormTitle] = useState('');
  const [formCategory, setFormCategory] = useState('');
  const [formState, setFormState] = useState('');
  const [formDistrict, setFormDistrict] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formVisibility, setFormVisibility] = useState('Public');
  const [formErrors, setFormErrors] = useState({});

  const selectedStateObj = indianStates.find((s) => s.name === formState);
  const districts = selectedStateObj ? selectedStateObj.districts : [];
  const filterStateObj = indianStates.find((s) => s.name === selectedFilterState);
  const filterDistricts = filterStateObj ? filterStateObj.districts : [];
  const allIssues = useMemo(() => [...userIssues, ...issues], [userIssues]);

  const filtered = useMemo(() => {
    return allIssues.filter((issue) => {
      const matchCategory = activeCategory === 'All' || issue.category === activeCategory;
      const matchStatus = activeStatus === 'All' || issue.status === activeStatus;
      const matchState = selectedFilterState === 'All' || issue.state === selectedFilterState;
      const matchDistrict = selectedFilterDistrict === 'All' || issue.district === selectedFilterDistrict;
      const matchSearch =
        !search ||
        issue.title.toLowerCase().includes(search.toLowerCase()) ||
        issue.description.toLowerCase().includes(search.toLowerCase()) ||
        issue.category.toLowerCase().includes(search.toLowerCase()) ||
        issue.state.toLowerCase().includes(search.toLowerCase()) ||
        issue.district.toLowerCase().includes(search.toLowerCase());
      return matchCategory && matchStatus && matchState && matchDistrict && matchSearch;
    });
  }, [allIssues, search, activeCategory, activeStatus, selectedFilterState, selectedFilterDistrict]);

  const validate = () => {
    const errs = {};
    if (!formTitle.trim()) errs.title = 'Title is required';
    if (!formCategory) errs.category = 'Please select a category';
    if (!formState) errs.state = 'Please select a state';
    if (!formDistrict) errs.district = 'Please select a district';
    if (!formDescription.trim()) errs.description = 'Description is required';
    if (formDescription.trim().length > 0 && formDescription.trim().length < 20)
      errs.description = 'Description must be at least 20 characters';
    if (attachment && attachment.size > 5 * 1024 * 1024)
      errs.attachment = 'File size must be 5MB or less';
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;
    const newTrackingId = `JODO-${Date.now().toString(36).toUpperCase()}`;
    setTrackingId(newTrackingId);
    setUserIssues((current) => [{
      id: newTrackingId,
      trackingId: newTrackingId,
      title: formTitle.trim(),
      category: formCategory,
      state: formState,
      district: formDistrict,
      description: formDescription.trim(),
      status: 'Submitted',
      date: new Date().toLocaleDateString('en-CA'),
      upvotes: 0,
      comments: 0,
      visibility: formVisibility,
      attachmentName: attachment?.name || '',
    }, ...current]);
    setSubmitSuccess(true);
    setFormTitle('');
    setFormCategory('');
    setFormState('');
    setFormDistrict('');
    setFormDescription('');
    setFormVisibility('Public');
    setAttachment(null);
    setFormErrors({});
  };

  const openDetail = (issue) => {
    setSelectedIssue(issue);
    setShowDetailModal(true);
  };

  const handleTrack = (event) => {
    event.preventDefault();
    const found = allIssues.find((issue) => String(issue.trackingId || '').toLowerCase() === trackQuery.trim().toLowerCase());
    if (found) {
      setTrackMessage('');
      openDetail(found);
    } else {
      setTrackMessage('No issue in this session uses that tracking ID. Sample catalog issues do not have tracking IDs.');
    }
  };

  const filtersActive = Boolean(search) || activeCategory !== 'All' || activeStatus !== 'All' || selectedFilterState !== 'All' || selectedFilterDistrict !== 'All';

  return (
    <div className="min-h-screen bg-warm-50">
      <PageHeader
        title="People's Voice"
        hindi="जनता की आवाज़"
        subtitle="Raise issues that matter. Every voice counts in building a better India."
      />

      {/* Intro Section */}
      <section className="section-padding !pb-10">
        <div className="container-custom">
          <div className="card bg-gradient-to-r from-saffron-50 to-growth-50 border-saffron-200">
            <div className="flex flex-col md:flex-row items-start md:items-center gap-6">
              <div className="flex-1">
                <h2 className="text-2xl font-bold text-navy-900 mb-2">Your Voice, Your Power</h2>
                <p className="text-navy-600 leading-relaxed">
                  JODO empowers every citizen to report local issues, support community concerns,
                  and hold governance accountable. Submit issues anonymously or publicly — every
                  report makes a difference. Together we can drive real change.
                </p>
                <p className="text-xs text-navy-400 mt-2 italic">
                  📌 This is a demo platform. All data shown is for demonstration purposes only.
                  Submissions stay in this page session and are not sent to government authorities.
                </p>
              </div>
              <button
                onClick={() => {
                  setSubmitSuccess(false);
                  setShowSubmitModal(true);
                }}
                className="btn-primary shrink-0"
              >
                <Send className="w-4 h-4" />
                Submit an Issue
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Browse Issues */}
      <section className="px-4 sm:px-6 lg:px-8 pb-4">
        <div className="container-custom space-y-5">
          <h2 className="section-title text-2xl">Browse Issues</h2>
          <form onSubmit={handleTrack} className="card !p-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
            <label className="text-sm font-medium text-navy-700">
              Track a demo submission
              <input value={trackQuery} onChange={(event) => setTrackQuery(event.target.value)} placeholder="Enter a JODO tracking ID" className="input-field mt-1.5" />
            </label>
            <button type="submit" className="btn-secondary">Look up</button>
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
              State
              <select
                value={selectedFilterState}
                onChange={(event) => {
                  setSelectedFilterState(event.target.value);
                  setSelectedFilterDistrict('All');
                }}
                className="input-field mt-1.5 text-sm"
              >
                <option value="All">All states</option>
                {indianStates.map((state) => <option key={state.name}>{state.name}</option>)}
              </select>
            </label>
            <label className="text-xs font-medium text-navy-500">
              District
              <select
                value={selectedFilterDistrict}
                onChange={(event) => setSelectedFilterDistrict(event.target.value)}
                className="input-field mt-1.5 text-sm"
                disabled={selectedFilterState === 'All'}
              >
                <option value="All">All districts</option>
                {filterDistricts.map((district) => <option key={district}>{district}</option>)}
              </select>
            </label>
          </div>
          <div>
            <p className="text-xs font-medium text-navy-500 mb-2 uppercase tracking-wider">Category</p>
            <FilterTabs categories={issueCategories} active={activeCategory} onChange={setActiveCategory} />
          </div>
          <div>
            <p className="text-xs font-medium text-navy-500 mb-2 uppercase tracking-wider">Status</p>
            <FilterTabs categories={issueStatuses} active={activeStatus} onChange={setActiveStatus} />
          </div>
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-navy-500">
              Showing <span className="font-semibold text-navy-700">{filtered.length}</span>{' '}
              {filtered.length === 1 ? 'issue' : 'issues'}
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
          {filtered.length === 0 ? (
            <EmptyState
              icon="📭"
              title="No issues found"
              message="Try changing your filters or search to discover issues."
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
                        <span className="badge-saffron">{issue.category}</span>
                        <StatusBadge status={issue.status} />
                      </div>
                      <h3 className="font-semibold text-navy-900 text-lg">{issue.title}</h3>
                      <p className="text-xs text-navy-400 mt-1">
                        📍 {issue.district}, {issue.state} ·{' '}
                        {new Date(issue.date).toLocaleDateString('en-IN', {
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
                        <ThumbsUp className="w-4 h-4" />
                        {issue.upvotes}
                      </span>
                      <span className="flex items-center gap-1.5 text-sm text-navy-500">
                        <MessageCircle className="w-4 h-4" />
                        {issue.comments}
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
        title="Submit an Issue"
      >
        {submitSuccess ? (
          <div className="text-center py-8">
            <CheckCircle2 className="w-16 h-16 text-growth-500 mx-auto mb-4" />
            <h3 className="text-xl font-bold text-navy-900 mb-2">Demo Submission Saved</h3>
            <p className="text-navy-500">This issue is saved in the current page session only and has not been sent to an authority.</p>
            <p className="mt-4 rounded-lg bg-navy-50 p-3 text-sm font-semibold text-navy-800">
              Demo tracking ID: <span className="text-saffron-700">{trackingId}</span>
            </p>
            <button type="button" onClick={() => setShowSubmitModal(false)} className="btn-secondary mt-5">Close</button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Title */}
            <div>
              <label className="block text-sm font-medium text-navy-700 mb-1">Issue Title *</label>
              <input
                type="text"
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="Brief title of the issue"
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
              <label className="block text-sm font-medium text-navy-700 mb-1">Category *</label>
              <div className="relative">
                <select
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value)}
                  className="input-field appearance-none pr-10"
                >
                  <option value="">Select category</option>
                  {issueCategories.filter((c) => c !== 'All').map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-navy-400 pointer-events-none" />
              </div>
              {formErrors.category && (
                <p className="text-red-500 text-xs mt-1 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" /> {formErrors.category}
                </p>
              )}
            </div>

            {/* State & District */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-navy-700 mb-1">State *</label>
                <div className="relative">
                  <select
                    value={formState}
                    onChange={(e) => {
                      setFormState(e.target.value);
                      setFormDistrict('');
                    }}
                    className="input-field appearance-none pr-10"
                  >
                    <option value="">Select state</option>
                    {indianStates.map((s) => (
                      <option key={s.name} value={s.name}>{s.name}</option>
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
                <label className="block text-sm font-medium text-navy-700 mb-1">District *</label>
                <div className="relative">
                  <select
                    value={formDistrict}
                    onChange={(e) => setFormDistrict(e.target.value)}
                    className="input-field appearance-none pr-10"
                    disabled={!formState}
                  >
                    <option value="">Select district</option>
                    {districts.map((d) => (
                      <option key={d} value={d}>{d}</option>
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
              <label className="block text-sm font-medium text-navy-700 mb-1">Description *</label>
              <textarea
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                rows={4}
                placeholder="Describe the issue in detail (at least 20 characters)"
                className="input-field resize-none"
              />
              {formErrors.description && (
                <p className="text-red-500 text-xs mt-1 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" /> {formErrors.description}
                </p>
              )}
            </div>

            {/* Upload */}
            <div>
              <label className="block text-sm font-medium text-navy-700 mb-1">Upload Image (optional)</label>
              <label className="block border-2 border-dashed border-navy-200 rounded-xl p-6 text-center hover:border-saffron-300 transition-colors cursor-pointer">
                <Upload className="w-8 h-8 text-navy-300 mx-auto mb-2" />
                <span className="text-sm text-navy-500">{attachment ? attachment.name : 'Choose an image or document'}</span>
                <input
                  type="file"
                  accept="image/*,.pdf,.doc,.docx"
                  onChange={(event) => setAttachment(event.target.files?.[0] || null)}
                  className="sr-only"
                />
                <span className="block text-xs text-navy-400 mt-1">Images or documents up to 5MB</span>
              </label>
              {formErrors.attachment && <p className="text-red-500 text-xs mt-1">{formErrors.attachment}</p>}
            </div>

            {/* Visibility */}
            <div>
              <label className="block text-sm font-medium text-navy-700 mb-2">Visibility</label>
              <div className="flex gap-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="visibility"
                    value="Public"
                    checked={formVisibility === 'Public'}
                    onChange={(e) => setFormVisibility(e.target.value)}
                    className="accent-saffron-500"
                  />
                  <Eye className="w-4 h-4 text-navy-500" />
                  <span className="text-sm text-navy-700">Public</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="visibility"
                    value="Anonymous"
                    checked={formVisibility === 'Anonymous'}
                    onChange={(e) => setFormVisibility(e.target.value)}
                    className="accent-saffron-500"
                  />
                  <EyeOff className="w-4 h-4 text-navy-500" />
                  <span className="text-sm text-navy-700">Anonymous</span>
                </label>
              </div>
            </div>

            <button type="submit" className="btn-primary w-full">
              <Send className="w-4 h-4" />
              Submit Issue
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
              <span className="badge-saffron">{selectedIssue.category}</span>
              <StatusBadge status={selectedIssue.status} />
            </div>
            <div className="text-sm text-navy-500">
              📍 {selectedIssue.district}, {selectedIssue.state} ·{' '}
              {new Date(selectedIssue.date).toLocaleDateString('en-IN', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </div>
            {selectedIssue.trackingId && (
              <p className="rounded-lg bg-navy-50 p-3 text-sm text-navy-700">
                Demo tracking ID: <span className="font-semibold">{selectedIssue.trackingId}</span>
              </p>
            )}
            <p className="text-navy-700 leading-relaxed">{selectedIssue.description}</p>
            <div className="flex items-center gap-6 pt-4 border-t border-navy-100">
              <span className="flex items-center gap-1.5 text-sm font-medium text-navy-600">
                <ThumbsUp className="w-4 h-4 text-saffron-500" />
                {selectedIssue.upvotes} upvotes
              </span>
              <span className="flex items-center gap-1.5 text-sm font-medium text-navy-600">
                <MessageCircle className="w-4 h-4 text-navy-400" />
                {selectedIssue.comments} comments
              </span>
            </div>
            <div className="border-t border-navy-100 pt-4">
              <h3 className="text-sm font-semibold text-navy-800">Example status stages</h3>
              <ol className="mt-4 space-y-3">
                {issueStatuses.filter((status) => status !== 'All').map((status, index, list) => {
                  const currentIndex = list.indexOf(selectedIssue.status);
                  const reached = currentIndex >= index;
                  return (
                    <li key={status} className="flex gap-3">
                      <span className={`mt-0.5 h-3 w-3 shrink-0 rounded-full ${reached ? 'bg-saffron-500' : 'bg-navy-200'}`} />
                      <span className={`text-sm ${selectedIssue.status === status ? 'font-semibold text-saffron-800' : 'text-navy-500'}`}>{status}</span>
                    </li>
                  );
                })}
              </ol>
            </div>
            <p className="text-xs text-navy-400 italic">
              📌 Sample workflow only. This demo does not forward issues to public authorities; displayed comment totals do not include live comments.
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
