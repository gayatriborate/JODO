
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Heart, Users, Globe, Lightbulb, Target, Shield,
  BookOpen, Megaphone, TrendingUp, ArrowRight, Eye, Compass,
  Network, Landmark, Scale, Star, Handshake, Sprout,
  MessageCircle, Flag, CheckCircle2,
} from 'lucide-react';
import { PageHeader } from '../components/common';
import { communities as catalogCommunities } from '../data/communities';
import { indianStates } from '../data/india';
import {
  getCommunities,
  getStates,
  getWebsitePage,
  resolveMediaUrl,
} from '../services/userFeatures';

const reasons = [
  {
    icon: Users,
    title: 'Community-Centered',
    desc: 'Over 100 communities built around professions, causes, and social groups.',
    color: 'bg-orange-100 text-orange-600',
  },
  {
    icon: Globe,
    title: 'Pan-India Reach',
    desc: 'Citizens from all 36 States and Union Territories, urban and rural.',
    color: 'bg-blue-100 text-blue-600',
  },
  {
    icon: Shield,
    title: 'Citizen-First, Not Partisan',
    desc: 'A platform focused on people, public issues, and positive change.',
    color: 'bg-green-100 text-green-600',
  },
  {
    icon: BookOpen,
    title: 'Transparency & Insights',
    desc: 'Citizen concerns transformed into transparent reports and insights.',
    color: 'bg-purple-100 text-purple-600',
  },
  {
    icon: Lightbulb,
    title: 'Inclusive by Design',
    desc: 'Multi-language support for citizens from every background.',
    color: 'bg-yellow-100 text-yellow-600',
  },
  {
    icon: Heart,
    title: 'Free & Open',
    desc: 'A platform designed to give every citizen an equal opportunity.',
    color: 'bg-rose-100 text-rose-600',
  },
];

const approaches = [
  {
    icon: Compass,
    title: 'Ground-Up Design',
    desc: 'JODO is built by listening to citizens first. Features are inspired by real needs and everyday challenges.',
  },
  {
    icon: Scale,
    title: 'Balanced & Neutral',
    desc: 'The platform serves all citizens equally, without favouring any political party, religion, or ideology.',
  },
  {
    icon: Landmark,
    title: 'Democratic Participation',
    desc: 'Every feature encourages community discussions, raising issues, and meaningful participation.',
  },
  {
    icon: Star,
    title: 'Continuous Evolution',
    desc: 'JODO evolves with its citizens through feedback, new communities, features, and regions.',
  },
];

const participation = [
  {
    icon: Megaphone,
    title: 'Raise Issues',
    desc: 'Report local problems, infrastructure gaps, and governance concerns.',
  },
  {
    icon: Users,
    title: 'Join Communities',
    desc: 'Connect with people from your profession or social group.',
  },
  {
    icon: MessageCircle,
    title: 'Attend Events',
    desc: 'Participate in workshops, public meetings, and community events.',
  },
  {
    icon: TrendingUp,
    title: 'View Reports',
    desc: 'Explore citizen insights and community summaries.',
  },
];

const aboutIcons = {
  book: BookOpen,
  compass: Compass,
  globe: Globe,
  heart: Heart,
  handshake: Handshake,
  landmark: Landmark,
  lightbulb: Lightbulb,
  megaphone: Megaphone,
  network: Network,
  scale: Scale,
  shield: Shield,
  sprout: Sprout,
  star: Star,
  trending: TrendingUp,
  users: Users,
};

const reasonColors = {
  'bg-orange-100 text-orange-600': 'bg-orange-100 text-orange-600',
  'bg-blue-100 text-blue-600': 'bg-blue-100 text-blue-600',
  'bg-green-100 text-green-600': 'bg-green-100 text-green-600',
  'bg-purple-100 text-purple-600': 'bg-purple-100 text-purple-600',
  'bg-yellow-100 text-yellow-600': 'bg-yellow-100 text-yellow-600',
  'bg-rose-100 text-rose-600': 'bg-rose-100 text-rose-600',
  blue: 'bg-blue-100 text-blue-600',
  green: 'bg-green-100 text-green-600',
  orange: 'bg-orange-100 text-orange-600',
  purple: 'bg-purple-100 text-purple-600',
  rose: 'bg-rose-100 text-rose-600',
  yellow: 'bg-yellow-100 text-yellow-600',
};

