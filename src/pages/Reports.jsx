import { useMemo, useState } from 'react';
import { reports, reportCategories, reportTypes } from '../data/reports';
import { PageHeader, FilterTabs, Modal, SearchBar, EmptyState } from '../components/common/index';
import { FileText, ChevronDown, Tag, MapPin, Calendar, Info, Eye, Download } from 'lucide-react';
import { ClearFilters } from '../components/common/index';

export default function Reports() {
  const [activeCategory, setActiveCategory] = useState('All');
  const [activeType, setActiveType] = useState('All');
  const [selectedReport, setSelectedReport] = useState(null);
  const [search, setSearch] = useState('');
  const [selectedState, setSelectedState] = useState('All');
  const [selectedDistrict, setSelectedDistrict] = useState('All');

  const availableStates = useMemo(() => [...new Set(reports.map((report) => report.state).filter(Boolean))].sort(), []);
  const availableDistricts = useMemo(
    () => [...new Set(reports.filter((report) => selectedState === 'All' || report.state === selectedState).map((report) => report.district).filter(Boolean))].sort(),
    [selectedState],
  );
  const filtered = useMemo(() => reports.filter((r) => {
    const catMatch = activeCategory === 'All' || r.category === activeCategory;
    const typeMatch = activeType === 'All' || r.type === activeType;
    const stateMatch = selectedState === 'All' || r.state === selectedState;
    const districtMatch = selectedDistrict === 'All' || r.district === selectedDistrict;
    const searchMatch = `${r.title} ${r.category} ${r.type} ${r.summary} ${r.tags.join(' ')} ${r.state || ''} ${r.district || ''}`.toLowerCase().includes(search.trim().toLowerCase());
    return catMatch && typeMatch && stateMatch && districtMatch && searchMatch;
  }), [activeCategory, activeType, search, selectedDistrict, selectedState]);

  const downloadReport = (report) => {
    const text = [
      report.title,
      `${report.type} · ${report.category} · ${report.scope}`,
      report.date,
      '',
      report.summary,
      '',
      'Source: sample compilation included with the JODO frontend demo. This is not an official publication.',
    ].join('\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `jodo-demo-report-${report.id}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const scopeColor = (scope) => {
    if (scope === 'National') return 'bg-saffron-100 text-saffron-700';
    if (scope === 'State') return 'bg-blue-100 text-blue-700';
    return 'bg-growth-100 text-growth-700';
  };

  return (
    <div className="min-h-screen bg-warm-50">
      <PageHeader
        title="Reports & Insights"
        hindi="रिपोर्ट और विश्लेषण"
        subtitle="Citizen-driven insights and community perspectives on the issues that matter most to India."
      />

      {/* Demo Content Banner */}
      <div className="bg-saffron-50 border-b border-saffron-200">
        <div className="container-custom px-4 sm:px-6 lg:px-8 py-3 flex items-center gap-3">
          <Info className="w-5 h-5 text-saffron-600 flex-shrink-0" />
          <p className="text-sm text-saffron-800">
            <strong>Demo Content:</strong> These are sample reports for demonstration purposes. Actual community-sourced reports will appear here once the platform is live.
          </p>
        </div>
      </div>

      <section className="section-padding">
        <div className="container-custom">
          {/* Filters */}
          <div className="mb-10 space-y-5">
            <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_12rem_12rem]">
              <SearchBar value={search} onChange={setSearch} placeholder="Search reports, topics, or tags..." />
              <select aria-label="Filter reports by state" value={selectedState} onChange={(event) => { setSelectedState(event.target.value); setSelectedDistrict('All'); }} className="input-field">
                <option value="All">All states</option>
                {availableStates.map((state) => <option key={state}>{state}</option>)}
              </select>
              <select aria-label="Filter reports by district" value={selectedDistrict} onChange={(event) => setSelectedDistrict(event.target.value)} className="input-field" disabled={availableDistricts.length === 0}>
                <option value="All">All districts</option>
                {availableDistricts.map((district) => <option key={district}>{district}</option>)}
              </select>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-navy-600 mb-2 uppercase tracking-wider">Category</h3>
              <FilterTabs categories={reportCategories} active={activeCategory} onChange={setActiveCategory} />
            </div>

            <div className="flex items-center gap-4">
              <h3 className="text-sm font-semibold text-navy-600 uppercase tracking-wider whitespace-nowrap">Report Type</h3>
              <div className="relative">
                <select
                  value={activeType}
                  onChange={(e) => setActiveType(e.target.value)}
                  className="input-field !py-2 !text-sm appearance-none pr-9 cursor-pointer max-w-[220px]"
                >
                  {reportTypes.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-navy-400 pointer-events-none" />
              </div>
            </div>
          </div>

          {/* Results count */}
          <div className="mb-6 flex items-center justify-between gap-3">
            <p className="text-sm text-navy-500">
              Showing <strong className="text-navy-700">{filtered.length}</strong> report{filtered.length !== 1 ? 's' : ''}
            </p>
            <ClearFilters
              visible={Boolean(search) || activeCategory !== 'All' || activeType !== 'All' || selectedState !== 'All' || selectedDistrict !== 'All'}
              onClear={() => { setSearch(''); setActiveCategory('All'); setActiveType('All'); setSelectedState('All'); setSelectedDistrict('All'); }}
            />
          </div>

          {/* Report Cards Grid */}
          {filtered.length === 0 ? (
            <EmptyState icon="📄" title="No reports found" message="Try changing your search or filters to see more reports." />
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filtered.map((report) => (
                <div key={report.id} className="card flex flex-col group hover:border-saffron-200">
                  {/* Category & Scope badges */}
                  <div className="flex items-center gap-2 mb-3 flex-wrap">
                    <span className="badge-saffron">{report.category}</span>
                    <span className={`badge ${scopeColor(report.scope)}`}>
                      {report.scope === 'National' && '🇮🇳 '}
                      {report.scope}
                    </span>
                  </div>

                  {/* Title */}
                  <h3 className="font-bold text-navy-900 text-lg leading-snug group-hover:text-saffron-600 transition-colors mb-2">
                    {report.title}
                  </h3>

                  {/* Date */}
                  <div className="flex items-center gap-1.5 text-sm text-navy-400 mb-3">
                    <Calendar className="w-4 h-4" />
                    {new Date(report.date).toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' })}
                  </div>

                  {/* Summary */}
                  <p className="text-sm text-navy-600 leading-relaxed line-clamp-3 flex-1 mb-4">
                    {report.summary}
                  </p>

                  {/* Tags */}
                  <div className="flex flex-wrap gap-1.5 mb-4">
                    {report.tags.map((tag) => (
                      <span key={tag} className="inline-flex items-center gap-1 text-xs bg-navy-50 text-navy-600 px-2.5 py-1 rounded-full">
                        <Tag className="w-3 h-3" />
                        {tag}
                      </span>
                    ))}
                  </div>

                  {/* Type & Action */}
                  <div className="flex items-center justify-between pt-3 border-t border-navy-100">
                    <span className="badge-navy text-xs flex items-center gap-1">
                      <FileText className="w-3 h-3" />
                      {report.type}
                    </span>
                    <div className="flex items-center gap-3">
                      <button type="button" onClick={() => downloadReport(report)} className="inline-flex items-center gap-1 text-sm font-semibold text-navy-600 hover:text-navy-900 cursor-pointer">
                        <Download className="w-4 h-4" /> Download
                      </button>
                      <button
                        onClick={() => setSelectedReport(report)}
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-saffron-600 hover:text-saffron-700 transition-colors cursor-pointer"
                      >
                        <Eye className="w-4 h-4" />
                        Read More
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Report Detail Modal */}
      <Modal
        isOpen={!!selectedReport}
        onClose={() => setSelectedReport(null)}
        title={selectedReport?.title || ''}
      >
        {selectedReport && (
          <div className="space-y-5">
            {/* Demo notice */}
            <div className="bg-saffron-50 border border-saffron-200 rounded-xl p-3 flex items-start gap-2">
              <Info className="w-4 h-4 text-saffron-600 mt-0.5 flex-shrink-0" />
              <p className="text-xs text-saffron-700">This is sample content for demonstration purposes.</p>
            </div>

            {/* Badges */}
            <div className="flex flex-wrap gap-2">
              <span className="badge-saffron">{selectedReport.category}</span>
              <span className={`badge ${scopeColor(selectedReport.scope)}`}>
                {selectedReport.scope}
              </span>
              <span className="badge-navy flex items-center gap-1">
                <FileText className="w-3 h-3" />
                {selectedReport.type}
              </span>
            </div>

            {/* Meta */}
            <div className="flex flex-wrap gap-4 text-sm text-navy-500">
              <span className="flex items-center gap-1.5">
                <Calendar className="w-4 h-4" />
                {new Date(selectedReport.date).toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' })}
              </span>
              {selectedReport.state && (
                <span className="flex items-center gap-1.5">
                  <MapPin className="w-4 h-4" />
                  {selectedReport.district ? `${selectedReport.district}, ` : ''}{selectedReport.state}
                </span>
              )}
            </div>

            {/* Summary */}
            <div>
              <h4 className="font-semibold text-navy-900 mb-2">Summary</h4>
              <p className="text-navy-600 leading-relaxed">{selectedReport.summary}</p>
            </div>

            {/* Tags */}
            <div>
              <h4 className="font-semibold text-navy-900 mb-2">Tags</h4>
              <div className="flex flex-wrap gap-2">
                {selectedReport.tags.map((tag) => (
                  <span key={tag} className="inline-flex items-center gap-1 text-sm bg-navy-50 text-navy-600 px-3 py-1.5 rounded-full">
                    <Tag className="w-3.5 h-3.5" />
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            <div className="bg-navy-50 rounded-xl p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-navy-500">Source</p>
              <p className="text-navy-600 text-sm mt-1">Sample compilation included with the JODO frontend demo. Not an official publication or verified research file.</p>
            </div>
            <button type="button" onClick={() => downloadReport(selectedReport)} className="btn-secondary w-full">
              <Download className="w-4 h-4" /> Download demo summary
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}
