import { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, Calendar, FileText, Search, UserRound } from 'lucide-react';
import { PageHeader, Modal, EmptyState, ClearFilters } from '../components/common';
import { leadershipEntries } from '../data/leadership';

const contentTypes = ['All', 'Profile', 'Article', 'Policy Idea', 'Speech', 'Interview', 'Public Statement', 'Document'];

export default function LeadershipIdeas() {
  const [query, setQuery] = useState('');
  const [activeType, setActiveType] = useState('All');
  const [selectedEntry, setSelectedEntry] = useState(null);

  const filteredEntries = useMemo(() => leadershipEntries.filter((entry) => {
    const matchesType = activeType === 'All' || entry.type === activeType;
    const searchText = `${entry.title} ${entry.author} ${entry.summary} ${entry.type}`.toLowerCase();
    return matchesType && searchText.includes(query.trim().toLowerCase());
  }), [activeType, query]);

  return (
    <div className="min-h-screen bg-warm-50">
      <PageHeader
        title="Public Leadership & Ideas"
        hindi="सार्वजनिक नेतृत्व और विचार"
        subtitle="Explore public profiles, perspectives, and ideas. Entries in this preview are clearly identified as illustrative demo content."
      />

      <section className="section-padding">
        <div className="container-custom">
          <div className="card mb-8 border-saffron-200 bg-saffron-50">
            <p className="text-sm leading-relaxed text-navy-700">
              <strong>Demo content notice:</strong> The profiles and entries below are fictional examples for interface demonstration only. They do not represent real people, public statements, official affiliations, or verified policy positions.
            </p>
          </div>

          <div className="mb-8 grid gap-4 md:grid-cols-[minmax(0,1fr)_16rem]">
            <label className="relative block">
              <span className="sr-only">Search leadership and ideas</span>
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-400" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search profiles, articles, and ideas..."
                className="input-field !pl-10"
              />
            </label>
            <label>
              <span className="sr-only">Filter by content type</span>
              <select
                value={activeType}
                onChange={(event) => setActiveType(event.target.value)}
                className="input-field"
              >
                {contentTypes.map((type) => <option key={type}>{type}</option>)}
              </select>
            </label>
          <div className="mt-3 flex justify-end">
            <ClearFilters visible={Boolean(query) || activeType !== 'All'} onClear={() => { setQuery(''); setActiveType('All'); }} />
          </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredEntries.map((entry) => (
              <article key={entry.id} className="card flex flex-col">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <span className="badge-saffron">{entry.type}</span>
                  <span className="text-xs text-navy-400">Illustrative</span>
                </div>
                <h2 className="text-lg font-bold text-navy-900">{entry.title}</h2>
                <p className="mt-2 flex items-center gap-2 text-sm text-navy-500">
                  <UserRound className="h-4 w-4" /> {entry.author}
                </p>
                <p className="mt-4 flex-1 text-sm leading-relaxed text-navy-600 line-clamp-3">{entry.summary}</p>
                <p className="mt-3 text-xs text-navy-400">Source: fictional demo entry</p>
                <div className="mt-5 flex items-center justify-between border-t border-navy-100 pt-4">
                  <span className="flex items-center gap-1.5 text-xs text-navy-400">
                    <Calendar className="h-3.5 w-3.5" />
                    {new Date(entry.date).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' })}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedEntry(entry)}
                    className="inline-flex items-center gap-1 text-sm font-semibold text-saffron-600 hover:text-saffron-700"
                  >
                    Read more <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </article>
            ))}
          </div>
          {filteredEntries.length === 0 && (
            <EmptyState icon="🔎" title="No entries found" message="Try a different search term or content type." />
          )}
        </div>
      </section>

      <Modal
        isOpen={Boolean(selectedEntry)}
        onClose={() => setSelectedEntry(null)}
        title={selectedEntry?.title || ''}
      >
        {selectedEntry && (
          <div className="space-y-4">
            <span className="badge-saffron">{selectedEntry.type}</span>
            <p className="flex items-center gap-2 text-sm text-navy-500">
              <UserRound className="h-4 w-4" /> {selectedEntry.author}
            </p>
            <p className="text-navy-700 leading-relaxed">{selectedEntry.summary}</p>
            <div className="rounded-xl bg-navy-50 p-4">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-navy-800">
                {selectedEntry.type === 'Document' ? <FileText className="h-4 w-4" /> : <BookOpen className="h-4 w-4" />}
                Source and attribution
              </h3>
              <p className="mt-2 text-sm text-navy-600">{selectedEntry.source}</p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