const purposeColors = {
  blue: 'text-sky-400',
  green: 'text-green-400',
  orange: 'text-orange-400',
};

const defaultJourneyStats = [
  { label: 'Active communities', value: 'auto' },
  { label: 'States and Union Territories', value: 'auto' },
  { label: 'Districts available to select', value: 'auto' },
];

function resolveAboutStatValue(item, index, autoValues) {
  const raw = item?.value;
  if (raw !== undefined && raw !== null && String(raw).trim() !== '' && String(raw).trim().toLowerCase() !== 'auto') {
    return raw;
  }
  return autoValues[index] ?? 0;
}

const participationRoutes = ['/peoples-voice', '/communities', '/events', '/reports'];

function getParticipationLink(item, index) {
  if (typeof item?.link === 'string' && item.link.startsWith('/')) {
    return item.link;
  }
  const title = String(item?.title || '').toLowerCase();
  if (title.includes('issue') || title.includes('voice')) return '/peoples-voice';
  if (title.includes('communit')) return '/communities';
  if (title.includes('event')) return '/events';
  if (title.includes('report') || title.includes('insight')) return '/reports';
  return participationRoutes[index] || '/communities';
}

export default function About() {
  const [pageContent, setPageContent] = useState({});
  const [pageLoading, setPageLoading] = useState(true);
  const [pageError, setPageError] = useState('');
  const [communitiesCount, setCommunitiesCount] = useState(null);
  const [statesCount, setStatesCount] = useState(null);

  useEffect(() => {
    let active = true;
    setPageLoading(true);
    Promise.allSettled([
      getWebsitePage('about'),
      getCommunities({ per_page: 1 }),
      getStates(),
    ])
      .then(([pageResult, commResult, stateResult]) => {
        if (!active) return;
        if (pageResult.status === 'fulfilled') {
          setPageContent(pageResult.value.data?.page?.content || {});
          setPageError('');
        } else {
          setPageError('Website content could not be refreshed; showing the saved page defaults.');
        }

        if (commResult.status === 'fulfilled') {
          const commData = commResult.value.data;
          const total = commData?.total ?? (Array.isArray(commData) ? commData.length : commData?.data?.length);
          if (typeof total === 'number') setCommunitiesCount(total);
        }

        if (stateResult.status === 'fulfilled') {
          const stateList = stateResult.value.data?.data || [];
          if (stateList.length > 0) setStatesCount(stateList.length);
        }
      })
      .finally(() => {
        if (active) setPageLoading(false);
      });
    return () => { active = false; };
  }, []);

  const districtCount = indianStates.reduce(
    (total, state) => total + state.districts.length,
    0
  );
  const communityCount = communitiesCount ?? catalogCommunities.length;
  const stateCount = statesCount ?? indianStates.length;
  const heroTitle = (pageContent.hero_title || 'About JODO').trim().split(/\s+/);
  const heroTitleEnd = heroTitle.slice(1).join(' ');
  const pageReasons = Array.isArray(pageContent.reasons) ? pageContent.reasons : reasons;
  const pageApproaches = Array.isArray(pageContent.approaches) ? pageContent.approaches : approaches;
  const pageParticipation = Array.isArray(pageContent.participation_items) ? pageContent.participation_items : [
    { image: '/images/about/raise-issue.jpg', title: 'Raise Issues', desc: 'Report local problems, infrastructure gaps, and governance failures.' },
    { image: '/images/about/join-communities.jpg', title: 'Join Communities', desc: 'Connect with peers from your profession or social group across India.' },
    { image: '/images/about/attend-events.jpg', title: 'Attend Events', desc: 'Participate in town halls, workshops, and community meets.' },
    { image: '/images/about/view-report.jpg', title: 'View Reports', desc: 'Access transparent, data-driven citizen insights and community summaries.' },
  ];
  const pageCollaborationCommunities = Array.isArray(pageContent.collaboration_communities) ? pageContent.collaboration_communities : [
    { label: 'Kisan Jodo', members: '12,450', image: '/images/about/kisan-jodo.jpg' },
    { label: 'Yuva Jodo', members: '18,920', image: '/images/about/yuva-jodo.jpg' },
    { label: 'Mahila Jodo', members: '15,600', image: '/images/about/mahila-jodo.jpg' },
    { label: 'Citizen Jodo', members: '25,600', image: '/images/about/citizen-jodo.jpg' },
  ];
  const pageJourneySteps = Array.isArray(pageContent.journey_steps) ? pageContent.journey_steps : [
    { number: '01', title: 'Listen', description: 'Citizens describe a local concern in their own words.' },
    { number: '02', title: 'Connect', description: 'They find a community that works on that topic.' },
    { number: '03', title: 'Gather', description: 'Events and discussions bring people together.' },
    { number: '04', title: 'Share', description: 'Reports summarize conversations and insights.' },
  ];
  const pageJourneyStats = Array.isArray(pageContent.journey_stats) ? pageContent.journey_stats : defaultJourneyStats;
  const values = Array.isArray(pageContent.values) ? pageContent.values : [
    { title: 'Inclusive participation', description: 'Every citizen deserves the opportunity to be heard.' },
    { title: 'Community first', description: 'Meaningful change grows from connected communities.' },
    { title: 'Transparency', description: 'Open, accountable participation builds public trust.' },
  ];
  const purposeHighlights = Array.isArray(pageContent.purpose_highlights) ? pageContent.purpose_highlights : [
    { title: 'Amplify Voices', description: 'Give every citizen a platform to speak up.', icon: 'megaphone', color: 'orange' },
    { title: 'Build Bridges', description: 'Connect communities across India.', icon: 'network', color: 'blue' },
    { title: 'Drive Change', description: 'Turn citizen concerns into action.', icon: 'trending', color: 'green' },
  ];
  const meaningItems = Array.isArray(pageContent.meaning_items) ? pageContent.meaning_items : [
    { emoji: '🤝', title: 'Connect', translation: 'जोड़ना' },
    { emoji: '📢', title: 'Voice', translation: 'आवाज़' },
    { emoji: '🌱', title: 'Grow', translation: 'विकास' },
  ];
  const ctaHeading = pageContent.cta_title || pageContent.cta_local_description || 'आइए, भारत को जोड़ें।';
  const showCtaLocalSubheading = Boolean(
    pageContent.cta_local_description &&
    pageContent.cta_title &&
    pageContent.cta_local_description.trim() !== pageContent.cta_title.trim()
  );

  return (
    <div className="overflow-hidden bg-white" aria-busy={pageLoading}>
      {pageLoading && <p role="status" className="container-custom py-1.5 text-xs text-navy-500">Loading page content…</p>}
      {pageError && <p role="status" className="container-custom py-2 text-xs text-amber-800">{pageError}</p>}

      {/* ABOUT INTRO WITH INDIA GATE BACKGROUND */}
      <section className="relative min-h-[430px] flex items-center overflow-hidden">
        <img
          src={resolveMediaUrl(pageContent.hero_image || '/images/india-gate1.avif')}
          alt="India Gate and Indian citizens"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />

        <div className="absolute inset-0 bg-gradient-to-r from-white via-white/90 to-white/20" />

        <div className="container-custom mx-auto relative z-10 px-5 py-20">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-orange-100 px-5 py-2 text-sm font-bold text-orange-700 mb-5">
              {pageContent.hero_badge || '🇮🇳 JODO के बारे में'}
            </span>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-navy-900 leading-tight">
              {heroTitle[0]} <span className="text-orange-500">{heroTitleEnd}</span>
            </h1>

            <div className="w-20 h-1.5 rounded-full bg-orange-500 mt-5" />

            <p className="mt-6 text-lg sm:text-xl text-navy-700 leading-relaxed">
              {pageContent.hero_description || "JODO (जोड़ो) is India's citizen participation platform — connecting communities, amplifying voices, and empowering every citizen to shape the future of the nation."}
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <Link to={pageContent.hero_primary_button_link || '/communities'} className="btn-primary">
                {pageContent.hero_primary_button_text || 'Explore Communities'} <ArrowRight size={18} />
              </Link>
              <Link
                to={pageContent.hero_secondary_button_link || '/register'}
                className="inline-flex items-center gap-2 rounded-xl border border-navy-200 bg-white/90 px-6 py-3 font-bold text-navy-800 hover:bg-navy-50 transition"
              >
                {pageContent.hero_secondary_button_text || 'Join JODO'}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* WHAT IS JODO */}
     
{/* WHAT IS JODO */}
<section className="section-padding bg-white">
  <div className="container-custom mx-auto">
    <div className="grid md:grid-cols-2 gap-14 items-center">

      <div>
        <span className="badge-saffron mb-4 inline-flex">
          {pageContent.overview_badge || '🪷 What is JODO?'}
        </span>

        <h2 className="section-title">
          {pageContent.overview_title || 'A Platform for Every Citizen'}
        </h2>

        <p className="section-subtitle">
          {pageContent.overview_description || 'JODO — meaning "Connect" in Hindi — is a first-of-its-kind digital platform built for India’s citizens to raise issues, share ideas, build communities, and participate meaningfully in the life of the nation.'}
        </p>

        <p className="mt-4 text-navy-500 leading-relaxed">
          {pageContent.overview_extra_description || "From farmers in Rajasthan to software developers in Bengaluru, from teachers in Bihar to doctors in Kerala — JODO brings India's incredible diversity under one roof. With over 100 professional and social communities, a voice platform for citizen issues, pan-India events, and data-driven insights, JODO makes civic participation accessible, inclusive, and impactful."}
        </p>
      </div>

      <div className="rounded-3xl border border-navy-100 bg-orange-50 p-8 sm:p-10">
        <h3
          className="text-2xl font-bold text-navy-900 mb-4"
          style={{ fontFamily: 'var(--font-hindi)' }}
        >
          {pageContent.meaning_title || 'जोड़ो का मतलब'}
        </h3>

        <p
          className="text-navy-600 leading-relaxed"
          style={{ fontFamily: 'var(--font-hindi)' }}
        >
          {pageContent.meaning_description || '"जोड़ो" का अर्थ है — जोड़ना, जुड़ना, साथ आना। JODO एक ऐसा मंच है जो भारत के नागरिकों को एक-दूसरे से, अपने समुदायों से, और अपने देश की प्रगति से जोड़ता है।'}
        </p>

        <div className="mt-8 grid grid-cols-3 gap-4 text-center">
        {meaningItems.map((item) => (
          <div key={item.title}>
            <span className="text-4xl">{item.emoji}</span>
            <p className="text-sm font-semibold text-navy-800 mt-2">{item.title}</p>
            <p className="text-xs text-navy-500">{item.translation}</p>
          </div>
        ))}
        </div>
      </div>

    </div>
  </div>
</section>


      {/* VISION & MISSION */}
      <section className="section-padding bg-gradient-to-b from-orange-50/70 to-white">
        <div className="container-custom mx-auto">
          <div className="text-center mb-12">
            <span className="badge-saffron mb-4 inline-flex">{pageContent.direction_badge || 'Our Direction'}</span>
            <h2 className="section-title">{pageContent.direction_heading || 'Our Vision & Mission'}</h2>
            <p className="section-subtitle mx-auto text-center">
              {pageContent.direction_description || 'Building a connected, inclusive, and participative India.'}
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-7">
            <div className="relative overflow-hidden rounded-3xl border border-orange-100 bg-white p-8 sm:p-10 shadow-sm">
              <div className="absolute -right-8 -top-8 w-40 h-40 rounded-full bg-orange-50" />
              <div className="relative">
                <div className="w-16 h-16 rounded-2xl bg-orange-100 flex items-center justify-center mb-6">
                  <Eye size={32} className="text-orange-600" />
                </div>
                <h3 className="text-2xl font-extrabold text-navy-900">{pageContent.vision_heading || 'Our Vision'}</h3>
                <p className="text-orange-600 font-semibold mt-1">{pageContent.vision_local_heading || 'हमारा दृष्टिकोण'}</p>
                <p className="mt-5 text-navy-600 leading-relaxed text-lg">
                  {pageContent.vision || "To build a connected India where every citizen's voice is heard, every community is empowered, and civic participation becomes a way of life — not a privilege, but a right."}
                </p>
              </div>
            </div>

            <div className="relative overflow-hidden rounded-3xl border border-green-100 bg-white p-8 sm:p-10 shadow-sm">
              <div className="absolute -right-8 -top-8 w-40 h-40 rounded-full bg-green-50" />
              <div className="relative">
                <div className="w-16 h-16 rounded-2xl bg-green-100 flex items-center justify-center mb-6">
                  <Target size={32} className="text-green-600" />
                </div>
                <h3 className="text-2xl font-extrabold text-navy-900">{pageContent.mission_heading || 'Our Mission'}</h3>
                <p className="text-green-600 font-semibold mt-1">{pageContent.mission_local_heading || 'हमारा मिशन'}</p>
                <p className="mt-5 text-navy-600 leading-relaxed text-lg">
                  {pageContent.mission || "To create an inclusive digital platform that connects India's diverse communities, amplifies grassroots voices, and transforms citizen concerns into actionable insights."}
                </p>
              </div>
            </div>

            <div className="relative overflow-hidden rounded-3xl border border-navy-100 bg-white p-8 sm:p-10 shadow-sm">
              <div className="relative">
                <div className="w-16 h-16 rounded-2xl bg-navy-100 flex items-center justify-center mb-6">
                  <Heart size={32} className="text-navy-700" />
                </div>
                <h3 className="text-2xl font-extrabold text-navy-900">{pageContent.values_heading || 'Our Values'}</h3>
                <p className="text-navy-600 font-semibold mt-1">{pageContent.values_description || 'The principles that guide our work.'}</p>
                <ul className="mt-5 space-y-3">
                  {values.map((value) => (
                    <li key={value.title}>
                      <p className="font-bold text-navy-800">{value.title}</p>
                      <p className="text-sm text-navy-600">{value.description}</p>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* PURPOSE */}
      <section className="section-padding bg-navy-950 text-white">
        <div className="container-custom mx-auto">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div>
              <span className="inline-flex rounded-full bg-white/10 text-orange-300 px-4 py-2 text-sm font-bold mb-5">
                {pageContent.purpose_badge || '🎯 Our Purpose'}
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold">
                {pageContent.purpose_title || 'Why Does JODO Exist?'}
              </h2>
              <p className="mt-5 text-navy-200 text-lg leading-relaxed">
                {pageContent.purpose_description || 'India is a nation of 1.4 billion voices — but many go unheard. Communities across the country face challenges every day: broken roads, teacher shortages, environmental hazards, and labour rights concerns. JODO exists to bridge the gap between citizens and change. It gives every Indian a platform to connect, share concerns, and participate in building a better nation.'}
              </p>
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              {purposeHighlights.map((item) => {
                const Icon = aboutIcons[item.icon] || Star;
                return (
                <div key={item.title} className="rounded-2xl bg-white/5 border border-white/10 p-5 text-center">
                  <Icon size={34} className={`mx-auto ${purposeColors[item.color] || purposeColors.orange}`} />
                  <h4 className="font-bold mt-4">{item.title}</h4>
                  <p className="text-sm text-navy-300 mt-2">{item.description}</p>
                </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* WHY JODO */}
      <section className="section-padding bg-white">
        <div className="container-custom mx-auto">
          <div className="text-center mb-12">
            <span className="badge-saffron mb-4 inline-flex">{pageContent.why_badge || '💡 Why JODO?'}</span>
            <h2 className="section-title">{pageContent.why_heading || 'Why India Needs JODO'}</h2>
            <p className="section-subtitle mx-auto text-center">
              {pageContent.why_description || 'A people-first platform for a stronger, more connected India.'}
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {pageReasons.map(({ icon, title, desc, color }) => {
              const Icon = typeof icon === 'string' ? aboutIcons[icon] || Users : icon;
              return (
              <div key={title} className="group rounded-3xl border border-navy-100 bg-white p-7 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300">
                <div className={`w-14 h-14 rounded-2xl flex items-center justify-center ${reasonColors[color] || reasonColors.orange}`}>
                  <Icon size={28} />
                </div>
                <h3 className="mt-5 text-lg font-extrabold text-navy-900">{title}</h3>
                <p className="mt-3 text-sm text-navy-500 leading-relaxed">{desc}</p>
              </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* APPROACH */}
      <section className="section-padding bg-warm-50">
        <div className="container-custom mx-auto">
          <div className="text-center mb-12">
            <span className="badge-navy mb-4 inline-flex">{pageContent.approach_badge || '🧭 Our Approach'}</span>
            <h2 className="section-title">{pageContent.approach_heading || 'How We Build JODO'}</h2>
            <p className="section-subtitle mx-auto text-center">
              {pageContent.approach_description || 'Every feature is designed with citizens and their needs in mind.'}
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            {pageApproaches.map(({ icon, title, desc }) => {
              const Icon = typeof icon === 'string' ? aboutIcons[icon] || Compass : icon;
              return (
              <div key={title} className="rounded-3xl bg-white border border-navy-100 p-7 flex gap-5 shadow-sm hover:shadow-lg transition">
                <div className="w-14 h-14 rounded-2xl bg-orange-50 text-orange-600 flex items-center justify-center shrink-0">
                  <Icon size={28} />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-navy-900">{title}</h3>
                  <p className="mt-2 text-navy-500 text-sm leading-relaxed">{desc}</p>
                </div>
              </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* PARTICIPATION */}
    
{/* CITIZEN PARTICIPATION */}
<section className="section-padding bg-white">
  <div className="container-custom mx-auto">

    <div className="text-center mb-12">
      <span className="badge-green mb-4 inline-flex">
        {pageContent.participation_badge || '✊ Citizen Participation'}
      </span>

      <h2 className="section-title mx-auto">
        {pageContent.participation_heading || 'Your Platform, Your Power'}
      </h2>

      <p className="section-subtitle mx-auto text-center">
        {pageContent.participation_description || "JODO puts the power of participation in your hands. Here's what you can do."}
      </p>
    </div>

    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
      {pageParticipation.map((item, index) => (
        <Link
          key={item.title}
          to={getParticipationLink(item, index)}
          className="group block overflow-hidden rounded-3xl border border-navy-100 bg-white shadow-sm hover:shadow-xl hover:-translate-y-2 transition-all duration-300"
        >
          <div className="h-48 overflow-hidden">
            <img
              src={resolveMediaUrl(item.image)}
              alt={item.title}
              className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
              loading="lazy"
            />
          </div>

          <div className="p-6">
            <h3 className="text-lg font-bold text-navy-900">
              {item.title}
            </h3>

            <p className="mt-3 text-sm text-navy-500 leading-relaxed">
              {item.desc}
            </p>

            <div className="mt-5 flex items-center gap-2 text-orange-600 font-semibold text-sm group-hover:gap-3 transition-all">
              Explore <ArrowRight size={16} />
            </div>
          </div>
        </Link>
      ))}
    </div>

  </div>
</section>


      {/* COMMUNITY COLLABORATION */}
      
<section className="section-padding bg-gradient-to-r from-orange-100 via-orange-50 to-green-50">
  <div className="container-custom mx-auto">
    <div className="grid lg:grid-cols-2 gap-12 items-center">

      {/* Left Content */}
      <div>
        <span className="badge-saffron mb-4 inline-flex">
          {pageContent.collaboration_badge || '🤝 Community Collaboration'}
        </span>

        <h2 className="text-3xl sm:text-4xl font-extrabold text-navy-900">
          {pageContent.collaboration_heading || 'Stronger Together'}
        </h2>

        <p className="mt-2 text-lg text-orange-700 font-semibold">
          {pageContent.collaboration_subtitle || 'साथ मिलकर हम मज़बूत हैं'}
        </p>

        <p className="mt-5 leading-relaxed text-navy-700">
          {pageContent.collaboration_description || "JODO believes that real change happens when communities work together. When a farmer in Punjab connects with a farmer in Tamil Nadu, when a nurse in Jharkhand shares insights with a doctor in Delhi — that's when India truly becomes one."}
        </p>

        <p className="mt-4 text-navy-600 leading-relaxed">
          {pageContent.collaboration_extra_description || 'Our community collaboration model encourages cross-community dialogue, joint events, shared reports, and collective advocacy.'}
        </p>

        <Link to={pageContent.collaboration_button_link || '/communities'} className="btn-primary mt-7">
          {pageContent.collaboration_button_text || 'Explore Communities'} <ArrowRight size={18} />
        </Link>
      </div>

      {/* Right Side - Four Community Image Cards */}
      <div className="grid grid-cols-2 gap-4">

        {pageCollaborationCommunities.map((c) => (
          <div
            key={c.label}
            className="group overflow-hidden rounded-3xl border border-white bg-white shadow-md transition-all duration-300 hover:-translate-y-2 hover:shadow-xl"
          >
            <div className="h-36 sm:h-44 overflow-hidden">
              <img
                src={resolveMediaUrl(c.image)}
                alt={c.label}
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                loading="lazy"
              />
            </div>

            <div className="p-4 text-center">
              <h3 className="font-extrabold text-navy-900">
                {c.label}
              </h3>

              <p className="mt-1 text-sm text-navy-500">
                {c.members} members
              </p>
            </div>
          </div>
        ))}

      </div>
    </div>
  </div>
</section>


      {/* TIMELINE & STATS */}
      <section className="section-padding bg-white">
        <div className="container-custom mx-auto">
          <div className="text-center mb-12">
            <span className="badge-navy mb-4 inline-flex">{pageContent.journey_badge || 'Our Journey'}</span>
            <h2 className="section-title">{pageContent.journey_heading || 'How Participation Unfolds'}</h2>
            <p className="section-subtitle mx-auto text-center">
              {pageContent.journey_description || 'From listening to citizens to sharing community insights.'}
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {pageJourneySteps.map((step) => (
              <div key={step.number} className="rounded-3xl border border-navy-100 p-7">
                <span className="text-4xl font-extrabold text-orange-500">{step.number}</span>
                <h3 className="mt-4 text-xl font-bold text-navy-900">{step.title}</h3>
                <p className="mt-2 text-sm text-navy-500 leading-relaxed">{step.description}</p>
              </div>
            ))}
          </div>

          <div className="mt-10 grid sm:grid-cols-3 gap-5">
            {pageJourneyStats.map((stat, index) => (
              <div key={`${stat.label}-${index}`} className="rounded-3xl bg-navy-900 text-white p-7 text-center">
                <p className="text-4xl font-extrabold text-orange-400">
                  {resolveAboutStatValue(stat, index, [communityCount, stateCount, districtCount])}
                </p>
                <p className="mt-2 text-sm text-navy-200">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="section-padding bg-navy-950 text-white text-center">
        <div className="container-custom mx-auto">
          <span className="text-4xl">🇮🇳</span>
          <h2
            className="mt-5 text-3xl sm:text-5xl font-extrabold"
            style={{ fontFamily: 'var(--font-hindi)' }}
          >
            {ctaHeading}
          </h2>
          {showCtaLocalSubheading && (
            <p
              className="mt-3 text-lg sm:text-xl font-semibold text-orange-300"
              style={{ fontFamily: 'var(--font-hindi)' }}
            >
              {pageContent.cta_local_description}
            </p>
          )}
          <p className="mt-4 text-navy-300 text-lg max-w-xl mx-auto">
            {pageContent.cta_description || 'Join citizens building a connected India through JODO.'}
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-4">
            <Link to={pageContent.cta_primary_button_link || '/register'} className="btn-primary text-lg px-8 py-4">
              {pageContent.cta_primary_button_text || 'Join JODO'} <ArrowRight size={18} />
            </Link>
            <Link
              to={pageContent.cta_secondary_button_link || '/communities'}
              className="btn-secondary !border-white/20 !text-white hover:!bg-white/10 text-lg px-8 py-4"
            >
              {pageContent.cta_secondary_button_text || 'Explore Communities'}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
