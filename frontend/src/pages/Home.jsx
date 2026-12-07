import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity, ArrowRight, ArrowUpRight, BookOpen, Briefcase, Calendar,
  FileText, Globe, Handshake, Heart, HeartPulse, Leaf, MapPin, Megaphone, MessageCircle,
  Network, Shield, Sparkles, Sprout, Star, TrendingUp, Users,
} from 'lucide-react';
import {
  getWebsitePage,
  getCommunities,
  getEvents,
  getIssues,
  getReports,
  getStates,
  resolveMediaUrl,
} from '../services/userFeatures';
import { indianStates } from '../data/india';
import { StatusBadge } from '../components/common';


const communityShowcase = [
  { title: 'Students', name: 'Student Jodo', image: '/images/home/students.jpg', icon: BookOpen },
  { title: 'Farmers', name: 'Kisan Jodo', image: '/images/home/farmers.jpg', icon: Sprout },
  { title: 'Professionals', name: 'Engineer Jodo', image: '/images/home/professionals.jpg', icon: Briefcase },
  { title: 'Women Empowerment', name: 'Mahila Jodo', image: '/images/home/women.jpg', icon: Users },
  { title: 'Health & Wellness', name: 'Doctor Jodo', image: '/images/home/health-wellness.jpg', icon: HeartPulse },
  { title: 'Environment', name: 'Environment Jodo', image: '/images/home/environment.jpg', icon: Leaf },
];

const eventImages = [
  '/images/home/community-event.jpg',
  '/images/home/farmers.jpg',
  '/images/home/workshop-event.jpg',
];

const steps = [
  { number: '01', title: 'Join', description: 'Create your free JODO account and tell us about your state, profession, and interests.', icon: Star },
  { number: '02', title: 'Connect', description: 'Discover communities that match your profession, passion, or cause.', icon: Handshake },
  { number: '03', title: 'Participate', description: "Raise issues, attend events, and share your perspective on People's Voice.", icon: Megaphone },
  { number: '04', title: 'Make an impact', description: 'Help shape transparent, data-informed citizen insights and local action.', icon: TrendingUp },
];

const homeIcons = {
  book: BookOpen,
  briefcase: Briefcase,
  globe: Globe,
  heart: HeartPulse,
  handshake: Handshake,
  leaf: Leaf,
  megaphone: Megaphone,
  network: Network,
  shield: Shield,
  sprout: Sprout,
  star: Star,
  trending: TrendingUp,
  users: Users,
};

const highlightColors = {
  growth: 'bg-growth-100 text-growth-700',
  navy: 'bg-navy-100 text-navy-700',
  saffron: 'bg-saffron-100 text-saffron-700',
};

const defaultHeroStats = [
  { label: 'Communities', value: 'auto' },
  { label: 'States & UTs', value: 'auto' },
  { label: 'Citizen issues', value: 'auto' },
  { label: 'Events', value: 'auto' },
];

const defaultDeskItems = [
  { label: 'Communities', value: 'auto' },
  { label: 'Network', value: 'auto' },
  { label: 'Voice', value: 'auto' },
];

const defaultVoiceStats = [
  { label: 'Issues shared', value: 'auto' },
  { label: 'Open or in progress', value: 'auto' },
  { label: 'Marked resolved', value: 'auto' },
];

const defaultNetworkStats = [
  { label: 'States & UTs', value: 'auto' },
  { label: 'Districts in catalog', value: 'auto' },
  { label: 'Communities', value: 'auto' },
  { label: 'Published events', value: 'auto' },
];

const defaultReportsStats = [
  { label: 'Published reports', value: 'auto' },
  { label: 'Issue categories represented', value: 'auto' },
  { label: 'Resolved issues', value: 'auto' },
];

