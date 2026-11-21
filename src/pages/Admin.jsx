import { useMemo, useState } from 'react';
import { BarChart3, CalendarDays, CheckCircle2, FileText, LayoutDashboard, Plus, Search, ShieldCheck, Users } from 'lucide-react';
import { EmptyState, Modal, PageHeader } from '../components/common';
import { communities as communityCatalog } from '../data/communities';
import { events as eventCatalog } from '../data/events';
import { issues as issueCatalog } from '../data/issues';
import { reports as reportCatalog } from '../data/reports';
import { leadershipEntries } from '../data/leadership';

const initialUsers = [
  { id: 'user-1', name: 'Aarav Sharma', email: 'aarav@example.test', location: 'Jaipur, Rajasthan', status: 'Active', verified: true },
  { id: 'user-2', name: 'Meera Das', email: 'meera@example.test', location: 'Patna, Bihar', status: 'Pending', verified: false },
  { id: 'user-3', name: 'Kabir Khan', email: 'kabir@example.test', location: 'Pune, Maharashtra', status: 'Active', verified: false },
  { id: 'user-4', name: 'Ananya Rao', email: 'ananya@example.test', location: 'Mysuru, Karnataka', status: 'Active', verified: true },
  { id: 'user-5', name: 'Sample Member', email: 'member@example.test', location: 'Kochi, Kerala', status: 'Pending', verified: false },
  { id: 'user-6', name: 'Dev Patel', email: 'dev@example.test', location: 'Surat, Gujarat', status: 'Active', verified: false },
  { id: 'user-7', name: 'Riya Sen', email: 'riya@example.test', location: 'Kolkata, West Bengal', status: 'Active', verified: true },
];

const sections = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'users', label: 'Users', icon: Users },
  { id: 'communities', label: 'Communities', icon: Users },
  { id: 'issues', label: 'Issues', icon: ShieldCheck },
  { id: 'events', label: 'Events', icon: CalendarDays },
  { id: 'content', label: 'Content', icon: FileText },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
];

const statusOptions = ['Active', 'Pending', 'Under Review', 'In Progress', 'Resolved', 'Closed', 'Published', 'Unpublished'];

function getRecordTitle(record, section) {
  if (section === 'users') return record.name;
  return record.title || record.name || 'Untitled';
}

