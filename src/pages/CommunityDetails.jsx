import { useState, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Users, Heart, MessageCircle, Calendar, Megaphone, ArrowLeft, ArrowRight } from 'lucide-react';
import { EmptyState } from '../components/common/index';
import { communities } from '../data/communities';
import { readDemoIds, writeDemoIds } from '../data/demoState';

const mockDiscussions = [
  {
    id: 1,
    title: 'How can we improve rural connectivity?',
    author: 'Ravi Kumar',
    date: '2026-11-18',
    content: 'I think we need to focus on building digital infrastructure in rural areas alongside physical roads. Many villages still lack proper internet access which limits opportunities...',
    likes: 42,
    comments: 15,
  },
  {
    id: 2,
    title: 'Success story: Our community plantation drive',
    author: 'Priya Sharma',
    date: '2026-11-14',
    content: 'Last weekend our community planted over 500 saplings along the highway. The local administration supported us with saplings and water tanker access. Great teamwork everyone!',
    likes: 87,
    comments: 23,
  },
  {
    id: 3,
    title: 'Upcoming policy changes and their impact',
    author: 'Amit Patel',
    date: '2026-11-10',
    content: 'The new government policy announced yesterday could significantly benefit our community members. I have summarised the key points below for easy understanding...',
    likes: 56,
    comments: 31,
  },
  {
    id: 4,
    title: 'Seeking volunteers for awareness campaign',
    author: 'Neha Gupta',
    date: '2026-11-06',
    content: 'We are organising a week-long awareness campaign in December and need 50 volunteers. If you can dedicate 2 hours a day, please comment below with your availability.',
    likes: 34,
    comments: 19,
  },
];

const mockActivities = [
  { id: 1, title: 'Community Clean-up Drive', date: '2026-12-01', description: 'Join us for a neighbourhood clean-up and waste segregation awareness session.', emoji: '🧹' },
  { id: 2, title: 'Skill Development Workshop', date: '2026-12-10', description: 'Free workshop on digital literacy, resume building, and interview preparation.', emoji: '💡' },
  { id: 3, title: 'Annual General Meeting', date: '2026-12-20', description: 'Review progress, elect new committee members, and plan activities for the new year.', emoji: '📋' },
];

const mockAnnouncements = [
  { id: 1, title: 'New Community Guidelines Published', date: '2026-11-20', content: 'We have updated our community guidelines to ensure a safe and inclusive environment for all members. Please review the new rules in the About section.' },
  { id: 2, title: 'Community Milestone: 10,000+ Members!', date: '2026-11-15', content: 'Thank you for making this community vibrant and impactful. Together, we are building something truly meaningful for India.' },
];