function formatHomeDate(value) {
  if (!value) return 'Date to be announced';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value);
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatHomeTime(value) {
  if (!value) return '';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function resolveStatValue(item, index, autoValues) {
  const raw = item?.value;
  if (raw !== undefined && raw !== null && String(raw).trim() !== '' && String(raw).trim().toLowerCase() !== 'auto') {
    return raw;
  }
  return autoValues[index] ?? 0;
}

export default function Home() {
  const [pageContent, setPageContent] = useState({});
  const [pageLoading, setPageLoading] = useState(true);
  const [pageError, setPageError] = useState('');
  const [communities, setCommunities] = useState([]);
  const [communitiesTotal, setCommunitiesTotal] = useState(null);
  const [statesCount, setStatesCount] = useState(null);
  const [events, setEvents] = useState([]);
  const [eventsTotal, setEventsTotal] = useState(null);
  const [issues, setIssues] = useState([]);
  const [issuesTotal, setIssuesTotal] = useState(null);
  const [issueCategoriesCount, setIssueCategoriesCount] = useState(0);
  const [reports, setReports] = useState([]);
  const [reportsTotal, setReportsTotal] = useState(null);
  const [liveLoading, setLiveLoading] = useState(true);
  const [liveError, setLiveError] = useState('');

  useEffect(() => {
    let active = true;
    setPageLoading(true);
    setLiveLoading(true);

    const loadHomeData = async () => {
      const results = await Promise.allSettled([
        getWebsitePage('home'),
        getCommunities({ per_page: 100 }),
        getEvents({ per_page: 100 }),
        getIssues({ per_page: 100 }),
        getReports({ per_page: 100 }),
        getStates(),
      ]);

      if (!active) return;

      const [
        pageResult,
        communityResult,
        eventResult,
        issueResult,
        reportResult,
        stateResult,
      ] = results;

      if (pageResult.status === 'fulfilled') {
        setPageContent(pageResult.value.data?.page?.content || {});
        setPageError('');
      } else {
        setPageError(
          'Website content could not be refreshed. Showing saved page defaults.'
        );
      }

      const feedResults = [communityResult, eventResult, issueResult, reportResult, stateResult];
      if (feedResults.every((result) => result.status === 'rejected')) {
        setLiveError('Live platform statistics and feeds could not be loaded right now.');
      } else {
        setLiveError('');
      }

      if (communityResult.status === 'fulfilled') {
        const commPayload = communityResult.value.data;
        const commList = Array.isArray(commPayload) ? commPayload : (commPayload?.data || []);
        setCommunities(commList);
        setCommunitiesTotal(commPayload?.total ?? commList.length);
      }

      if (eventResult.status === 'fulfilled') {
        const eventPayload = eventResult.value.data;
        const eventList = eventPayload?.data || [];
        setEvents(eventList);
        setEventsTotal(eventPayload?.total ?? eventList.length);
      }

      if (issueResult.status === 'fulfilled') {
        const issuePayload = issueResult.value.data;
        const issueList = issuePayload?.data || [];
        setIssues(issueList);
        setIssuesTotal(issuePayload?.total ?? issueList.length);
        setIssueCategoriesCount(
          Array.isArray(issuePayload?.categories)
            ? issuePayload.categories.length
            : new Set(issueList.map((i) => i.category).filter(Boolean)).size
        );
      }

      if (reportResult.status === 'fulfilled') {
        const reportPayload = reportResult.value.data;
        const reportList = reportPayload?.data || [];
        setReports(reportList);
        setReportsTotal(reportPayload?.total ?? reportList.length);
      }

      if (stateResult.status === 'fulfilled') {
        const stateList = stateResult.value.data?.data || [];
        if (stateList.length > 0) setStatesCount(stateList.length);
      }

      setPageLoading(false);
      setLiveLoading(false);
    };

    loadHomeData();

    return () => {
      active = false;
    };
  }, []);

  const districtCount = indianStates.reduce((total, state) => total + state.districts.length, 0);
  const communityCount = communitiesTotal ?? communities.length;
  const stateCount = statesCount ?? indianStates.length;
  const issueCount = issuesTotal ?? issues.length;
  const eventCount = eventsTotal ?? events.length;
  const reportCount = reportsTotal ?? reports.length;

  const showcaseCommunities = (Array.isArray(pageContent.community_showcase) ? pageContent.community_showcase : communityShowcase)
    .map((item) => {
      const matched = communities.find((community) => community.name === item.name);
      return {
        ...item,
        image: resolveMediaUrl(item.image),
        icon: typeof item.icon === 'string' ? homeIcons[item.icon] || Users : (item.icon || Users),
        community: matched
          ? {
              id: matched.id,
              name: matched.name,
              category: matched.category || 'Community',
              description: matched.description || 'Connect with citizens who share your interests and goals.',
              members: Number(matched.memberships_count ?? matched.members_count ?? matched.users_count ?? 0),
            }
          : {
              id: item.name || item.title,
              name: item.name || item.title || 'Community',
              category: 'Community',
              description: 'Connect with citizens who share your interests and goals.',
              members: 0,
            },
      };
    });

  const homeSteps = Array.isArray(pageContent.how_steps) ? pageContent.how_steps : steps;
  const homeEventImages = Array.isArray(pageContent.event_images) && pageContent.event_images.length > 0
    ? pageContent.event_images
    : eventImages;
  const aboutHighlights = Array.isArray(pageContent.about_highlights)
    ? pageContent.about_highlights
    : [
        { icon: 'users', title: 'Community First', text: '100+ professional and social communities', color: 'saffron' },
        { icon: 'megaphone', title: "People's Voice", text: 'Raise issues that matter to you', color: 'growth' },
        { icon: 'globe', title: 'Pan-India Network', text: 'Location filters for all 36 States & UTs', color: 'navy' },
        { icon: 'shield', title: 'Citizen Rights', text: 'Transparency and accountability', color: 'saffron' },
      ];
  const previewIssues = issues.slice(0, 3);
  const upcomingEvents = events.slice(0, 3);
  const previewReports = reports.slice(0, 3);
  const resolvedIssues = issues.filter((issue) => issue.status === 'Resolved').length;
  const activeIssues = issues.filter((issue) => ['Open', 'In Progress', 'Under Review', 'Submitted', 'Forwarded to Relevant Authority'].includes(issue.status)).length;
  const heroStats = Array.isArray(pageContent.hero_stats) ? pageContent.hero_stats : defaultHeroStats;
  const deskItems = Array.isArray(pageContent.desk_items) ? pageContent.desk_items : defaultDeskItems;
  const voiceStats = Array.isArray(pageContent.voice_stats) ? pageContent.voice_stats : defaultVoiceStats;
  const networkStats = Array.isArray(pageContent.network_stats) ? pageContent.network_stats : defaultNetworkStats;
  const reportsStats = Array.isArray(pageContent.reports_stats) ? pageContent.reports_stats : defaultReportsStats;

  const heroTitle = pageContent.hero_title || 'आइए, भारत को जोड़ें।';
  const heroTitleWords = heroTitle.trim().split(/\s+/);
  const heroTitleHighlight = heroTitleWords.pop() || '';

  return (
    <main aria-busy={pageLoading}>
      {pageLoading && <p role="status" className="container-custom py-1.5 text-xs text-navy-500">Loading page content…</p>}
      {pageError && <p role="status" className="container-custom py-2 text-xs text-amber-800">{pageError}</p>}
      {liveError && <p role="status" className="container-custom py-1 text-xs text-amber-800">{liveError}</p>}
           {/* 1. Hero Section - Old Background Design Restored */}
      <section className="relative overflow-hidden bg-warm-50 text-navy-900">
        {/* Full background image */}
        <div
          className="absolute inset-0 bg-cover bg-center bg-no-repeat"
          style={{
            backgroundImage: `url('${resolveMediaUrl(pageContent.background_image || '/images/jodo-hero-india.jpeg')}')`,
          }}
          aria-hidden="true"
        />

        {/* Light overlay */}
        <div
          className="absolute inset-0 bg-white/40"
          aria-hidden="true"
        />

        <div className="container-custom relative section-padding">
          <div className="grid items-center gap-8 lg:grid-cols-[1.15fr_0.85fr]">

            {/* Left Side Content */}
            <div className="text-center lg:text-left">
              <span className="badge-saffron mb-5">
                {pageContent.hero_badge || '🇮🇳 भारत का नागरिक मंच'}
              </span>

              <h1
                className="text-4xl font-extrabold leading-tight tracking-tight text-navy-950 sm:text-5xl lg:text-6xl"
                style={{ fontFamily: 'var(--font-hindi)' }}
              >
                {heroTitleWords.join(' ')}{' '}
                <span className="text-saffron-600">{heroTitleHighlight}</span>
              </h1>

              <p
                className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-navy-800 sm:text-xl lg:mx-0"
                style={{ fontFamily: 'var(--font-hindi)' }}
              >
                {pageContent.hero_hindi_description || 'भारत की विविधता, विचारों और नागरिक आवाज़ों को एक साझा डिजिटल मंच पर जोड़ने का प्रयास।'}
              </p>

              <p className="mx-auto mt-3 max-w-xl text-base leading-relaxed text-navy-700 lg:mx-0">
                {pageContent.hero_description || "Connecting India's diversity, ideas, and citizen voices on one shared digital platform."}
              </p>

              {/* Buttons */}
              <div className="mt-8 flex flex-wrap justify-center gap-3 lg:justify-start">
                <Link
                  to={pageContent.primary_button_link || '/register'}
                  className="btn-primary px-6 py-3.5 text-base"
                >
                  <Sparkles size={19} /> {pageContent.primary_button_text || 'Join JODO'}
                </Link>

                <Link
                  to={pageContent.secondary_button_link || '/communities'}
                  className="btn-secondary bg-white px-5 py-3.5 text-navy-900"
                >
                  <Users size={19} /> {pageContent.secondary_button_text || 'Explore Communities'}
                </Link>

                <Link
                  to={pageContent.hero_voice_button_link || '/peoples-voice'}
                  className="btn-outline bg-white/90 px-5 py-3.5 text-navy-800"
                >
                  <Megaphone size={19} /> {pageContent.hero_voice_button_text || 'Share Your Voice'}
                </Link>
              </div>

              {/* Statistics */}
              <div className="mx-auto mt-9 grid max-w-xl grid-cols-2 gap-3 lg:mx-0">
                {heroStats.map((s, index) => (
                  <div
                    key={`${s.label}-${index}`}
                    className="rounded-xl border border-navy-100 bg-white/95 px-4 py-3 text-left"
                  >
                    <p className="text-2xl font-extrabold leading-none text-navy-900">
                      {resolveStatValue(s, index, [communityCount, stateCount, issueCount, eventCount])}
                    </p>
                    <p className="mt-2 text-xs font-semibold text-navy-600 sm:text-sm">
                      {s.label}
                    </p>
                  </div>
                ))}
              </div>

              <p className="mx-auto mt-3 max-w-xl text-left text-xs text-navy-600 lg:mx-0">
                {pageContent.hero_stats_note || 'Live figures reflect published platform records across India.'}
              </p>
            </div>

            {/* Right Side Citizen Desk Card */}
            <div className="mx-auto w-full max-w-md">
              <div className="rounded-2xl border border-navy-800 bg-navy-900 p-6 text-white sm:p-8">
                <span className="text-sm font-bold text-saffron-300">
                  {pageContent.desk_badge || 'CITIZEN DESK'}
                </span>

                <p className="mt-4 text-2xl font-bold leading-snug sm:text-3xl">
                  {pageContent.desk_title || 'One place for communities, issues, and local events.'}
                </p>

                <p className="mt-2 text-sm leading-relaxed text-navy-100">
                  {pageContent.desk_description || 'Find your people, share what matters, and take part in your community.'}
                </p>

                <div className="mt-6 space-y-3">
                  {deskItems.map((item, index) => (
                    <div
                      key={`${item.label}-${index}`}
                      className="flex items-center justify-between gap-3 rounded-lg bg-navy-800 px-4 py-3"
                    >
                      <span className="text-sm text-navy-100">{item.label}</span>
                      <span className="text-right text-sm font-bold text-white">
                        {resolveStatValue(item, index, [
                          `${communityCount} listed`,
                          `${stateCount} states & UTs`,
                          `${issueCount} public issues`,
                        ])}
                      </span>
                    </div>
                  ))}
                </div>

                <Link
                  to={pageContent.desk_button_link || '/india-network'}
                  className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-white hover:text-saffron-300"
                >
                  {pageContent.desk_button_text || 'Explore the India network'} <ArrowRight size={16} />
                </Link>
              </div>
            </div>

          </div>
        </div>
      </section>

      <section className="section-padding bg-white" aria-labelledby="about-jodo-title">
        <div className="container-custom">
          <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
            <div className="relative">
              <img
                src={resolveMediaUrl(pageContent.about_image || '/images/home/about-community.jpg')}
                alt="A close-knit group standing together in a community"
                className="aspect-[4/3] w-full rounded-[1.75rem] object-cover"
                loading="lazy"
              />
              <div className="absolute bottom-4 left-4 rounded-xl bg-white px-4 py-3 shadow-sm sm:bottom-6 sm:left-6">
                <p className="text-sm font-bold text-navy-900">{pageContent.about_image_title || 'साथ जुड़ें, साथ बढ़ें'}</p>
                <p className="mt-0.5 text-xs text-navy-600">{pageContent.about_image_subtitle || 'Connect, collaborate, create change'}</p>
              </div>
            </div>
            <div>
              <span className="badge-saffron mb-4">{pageContent.about_badge || 'About JODO'}</span>
              <h2
                id="about-jodo-title"
                className="text-3xl font-extrabold tracking-tight text-navy-900 sm:text-4xl"
                style={{ fontFamily: 'var(--font-hindi)' }}
              >
                {pageContent.about_heading || 'JODO क्या है?'}
              </h2>
              <p className="mt-3 text-lg font-semibold text-navy-700">{pageContent.about_subtitle || "India's Citizen Participation Platform"}</p>
              <p className="mt-4 leading-relaxed text-navy-700">
                {pageContent.about_description || 'JODO (जोड़ो) is a first-of-its-kind digital platform that brings together citizens from every corner of India farmers and engineers, teachers and students, workers and entrepreneurs to connect, collaborate, and drive real change.'}
              </p>
              <p className="mt-3 leading-relaxed text-navy-600">
                {pageContent.about_detail || 'Whether you want to raise an issue, join a community of professionals, attend citizen events, or simply make your voice heard JODO gives you the tools and the stage.'}
              </p>
              <div className="mt-7 grid gap-3 sm:grid-cols-2">
                {aboutHighlights.map((feature) => {
                  const Icon = homeIcons[feature.icon] || Users;
                  return (
                    <div key={feature.title} className="flex gap-3 rounded-2xl border border-navy-100 bg-white p-4">
                      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${highlightColors[feature.color] || highlightColors.saffron}`}>
                        <Icon size={20} />
                      </span>
                      <div>
                        <h3 className="font-bold text-navy-900">{feature.title}</h3>
                        <p className="mt-1 text-sm leading-relaxed text-navy-600">{feature.text}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
              <Link to={pageContent.about_button_link || '/about'} className="btn-primary mt-7">
                {pageContent.about_button_text || 'Learn More'} <ArrowRight size={17} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="section-padding bg-warm-50" aria-labelledby="how-it-works-title">
        <div className="container-custom">
          <div className="mb-10 flex flex-col gap-3 sm:mb-12 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <span className="badge-navy mb-3">{pageContent.how_badge || 'How it works'}</span>
              <h2 id="how-it-works-title" className="section-title">{pageContent.how_heading || 'Small steps. Shared impact.'}</h2>
              <p className="section-subtitle">{pageContent.how_description || 'From signing up to taking part in your community, the journey is simple.'}</p>
            </div>
            <Link to={pageContent.how_button_link || '/register'} className="btn-outline self-start bg-white sm:self-auto">
              {pageContent.how_button_text || 'Get Started'} <ArrowRight size={16} />
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {homeSteps.map((step) => {
              const Icon = typeof step.icon === 'string' ? homeIcons[step.icon] || Star : step.icon;
              return (
                <article key={step.number} className="rounded-2xl border border-navy-100 bg-white p-5 sm:p-6">
                  <div className="flex items-center justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-50 text-navy-800">
                      <Icon size={21} />
                    </span>
                    <span className="text-2xl font-extrabold text-navy-200">{step.number}</span>
                  </div>
                  <h3 className="mt-5 text-lg font-bold text-navy-900">{step.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-navy-600">{step.description}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="section-padding bg-white" aria-labelledby="communities-title">
        <div className="container-custom">
          <div className="mb-8 flex flex-col gap-4 sm:mb-10 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <span className="badge-saffron mb-3">{pageContent.communities_badge || 'Find your people'}</span>
              <h2 id="communities-title" className="section-title">{pageContent.communities_heading || 'Communities across India'}</h2>
              <p className="section-subtitle">{pageContent.communities_description || 'A place for shared interests, lived experience, and new ideas.'}</p>
            </div>
            <Link to={pageContent.communities_button_link || '/communities'} className="btn-outline self-start sm:self-auto">
              {pageContent.communities_button_text || 'Explore All Communities'} <ArrowRight size={16} />
            </Link>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {showcaseCommunities.map(({ title, image, icon: Icon, community }) => (
              <Link
                key={community.id}
                to="/communities"
                className="group overflow-hidden rounded-2xl border border-navy-100 bg-white transition-colors hover:border-saffron-300"
              >
                <div className="relative overflow-hidden">
                  <img
                    src={image}
                    alt={`${title} community`}
                    className="aspect-[16/10] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    loading="lazy"
                  />
                  <span className="absolute left-4 top-4 rounded-full bg-white px-3 py-1 text-xs font-semibold text-navy-800">
                    {community.category}
                  </span>
                </div>
                <div className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-bold text-navy-900 group-hover:text-saffron-700">{title}</h3>
                      <p className="mt-1 text-sm font-medium text-navy-600">                      {community.name}</p>
                    </div>
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-navy-50 text-navy-800">
                      <Icon size={18} />
                    </span>
                  </div>
                  <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-navy-600">{community.description}</p>
                  <div className="mt-4 flex items-center justify-between border-t border-navy-100 pt-4">
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy-700">
                      <Users size={15} /> {community.members.toLocaleString()} members
                    </span>
                    <span className="inline-flex items-center gap-1 text-sm font-semibold text-saffron-700">
                      Explore <ArrowUpRight size={15} />
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section-padding bg-growth-50" aria-labelledby="voices-title">
        <div className="container-custom">
          <div className="mb-8 flex flex-col gap-4 sm:mb-10 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <span className="badge-green mb-3">{pageContent.voice_badge || '📢 People’s Voice'}</span>
              <h2 id="voices-title" className="section-title">{pageContent.voice_heading || 'Citizens are speaking'}</h2>
              <p className="section-subtitle">{pageContent.voice_description || 'Share concerns, support an issue, and follow community discussions.'}</p>
            </div>
            <Link to={pageContent.voice_button_link || '/peoples-voice'} className="btn-secondary self-start bg-white sm:self-auto">
              {pageContent.voice_button_text || 'See All Issues'} <ArrowRight size={16} />
            </Link>
          </div>
          <div className="mb-6 grid gap-3 sm:grid-cols-3">
            {voiceStats.map((item, index) => {
              const voiceIcons = [Megaphone, Activity, Heart];
              const voiceColors = [
                'text-saffron-700 bg-saffron-100',
                'text-navy-700 bg-navy-100',
                'text-growth-700 bg-growth-100',
              ];
              const Icon = voiceIcons[index % voiceIcons.length];
              return (
                <div key={`${item.label}-${index}`} className="flex items-center gap-3 rounded-2xl border border-growth-200 bg-white p-4">
                  <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${voiceColors[index % voiceColors.length]}`}><Icon size={19} /></span>
                  <div>
                    <p className="text-xl font-extrabold text-navy-900">
                      {resolveStatValue(item, index, [issueCount, activeIssues, resolvedIssues])}
                    </p>
                    <p className="text-sm text-navy-600">{item.label}</p>
                  </div>
                </div>
              );
            })}
          </div>
          {liveLoading ? (
            <div className="grid gap-5 md:grid-cols-3" aria-hidden="true">
              {[0, 1, 2].map((idx) => (
                <div key={idx} className="h-48 animate-pulse rounded-2xl border border-growth-200 bg-white p-5" />
              ))}
            </div>
          ) : previewIssues.length > 0 ? (
            <div className="grid gap-5 md:grid-cols-3">
              {previewIssues.map((issue) => (
                <article key={issue.id} className="flex flex-col rounded-2xl border border-growth-200 bg-white p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={issue.status} />
                    <span className="badge-navy">{issue.category || 'Civic Issue'}</span>
                  </div>
                  <h3 className="mt-4 text-lg font-bold leading-snug text-navy-900">{issue.title}</h3>
                  <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-navy-600">{issue.description}</p>
                  <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-navy-100 pt-4 text-sm text-navy-600">
                    <span className="inline-flex items-center gap-1.5"><MessageCircle size={15} /> {issue.suggestions_count ?? 0}</span>
                    {issue.tracking_id && <span className="text-xs font-medium text-navy-500">{issue.tracking_id}</span>}
                    <span className="ml-auto inline-flex items-center gap-1"><MapPin size={14} /> {issue.state?.name || issue.district?.name || 'India'}</span>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-growth-300 bg-white p-8 text-center text-sm text-navy-600">
              No public citizen issues have been posted yet. Be the first to share a concern in People&apos;s Voice.
            </div>
          )}
          <div className="mt-6 flex flex-col items-start justify-between gap-4 rounded-2xl bg-navy-900 p-5 text-white sm:flex-row sm:items-center sm:p-6">
            <div>
              <h3 className="text-lg font-bold">{pageContent.voice_cta_title || 'Your experience can help move an issue forward.'}</h3>
              <p className="mt-1 text-sm text-navy-100">{pageContent.voice_cta_description || 'Raise a concern or add your voice to a community discussion.'}</p>
            </div>
            <Link to={pageContent.voice_cta_button_link || '/peoples-voice'} className="btn-primary shrink-0">
              <Megaphone size={17} /> {pageContent.voice_cta_button_text || 'Share Your Voice'}
            </Link>
          </div>
        </div>
      </section>

      <section className="section-padding bg-navy-50" aria-labelledby="network-title">
        <div className="container-custom">
          <div className="grid items-center gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:gap-14">
            <div>
              <span className="badge-navy mb-4">{pageContent.network_badge || '🗺️ India Network'}</span>
              <h2 id="network-title" className="section-title">{pageContent.network_heading || 'A network that reaches every corner'}</h2>
              <p className="section-subtitle">
                {pageContent.network_description || 'Explore sample location data spanning all 36 States and Union Territories, from Kashmir to Kanyakumari and Gujarat to the North-East.'}
              </p>
              <div className="mt-7 grid grid-cols-2 gap-3">
                {networkStats.map((stat, index) => (
                  <div key={`${stat.label}-${index}`} className="rounded-2xl border border-navy-100 bg-white p-4">
                    <p className="text-2xl font-extrabold text-navy-900">
                      {resolveStatValue(stat, index, [stateCount, districtCount, communityCount, eventCount])}
                    </p>
                    <p className="mt-1 text-sm text-navy-600">{stat.label}</p>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-xs leading-relaxed text-navy-600">
                {pageContent.network_stats_note || 'State, community, and event figures reflect published platform records.'}
              </p>
              <Link to={pageContent.network_button_link || '/india-network'} className="btn-primary mt-6">
                <Network size={17} /> {pageContent.network_button_text || 'Explore India Network'}
              </Link>
            </div>
            <div className="overflow-hidden rounded-[1.75rem] border border-navy-100 bg-white p-3 sm:p-5">
              <img
                src={resolveMediaUrl(pageContent.network_image || '/images/india-network-map.png')}
                alt="Illustration of community members connected through a pan-India network"
                className="w-full rounded-2xl"
                loading="lazy"
              />
            </div>
          </div>
        </div>
      </section>

      <section className="section-padding bg-white" aria-labelledby="events-title">
        <div className="container-custom">
          <div className="mb-8 flex flex-col gap-4 sm:mb-10 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <span className="badge-green mb-3">{pageContent.events_badge || '📅 Events'}</span>
              <h2 id="events-title" className="section-title">{pageContent.events_heading || 'Meet, learn, and take action'}</h2>
              <p className="section-subtitle">{pageContent.events_description || 'Participate in community events happening across India.'}</p>
            </div>
            <Link to={pageContent.events_button_link || '/events'} className="btn-outline self-start sm:self-auto">
              {pageContent.events_button_text || 'View All Events'} <ArrowRight size={16} />
            </Link>
          </div>
          {liveLoading ? (
            <div className="grid gap-5 md:grid-cols-3" aria-hidden="true">
              {[0, 1, 2].map((idx) => (
                <div key={idx} className="h-72 animate-pulse rounded-2xl border border-navy-100 bg-white" />
              ))}
            </div>
          ) : upcomingEvents.length > 0 ? (
            <div className="grid gap-5 md:grid-cols-3">
              {upcomingEvents.map((event, index) => {
                const eventTime = formatHomeTime(event.starts_at);
                const eventImage = resolveMediaUrl(event.image) || resolveMediaUrl(homeEventImages[index % homeEventImages.length]);
                return (
                  <article key={event.id} className="overflow-hidden rounded-2xl border border-navy-100 bg-white">
                    <img
                      src={eventImage}
                      alt={`Community event: ${event.title}`}
                      className="aspect-[16/9] w-full object-cover"
                      loading="lazy"
                    />
                    <div className="p-5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="badge-saffron">{event.category || 'Community Event'}</span>
                        {event.community?.name && <span className="badge-green">{event.community.name}</span>}
                      </div>
                      <h3 className="mt-3 text-lg font-bold leading-snug text-navy-900">{event.title}</h3>
                      <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-navy-600">{event.description}</p>
                      <div className="mt-4 space-y-2 border-t border-navy-100 pt-4 text-sm text-navy-700">
                        <p className="flex items-start gap-2">
                          <Calendar size={15} className="mt-0.5 shrink-0 text-saffron-700" />
                          <span>{formatHomeDate(event.starts_at)}{eventTime ? ` · ${eventTime}` : ''}</span>
                        </p>
                        <p className="flex items-start gap-2">
                          <MapPin size={15} className="mt-0.5 shrink-0 text-saffron-700" />
                          <span>{event.venue || 'India'}</span>
                        </p>
                        <p className="flex items-center gap-2">
                          <Users size={15} className="shrink-0 text-navy-500" />
                          {event.registrations_count ?? 0} registered
                        </p>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-navy-200 bg-warm-50 p-8 text-center text-sm text-navy-600">
              No published events are scheduled right now. Check the Events page for upcoming workshops and meets.
            </div>
          )}
        </div>
      </section>

      <section className="section-padding bg-warm-50" aria-labelledby="reports-title">
        <div className="container-custom">
          <div className="mb-8 flex flex-col gap-4 sm:mb-10 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <span className="badge-navy mb-3">{pageContent.reports_badge || '📊 Reports & insights'}</span>
              <h2 id="reports-title" className="section-title">{pageContent.reports_heading || 'Community voices, made visible'}</h2>
              <p className="section-subtitle">{pageContent.reports_description || 'Explore citizen surveys, community reports, and state-level insights.'}</p>
            </div>
            <Link to={pageContent.reports_button_link || '/reports'} className="btn-outline self-start bg-white sm:self-auto">
              {pageContent.reports_button_text || 'View All Reports'} <ArrowRight size={16} />
            </Link>
          </div>
          <div className="mb-6 grid gap-3 sm:grid-cols-3">
            {reportsStats.map((stat, index) => {
              const colors = ['bg-navy-100 text-navy-800', 'bg-saffron-100 text-saffron-800', 'bg-growth-100 text-growth-800'];
              return (
                <div key={`${stat.label}-${index}`} className="flex items-center gap-3 rounded-2xl border border-navy-100 bg-white p-4">
                  <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${colors[index % colors.length]}`}><FileText size={18} /></span>
                  <div>
                    <p className="text-xl font-extrabold text-navy-900">
                      {resolveStatValue(stat, index, [reportCount, issueCategoriesCount, resolvedIssues])}
                    </p>
                    <p className="text-sm text-navy-600">{stat.label}</p>
                  </div>
                </div>
              );
            })}
          </div>
          {liveLoading ? (
            <div className="grid gap-5 md:grid-cols-3" aria-hidden="true">
              {[0, 1, 2].map((idx) => (
                <div key={idx} className="h-48 animate-pulse rounded-2xl border border-navy-100 bg-white p-5" />
              ))}
            </div>
          ) : previewReports.length > 0 ? (
            <div className="grid gap-5 md:grid-cols-3">
              {previewReports.map((report) => (
                <article key={report.id} className="flex flex-col rounded-2xl border border-navy-100 bg-white p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="badge-navy capitalize">{report.scope || 'National'}</span>
                    <span className="badge-saffron">{report.has_file ? 'Downloadable Report' : 'Insight Summary'}</span>
                  </div>
                  <h3 className="mt-4 text-lg font-bold leading-snug text-navy-900">{report.title}</h3>
                  <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-navy-600">{report.description}</p>
                  <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-navy-100 pt-4 text-sm text-navy-600">
                    <span className="inline-flex items-center gap-1.5 capitalize"><FileText size={14} /> {report.scope || 'National'}</span>
                    <span className="inline-flex items-center gap-1.5"><Calendar size={14} /> {formatHomeDate(report.published_at)}</span>
                  </div>
                  {report.data_sources && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <span className="rounded-full bg-warm-100 px-2.5 py-1 text-xs font-medium text-navy-700">{report.data_sources}</span>
                    </div>
                  )}
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-navy-200 bg-white p-8 text-center text-sm text-navy-600">
              No published citizen reports are available yet. Visit the Reports page to explore future publications.
            </div>
          )}
        </div>
      </section>

      <section className="bg-saffron-100 py-14 sm:py-20" aria-labelledby="join-jodo-title">
        <div className="container-custom text-center">
          <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-3xl" aria-hidden="true">
            {pageContent.join_icon || '🇮🇳'}
          </span>
          <h2
            id="join-jodo-title"
            className="text-3xl font-extrabold leading-tight text-navy-950 sm:text-5xl"
            style={{ fontFamily: 'var(--font-hindi)' }}
          >
            {pageContent.join_title || 'जोड़ो आंदोलन से जुड़ें'}
          </h2>
          <p className="mt-3 text-xl font-semibold text-navy-800 sm:text-2xl">{pageContent.join_heading || 'Join the JODO Movement'}</p>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-navy-800 sm:text-lg">
            {pageContent.join_description || 'Every voice matters. Every citizen counts. Together, we can build a more connected, transparent, and participatory India.'}
          </p>
          <p className="mx-auto mt-2 max-w-xl leading-relaxed text-navy-700" style={{ fontFamily: 'var(--font-hindi)' }}>
            {pageContent.join_hindi_description || 'हर आवाज़ मायने रखती है। हर नागरिक की गिनती होती है। आइए, साथ मिलकर भारत को जोड़ें।'}
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link to={pageContent.join_primary_button_link || '/register'} className="inline-flex items-center justify-center gap-2 rounded-xl bg-navy-900 px-6 py-3.5 font-bold text-white transition-colors hover:bg-navy-800">
              <Heart size={18} /> {pageContent.join_primary_button_text || 'Join JODO Today'}
            </Link>
            <Link to={pageContent.join_secondary_button_link || '/communities'} className="inline-flex items-center justify-center gap-2 rounded-xl border border-navy-200 bg-white px-6 py-3.5 font-bold text-navy-900 transition-colors hover:bg-navy-50">
              <Users size={18} /> {pageContent.join_secondary_button_text || 'Explore Communities'}
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