export default function Admin() {
  const [activeSection, setActiveSection] = useState('overview');
  const [users, setUsers] = useState(initialUsers);
  const [communities, setCommunities] = useState(() => communityCatalog.map((item) => ({ ...item, status: 'Active' })));
  const [issues, setIssues] = useState(() => issueCatalog.map((item) => ({ ...item })));
  const [events, setEvents] = useState(() => eventCatalog.map((item) => ({ ...item, status: 'Published' })));
  const [content, setContent] = useState(() => [
    ...reportCatalog.map((item) => ({ ...item, status: 'Published' })),
    ...leadershipEntries.map((item) => ({
      ...item,
      id: `leadership-${item.id}`,
      category: item.type,
      status: 'Published',
    })),
  ]);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [page, setPage] = useState(1);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ title: '', category: '', location: '', description: '' });
  const pageSize = 6;

  const records = activeSection === 'users' ? users
    : activeSection === 'communities' ? communities
      : activeSection === 'issues' ? issues
        : activeSection === 'events' ? events
          : content;

  const filteredRecords = useMemo(() => records.filter((record) => {
    const text = `${getRecordTitle(record, activeSection)} ${record.category || ''} ${record.state || ''} ${record.location || ''} ${record.status || ''}`.toLowerCase();
    const category = record.category || record.type || '';
    return text.includes(query.trim().toLowerCase())
      && (statusFilter === 'All' || record.status === statusFilter)
      && (categoryFilter === 'All' || category === categoryFilter);
  }), [records, query, statusFilter, categoryFilter, activeSection]);
  const categories = useMemo(() => [...new Set(records.map((record) => record.category || record.type).filter(Boolean))].sort(), [records]);

  const pageCount = Math.max(1, Math.ceil(filteredRecords.length / pageSize));
  const visibleRecords = filteredRecords.slice((page - 1) * pageSize, page * pageSize);

  const openNewEntry = () => {
    setEditingId(null);
    setForm({ title: '', category: '', location: '', description: '' });
    setEditorOpen(true);
  };

  const openEditEntry = (record) => {
    setEditingId(record.id);
    setForm({
      title: getRecordTitle(record, activeSection),
      category: record.category || '',
      location: record.location || [record.district, record.state].filter(Boolean).join(', '),
      description: record.description || record.summary || '',
    });
    setEditorOpen(true);
  };

  const saveEntry = (event) => {
    event.preventDefault();
    const id = editingId || `${activeSection}-${Date.now()}`;
    const entry = {
      id,
      title: form.title.trim(),
      name: form.title.trim(),
      category: form.category.trim() || 'General',
      description: form.description.trim(),
      summary: form.description.trim(),
      location: form.location.trim(),
      state: form.location.trim(),
      status: activeSection === 'users' ? 'Pending' : activeSection === 'content' || activeSection === 'events' ? 'Unpublished' : 'Active',
      verified: false,
    };

    const updateList = (setter, extra = {}) => setter((current) => editingId
      ? current.map((item) => item.id === editingId ? { ...item, ...entry, ...extra } : item)
      : [{ ...entry, ...extra }, ...current]);

    if (activeSection === 'users') updateList(setUsers, { email: 'sample@jodo.demo' });
    else if (activeSection === 'communities') updateList(setCommunities, { hindi: 'नई समुदाय', icon: '🌱', members: 0, featured: false });
    else if (activeSection === 'issues') updateList(setIssues, { district: form.location.trim(), date: new Date().toISOString().slice(0, 10), upvotes: 0, comments: 0 });
    else if (activeSection === 'events') updateList(setEvents, { hindi: 'डेमो कार्यक्रम', date: new Date().toISOString().slice(0, 10), time: 'To be announced', attendees: 0, community: 'JODO Demo' });
    else updateList(setContent, { type: 'Policy Brief', scope: 'National', date: new Date().toISOString().slice(0, 10), tags: [] });

    setEditorOpen(false);
    setPage(1);
  };

  const updateStatus = (id, value) => {
    const setter = activeSection === 'users' ? setUsers
      : activeSection === 'communities' ? setCommunities
        : activeSection === 'issues' ? setIssues
          : activeSection === 'events' ? setEvents
            : setContent;
    setter((current) => current.map((record) => record.id === id ? { ...record, status: value } : record));
  };

  const updateVerified = (id) => {
    setUsers((current) => current.map((user) => user.id === id ? { ...user, verified: !user.verified } : user));
  };

  const categoryCounts = useMemo(() => {
    const counts = issues.reduce((accumulator, issue) => {
      accumulator[issue.category] = (accumulator[issue.category] || 0) + 1;
      return accumulator;
    }, {});
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [issues]);

  const title = sections.find((section) => section.id === activeSection)?.label || 'Overview';

  return (
    <div className="min-h-screen bg-warm-50">
      <PageHeader
        title="JODO Admin Demo"
        hindi="प्रशासन डेमो"
        subtitle="Frontend-only management screens with sample data. No roles, permissions, or changes are connected to a server."
      />
      <section className="section-padding !pt-8">
        <div className="container-custom">
          <div className="mb-6 rounded-xl border border-saffron-200 bg-saffron-50 px-4 py-3 text-sm text-saffron-800">
            Demo workspace only — edits are held in page state and reset when this page reloads.
          </div>
          <nav aria-label="Admin sections" className="mb-8 flex gap-2 overflow-x-auto pb-2">
            {sections.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setActiveSection(id);
                  setPage(1);
                  setQuery('');
                  setStatusFilter('All');
                  setCategoryFilter('All');
                }}
                aria-current={activeSection === id ? 'page' : undefined}
                className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
                  activeSection === id ? 'bg-navy-900 text-white' : 'bg-white text-navy-600 hover:bg-navy-100'
                }`}
              >
                <Icon className="h-4 w-4" /> {label}
              </button>
            ))}
          </nav>

          {activeSection === 'overview' ? (
            <Overview users={users} communities={communities} issues={issues} events={events} onNavigate={setActiveSection} />
          ) : activeSection === 'analytics' ? (
            <Analytics categoryCounts={categoryCounts} issues={issues} events={events} communities={communities} />
          ) : (
            <section>
              <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h2 className="text-2xl font-bold text-navy-900">{title} Management</h2>
                  <p className="mt-1 text-sm text-navy-500">{filteredRecords.length} demo records</p>
                </div>
                <button type="button" onClick={openNewEntry} className="btn-primary self-start sm:self-auto">
                  <Plus className="h-4 w-4" /> Add demo {activeSection === 'content' ? 'content' : activeSection.slice(0, -1)}
                </button>
              </div>

              <div className="mb-5 grid gap-3 md:grid-cols-[minmax(0,1fr)_12rem_12rem]">
                <label className="relative block">
                  <span className="sr-only">Search {title.toLowerCase()}</span>
                  <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-400" />
                  <input
                    type="search"
                    value={query}
                    onChange={(event) => { setQuery(event.target.value); setPage(1); }}
                    placeholder={`Search ${title.toLowerCase()}...`}
                    className="input-field !pl-10"
                  />
                </label>
                <label>
                  <span className="sr-only">Filter by status</span>
                  <select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }} className="input-field">
                    <option value="All">All statuses</option>
                    {statusOptions.map((status) => <option key={status}>{status}</option>)}
                  </select>
                </label>
                <label>
                  <span className="sr-only">Filter by category</span>
                  <select value={categoryFilter} onChange={(event) => { setCategoryFilter(event.target.value); setPage(1); }} className="input-field">
                    <option value="All">All categories</option>
                    {categories.map((category) => <option key={category}>{category}</option>)}
                  </select>
                </label>
              </div>

              {visibleRecords.length === 0 ? (
                <EmptyState icon="🔎" title={`No ${title.toLowerCase()} found`} message="Try a different search or status filter." />
              ) : (
                <div className="overflow-hidden rounded-2xl border border-navy-100 bg-white">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[720px] text-left text-sm">
                      <thead className="bg-navy-50 text-xs uppercase tracking-wide text-navy-500">
                        <tr>
                          <th className="px-5 py-3">Name / Title</th>
                          <th className="px-5 py-3">Category / Location</th>
                          <th className="px-5 py-3">Status</th>
                          {activeSection === 'users' && <th className="px-5 py-3">Verification</th>}
                          <th className="px-5 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-navy-100">
                        {visibleRecords.map((record) => (
                          <tr key={record.id} className="align-top">
                            <td className="px-5 py-4 font-semibold text-navy-800">{getRecordTitle(record, activeSection)}</td>
                            <td className="px-5 py-4 text-navy-500">
                              {record.category || record.email || '—'}
                              {(record.location || record.state) && <span className="block text-xs text-navy-400">{record.location || record.state}</span>}
                            </td>
                            <td className="px-5 py-4">
                              <select
                                aria-label={`Set status for ${getRecordTitle(record, activeSection)}`}
                                value={record.status || 'Active'}
                                onChange={(event) => updateStatus(record.id, event.target.value)}
                                className="rounded-lg border border-navy-200 bg-white px-2 py-1.5 text-xs text-navy-700"
                              >
                                {statusOptions.map((status) => <option key={status}>{status}</option>)}
                              </select>
                            </td>
                            {activeSection === 'users' && (
                              <td className="px-5 py-4">
                                <button type="button" onClick={() => updateVerified(record.id)} className="inline-flex items-center gap-1 text-xs font-medium text-navy-600 hover:text-growth-700">
                                  <CheckCircle2 className={`h-4 w-4 ${record.verified ? 'text-growth-600' : 'text-navy-300'}`} />
                                  {record.verified ? 'Verified' : 'Mark verified'}
                                </button>
                              </td>
                            )}
                            <td className="px-5 py-4 text-right">
                              <button type="button" onClick={() => openEditEntry(record)} className="text-sm font-semibold text-saffron-700 hover:text-saffron-800">Edit</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="flex items-center justify-between border-t border-navy-100 px-5 py-3 text-sm">
                    <span className="text-navy-500">Page {page} of {pageCount}</span>
                    <div className="flex gap-2">
                      <button type="button" disabled={page === 1} onClick={() => setPage((current) => current - 1)} className="btn-secondary !px-3 !py-1.5 text-xs disabled:opacity-40">Previous</button>
                      <button type="button" disabled={page >= pageCount} onClick={() => setPage((current) => current + 1)} className="btn-secondary !px-3 !py-1.5 text-xs disabled:opacity-40">Next</button>
                    </div>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      </section>

      <Modal isOpen={editorOpen} onClose={() => setEditorOpen(false)} title={`${editingId ? 'Edit' : 'Add'} demo ${activeSection === 'content' ? 'content' : activeSection.slice(0, -1)}`}>
        <form onSubmit={saveEntry} className="space-y-4">
          <label className="block text-sm font-medium text-navy-700">
            {activeSection === 'users' ? 'Name' : 'Title'}
            <input required value={form.title} onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} className="input-field mt-1.5" />
          </label>
          <label className="block text-sm font-medium text-navy-700">
            Category
            <input value={form.category} onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))} className="input-field mt-1.5" />
          </label>
          <label className="block text-sm font-medium text-navy-700">
            {activeSection === 'users' ? 'Location' : 'Location / State'}
            <input value={form.location} onChange={(event) => setForm((current) => ({ ...current, location: event.target.value }))} className="input-field mt-1.5" />
          </label>
          {activeSection !== 'users' && (
            <label className="block text-sm font-medium text-navy-700">
              Description / Summary
              <textarea rows={4} value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} className="input-field mt-1.5 resize-y" />
            </label>
          )}
          <p className="text-xs text-navy-400">This entry is a local demo and is not published or saved to a server.</p>
          <button type="submit" className="btn-primary w-full">Save demo entry</button>
        </form>
      </Modal>
    </div>
  );
}

function Overview({ users, communities, issues, events, onNavigate }) {
  const resolvedIssues = issues.filter((issue) => issue.status === 'Resolved').length;
  const stats = [
    { label: 'Sample Users', value: users.length, icon: Users },
    { label: 'Communities', value: communities.length, icon: Users },
    { label: 'Issues Submitted', value: issues.length, icon: ShieldCheck },
    { label: 'Issues Resolved', value: resolvedIssues, icon: CheckCircle2 },
    { label: 'Events', value: events.length, icon: CalendarDays },
  ];

  return (
    <div>
      <h2 className="mb-5 text-2xl font-bold text-navy-900">Overview</h2>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {stats.map(({ label, value, icon: Icon }) => (
          <div key={label} className="card !p-5">
            <Icon className="mb-3 h-5 w-5 text-saffron-600" />
            <p className="text-2xl font-bold text-navy-900">{value.toLocaleString('en-IN')}</p>
            <p className="mt-1 text-sm text-navy-500">{label}</p>
          </div>
        ))}
      </div>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {[
          ['Review reported issues', 'issues'],
          ['Manage communities', 'communities'],
          ['Manage events', 'events'],
          ['Review content', 'content'],
        ].map(([label, section]) => (
          <button key={section} type="button" onClick={() => onNavigate(section)} className="card flex items-center justify-between text-left font-semibold text-navy-800 hover:border-saffron-300">
            {label}<span aria-hidden="true" className="text-saffron-600">→</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function Analytics({ categoryCounts, issues, events, communities }) {
  const maximum = Math.max(1, ...categoryCounts.map(([, count]) => count));
  const stateCounts = Object.entries(issues.reduce((counts, issue) => {
    counts[issue.state] = (counts[issue.state] || 0) + 1;
    return counts;
  }, {})).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const stateMaximum = Math.max(1, ...stateCounts.map(([, count]) => count));
  return (
    <section>
      <h2 className="mb-2 text-2xl font-bold text-navy-900">Analytics</h2>
      <p className="mb-6 text-sm text-navy-500">All values below summarize sample records included with the frontend.</p>
      <div className="mb-6 grid gap-4 sm:grid-cols-2">
        <div className="card"><p className="text-sm text-navy-500">Sample event registrations</p><p className="mt-2 text-3xl font-bold text-navy-900">{events.reduce((sum, event) => sum + (event.attendees || 0), 0).toLocaleString('en-IN')}</p></div>
        <div className="card"><p className="text-sm text-navy-500">Issue categories represented</p><p className="mt-2 text-3xl font-bold text-navy-900">{categoryCounts.length}</p><p className="mt-1 text-xs text-navy-400">Across {issues.length} sample issues</p></div>
        <div className="card"><p className="text-sm text-navy-500">Illustrative member totals</p><p className="mt-2 text-3xl font-bold text-navy-900">{communities.reduce((sum, community) => sum + (community.members || 0), 0).toLocaleString('en-IN')}</p><p className="mt-1 text-xs text-navy-400">Displayed sample values only</p></div>
      </div>
      <div className="card mt-6">
        <h3 className="mb-5 font-bold text-navy-900">Sample issues by state</h3>
        <div className="space-y-4">
          {stateCounts.map(([state, count]) => (
            <div key={state}>
              <div className="mb-1 flex justify-between text-sm"><span className="text-navy-700">{state}</span><span className="font-semibold text-navy-600">{count}</span></div>
              <div className="h-2 overflow-hidden rounded-full bg-navy-100"><div className="h-full rounded-full bg-growth-500" style={{ width: `${(count / stateMaximum) * 100}%` }} /></div>
            </div>
          ))}
        </div>
      </div>
      <div className="card">
        <h3 className="mb-5 font-bold text-navy-900">Sample issues by category</h3>
        <div className="space-y-4">
          {categoryCounts.map(([category, count]) => (
            <div key={category}>
              <div className="mb-1 flex justify-between text-sm"><span className="text-navy-700">{category}</span><span className="font-semibold text-navy-600">{count}</span></div>
              <div className="h-2 overflow-hidden rounded-full bg-navy-100"><div className="h-full rounded-full bg-saffron-500" style={{ width: `${(count / maximum) * 100}%` }} /></div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