export default function CommunityDetails() {
  const { id } = useParams();
  const [joinedSet, setJoinedSet] = useState(() => readDemoIds('jodo_joined_communities', ['1', '3', '5', '11']));
  const [tab, setTab] = useState('about');
  const isJoined = joinedSet.has(String(id));

  const community = useMemo(() => communities.find((c) => String(c.id) === id), [id]);

  const relatedCommunities = useMemo(() => {
    if (!community) return [];
    return communities
      .filter((c) => c.category === community.category && c.id !== community.id)
      .slice(0, 4);
  }, [community]);

  if (!community) {
    return (
      <div className="min-h-screen bg-warm-50 flex items-center justify-center">
        <EmptyState
          icon="😕"
          title="Community not found"
          message="The community you are looking for does not exist or has been removed."
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-warm-50">
      {/* Banner */}
      <section className="bg-gradient-to-br from-navy-900 via-navy-800 to-navy-900 text-white relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-saffron-500/5 rounded-full -translate-y-1/2 translate-x-1/2" />
        <div className="absolute bottom-0 left-0 w-72 h-72 bg-growth-500/5 rounded-full translate-y-1/2 -translate-x-1/2" />

        <div className="container-custom relative px-4 sm:px-6 lg:px-8 pt-10 pb-14">
          <Link
            to="/communities"
            className="inline-flex items-center gap-1.5 text-sm text-navy-300 hover:text-white transition-colors mb-6"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Communities
          </Link>

          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6">
            <span className="text-7xl">{community.icon}</span>
            <div className="flex-1">
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight">
                {community.name}
              </h1>
              <p
                className="text-saffron-400 text-lg mt-1"
                style={{ fontFamily: 'var(--font-hindi)' }}
              >
                {community.hindi}
              </p>
              <div className="flex flex-wrap items-center gap-4 mt-4">
                <span className="flex items-center gap-1.5 text-navy-300">
                  <Users className="w-4 h-4" />
                  {community.members.toLocaleString('en-IN')} members
                </span>
                <span className="badge bg-white/10 text-white">{community.category}</span>
              </div>
            </div>
            <button
              onClick={() => setJoinedSet((current) => {
                const next = new Set(current);
                if (next.has(String(id))) next.delete(String(id));
                else next.add(String(id));
                writeDemoIds('jodo_joined_communities', next);
                return next;
              })}
              className={`px-6 py-3 rounded-xl font-semibold transition-all cursor-pointer text-sm sm:text-base ${
                isJoined
                  ? 'bg-growth-500 text-white hover:bg-growth-600'
                  : 'bg-saffron-500 text-white hover:bg-saffron-600'
              }`}
            >
              {isJoined ? '✓ Joined' : 'Join Community'}
            </button>
          </div>
        </div>
      </section>

      <div className="container-custom px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Community sections">
          {[
            ['about', 'About'],
            ['discussions', 'Discussions'],
            ['announcements', 'Announcements'],
            ['activities', 'Activities'],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold cursor-pointer ${tab === id ? 'bg-navy-900 text-white' : 'bg-white text-navy-600 border border-navy-100'}`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'about' && (
        <section>
          <h2 className="section-title text-2xl mb-4">About Community</h2>
          <div className="card">
            <p className="text-navy-700 leading-relaxed">{community.description}</p>
            <p className="text-xs text-navy-400 mt-4 italic">
              📌 This is demo content. In production, community descriptions will be managed by community admins.
            </p>
          </div>
        </section>
        )}

        {tab === 'discussions' && (
        <section>
          <h2 className="section-title text-2xl mb-4">Community Discussions</h2>
          <p className="text-sm text-navy-400 mb-4 italic">📌 Demo discussions for preview</p>
          <div className="space-y-4">
            {mockDiscussions.map((d) => (
              <div key={d.id} className="card hover:border-saffron-200">
                <h3 className="font-semibold text-navy-900 text-lg">{d.title}</h3>
                <p className="text-xs text-navy-400 mt-1">
                  By <span className="font-medium text-navy-600">{d.author}</span> ·{' '}
                  {new Date(d.date).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' })}
                </p>
                <p className="text-sm text-navy-600 mt-3 leading-relaxed line-clamp-2">{d.content}</p>
                <div className="flex items-center gap-5 mt-4 text-sm text-navy-500">
                  <span className="flex items-center gap-1">
                    <Heart className="w-4 h-4" /> {d.likes}
                  </span>
                  <span className="flex items-center gap-1">
                    <MessageCircle className="w-4 h-4" /> {d.comments} comments
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
        )}

        {tab === 'activities' && (
        <section>
          <h2 className="section-title text-2xl mb-4">Community Activities</h2>
          <p className="text-sm text-navy-400 mb-4 italic">📌 Demo activities for preview</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {mockActivities.map((a) => (
              <div key={a.id} className="card">
                <span className="text-3xl">{a.emoji}</span>
                <h3 className="font-semibold text-navy-900 mt-2">{a.title}</h3>
                <p className="text-xs text-navy-400 flex items-center gap-1 mt-1">
                  <Calendar className="w-3 h-3" />
                  {new Date(a.date).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' })}
                </p>
                <p className="text-sm text-navy-600 mt-2 leading-relaxed">{a.description}</p>
              </div>
            ))}
          </div>
        </section>
        )}

        {tab === 'announcements' && (
        <section>
          <h2 className="section-title text-2xl mb-4">Announcements</h2>
          <p className="text-sm text-navy-400 mb-4 italic">📌 Demo announcements for preview</p>
          <div className="space-y-4">
            {mockAnnouncements.map((a) => (
              <div key={a.id} className="card border-l-4 border-l-saffron-500">
                <div className="flex items-start gap-3">
                  <Megaphone className="w-5 h-5 text-saffron-500 mt-0.5 shrink-0" />
                  <div>
                    <h3 className="font-semibold text-navy-900">{a.title}</h3>
                    <p className="text-xs text-navy-400 mt-0.5">
                      {new Date(a.date).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' })}
                    </p>
                    <p className="text-sm text-navy-600 mt-2 leading-relaxed">{a.content}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
        )}

        {/* Related Communities */}
        {relatedCommunities.length > 0 && (
          <section>
            <h2 className="section-title text-2xl mb-4">Related Communities</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {relatedCommunities.map((rc) => (
                <Link
                  key={rc.id}
                  to={`/community/${rc.id}`}
                  className="card flex flex-col items-center text-center hover:border-saffron-200 group"
                >
                  <span className="text-4xl mb-2">{rc.icon}</span>
                  <h3 className="font-semibold text-navy-900 group-hover:text-saffron-600 transition-colors">
                    {rc.name}
                  </h3>
                  <p className="text-sm text-saffron-600" style={{ fontFamily: 'var(--font-hindi)' }}>
                    {rc.hindi}
                  </p>
                  <span className="text-xs text-navy-400 mt-1 flex items-center gap-1">
                    <Users className="w-3 h-3" /> {rc.members.toLocaleString('en-IN')}
                  </span>
                  <span className="flex items-center gap-1 text-xs font-medium text-saffron-600 mt-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    View <ArrowRight className="w-3 h-3" />
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
