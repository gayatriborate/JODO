import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Users, ArrowRight, Star } from 'lucide-react';
import { PageHeader, SearchBar, FilterTabs, EmptyState, ClearFilters, ListSkeleton, useListReady } from '../components/common/index';
import { communities, communityCategories } from '../data/communities';
import { readDemoIds, writeDemoIds } from '../data/demoState';

export default function Communities() {
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [joinedSet, setJoinedSet] = useState(() => readDemoIds('jodo_joined_communities', ['1', '3', '5', '11']));
  const [notice, setNotice] = useState('');
  const ready = useListReady();

  const toggleJoin = (id) => {
    setJoinedSet((prev) => {
      const next = new Set(prev);
      const communityId = String(id);
      if (next.has(communityId)) {
        next.delete(communityId);
        setNotice('Left this community in the demo.');
      } else {
        next.add(communityId);
        setNotice('Joined this community in the demo.');
      }
      writeDemoIds('jodo_joined_communities', next);
      return next;
    });
  };

  const filtered = useMemo(() => {
    return communities.filter((c) => {
      const matchCategory = activeCategory === 'All' || c.category === activeCategory;
      const matchSearch =
        !search ||
        c.name.toLowerCase().includes(search.toLowerCase()) ||
        c.hindi.includes(search) ||
        c.category.toLowerCase().includes(search.toLowerCase());
      return matchCategory && matchSearch;
    });
  }, [search, activeCategory]);

  const featured = useMemo(() => communities.filter((c) => c.featured), []);

  return (
    <div className="min-h-screen bg-warm-50">
      <PageHeader
        title="Communities"
        hindi="समुदाय"
        subtitle="Discover and join 100 planned communities connecting citizens across India. Find your tribe, raise your voice, and build together. Membership figures are illustrative demo values."
      />

      {/* Featured Communities */}
      <section className="section-padding !pb-10">
        <div className="container-custom">
          <div className="flex items-center gap-2 mb-6">
            <Star className="w-5 h-5 text-saffron-500 fill-saffron-500" />
            <h2 className="text-xl font-bold text-navy-900">Featured Communities</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {featured.map((c) => (
              <Link
                key={c.id}
                to={`/community/${c.id}`}
                className="card flex items-center gap-4 hover:border-saffron-300 group"
              >
                <span className="text-4xl">{c.icon}</span>
                <div className="min-w-0">
                  <p className="font-semibold text-navy-900 group-hover:text-saffron-600 transition-colors truncate">
                    {c.name}
                  </p>
                  <p className="text-sm text-navy-500" style={{ fontFamily: 'var(--font-hindi)' }}>
                    {c.hindi}
                  </p>
                  <p className="text-xs text-navy-400 mt-1 flex items-center gap-1">
                    <Users className="w-3 h-3" />
                    {c.members.toLocaleString('en-IN')} members
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Search & Filter */}
      <section className="px-4 sm:px-6 lg:px-8">
        <div className="container-custom space-y-5">
          <div className="max-w-md">
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder="Search communities by name or category..."
            />
          </div>
          <FilterTabs
            categories={communityCategories}
            active={activeCategory}
            onChange={setActiveCategory}
          />
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-navy-500">
              Showing <span className="font-semibold text-navy-700">{filtered.length}</span>{' '}
              {filtered.length === 1 ? 'community' : 'communities'}
            </p>
            <ClearFilters
              visible={Boolean(search) || activeCategory !== 'All'}
              onClear={() => { setSearch(''); setActiveCategory('All'); }}
            />
          </div>
        </div>
      </section>

      {/* Community Grid */}
      <section className="section-padding !pt-8">
        <div className="container-custom">
          {!ready ? <ListSkeleton /> : filtered.length === 0 ? (
            <EmptyState
              icon="🔍"
              title="No communities found"
              message="Try adjusting your search or filter to find communities."
              action={<button type="button" className="btn-secondary" onClick={() => { setSearch(''); setActiveCategory('All'); }}>Clear filters</button>}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filtered.map((community) => {
                const isJoined = joinedSet.has(String(community.id));
                return (
                  <div
                    key={community.id}
                    className="card flex flex-col justify-between hover:border-saffron-200"
                  >
                    <div>
                      <div className="flex items-start justify-between mb-3">
                        <span className="text-5xl">{community.icon}</span>
                        {community.featured && (
                          <span className="badge-saffron text-[10px]">
                            <Star className="w-3 h-3 mr-1 fill-saffron-500 text-saffron-500" />
                            Featured
                          </span>
                        )}
                      </div>
                      <h3 className="text-lg font-bold text-navy-900">{community.name}</h3>
                      <p
                        className="text-sm text-saffron-600 mb-1"
                        style={{ fontFamily: 'var(--font-hindi)' }}
                      >
                        {community.hindi}
                      </p>
                      <span className="badge-navy mb-3">{community.category}</span>
                      <p className="text-sm text-navy-600 mt-3 leading-relaxed line-clamp-3">
                        {community.description}
                      </p>
                    </div>

                    <div className="mt-5 pt-4 border-t border-navy-100">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-sm text-navy-500">
                          <Users className="w-4 h-4" />
                          {community.members.toLocaleString('en-IN')} members
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => toggleJoin(community.id)}
                            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all cursor-pointer ${
                              isJoined
                                ? 'bg-growth-100 text-growth-700 hover:bg-growth-200'
                                : 'bg-saffron-500 text-white hover:bg-saffron-600'
                            }`}
                          >
                            {isJoined ? '✓ Joined' : 'Join'}
                          </button>
                          <Link
                            to={`/community/${community.id}`}
                            className="flex items-center gap-1 text-sm font-medium text-navy-600 hover:text-saffron-600 transition-colors"
                          >
                            View <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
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
      {notice && <div role="status" className="toast">{notice}</div>}
    </div>
  );
}
