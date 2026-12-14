import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity, ArrowRight, ArrowUpRight, BookOpen, Briefcase, Calendar,
  FileText, Globe, Handshake, Heart, HeartPulse, Leaf, MapPin, Megaphone,
  MessageCircle, Network, Shield, Sparkles, Sprout, Star, TrendingUp, Users,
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
import { StatusBadge } from '../components/common';
import { useLanguage } from '../context/LanguageContext';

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

function formatHomeDate(value, intlLocale = 'en-IN') {
  if (!value) return '';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value);

  return parsed.toLocaleDateString(intlLocale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatHomeTime(value, intlLocale = 'en-IN') {
  if (!value) return '';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '';

  return parsed.toLocaleTimeString(intlLocale, {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function resolveStatValue(item, index, autoValues) {
  const raw = item?.value;

  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return '';
  }

  if (String(raw).trim().toLowerCase() === 'auto') {
    return autoValues[index] ?? '';
  }

  return raw;
}

function hasText(value) {
  return value !== undefined && value !== null && String(value).trim() !== '';
}

function validLink(value) {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//')
    ? value
    : '';
}

export default function Home() {
  const { t, intlLocale } = useLanguage();

  const [pageContent, setPageContent] = useState({});
  const [pageLoading, setPageLoading] = useState(true);
  const [pageError, setPageError] = useState('');

  const [communities, setCommunities] = useState([]);
  const [communitiesTotal, setCommunitiesTotal] = useState(null);
  const [statesCount, setStatesCount] = useState(null);
  const [districtsCount, setDistrictsCount] = useState(null);

  const [events, setEvents] = useState([]);
  const [eventsTotal, setEventsTotal] = useState(null);

  const [issues, setIssues] = useState([]);
  const [issuesTotal, setIssuesTotal] = useState(null);
  const [issueCategoriesCount, setIssueCategoriesCount] = useState(0);

  const [reports, setReports] = useState([]);
  const [reportsTotal, setReportsTotal] = useState(null);

  const [liveLoading, setLiveLoading] = useState(true);
  const [liveError, setLiveError] = useState('');
  const [failedImages, setFailedImages] = useState({});

  const markImageFailed = (src) => {
    if (!src) return;
    setFailedImages((prev) => (prev[src] ? prev : { ...prev, [src]: true }));
  };

  useEffect(() => {
    let active = true;

    setPageLoading(true);

    getWebsitePage('home')
      .then((result) => {
        if (!active) return;
        setPageContent(result.data?.page?.content || {});
        setPageError('');
      })
      .catch(() => {
        if (!active) return;
        setPageContent({});
        setPageError('Website content could not be loaded.');
      })
      .finally(() => {
        if (active) setPageLoading(false);
      });

    const loadLiveData = async () => {
      setLiveLoading(true);

      const results = await Promise.allSettled([
        getCommunities({ per_page: 100 }),
        getEvents({ per_page: 100 }),
        getIssues({ per_page: 100 }),
        getReports({ per_page: 100 }),
        getStates(),
      ]);

      if (!active) return;

      const [
        communityResult,
        eventResult,
        issueResult,
        reportResult,
        stateResult,
      ] = results;

      if (results.every((result) => result.status === 'rejected')) {
        setLiveError('Live platform data could not be loaded right now.');
      } else {
        setLiveError('');
      }

      if (communityResult.status === 'fulfilled') {
        const payload = communityResult.value.data;
        const list = Array.isArray(payload) ? payload : (payload?.data || []);

        setCommunities(list);
        setCommunitiesTotal(payload?.total ?? list.length);
      }

      if (eventResult.status === 'fulfilled') {
        const payload = eventResult.value.data;
        const list = Array.isArray(payload) ? payload : (payload?.data || []);

        setEvents(list);
        setEventsTotal(payload?.total ?? list.length);
      }

      if (issueResult.status === 'fulfilled') {
        const payload = issueResult.value.data;
        const list = Array.isArray(payload) ? payload : (payload?.data || []);

        setIssues(list);
        setIssuesTotal(payload?.total ?? list.length);

        setIssueCategoriesCount(
          Array.isArray(payload?.categories)
            ? payload.categories.length
            : new Set(list.map((item) => item.category).filter(Boolean)).size
        );
      }

      if (reportResult.status === 'fulfilled') {
        const payload = reportResult.value.data;
        const list = Array.isArray(payload) ? payload : (payload?.data || []);

        setReports(list);
        setReportsTotal(payload?.total ?? list.length);
      }

      if (stateResult.status === 'fulfilled') {
        const payload = stateResult.value.data;
        const list = Array.isArray(payload) ? payload : (payload?.data || []);

        setStatesCount(list.length);

        setDistrictsCount(
          list.reduce(
            (total, state) => total + (Array.isArray(state.districts) ? state.districts.length : 0),
            0
          )
        );
      }

      setLiveLoading(false);
    };

    loadLiveData();

    return () => {
      active = false;
    };
  }, []);

  const communityCount = communitiesTotal;
  const stateCount = statesCount;
  const issueCount = issuesTotal;
  const eventCount = eventsTotal;
  const reportCount = reportsTotal;

  const showcaseCommunities = (
    Array.isArray(pageContent.community_showcase)
      ? pageContent.community_showcase
      : []
  )
    .map((item, index) => {
      const matched = communities.find(
        (community) => community.name === item.name
      );

      const Icon = typeof item.icon === 'string'
        ? homeIcons[item.icon]
        : item.icon;

      return {
        ...item,
        key: item.id ?? item.name ?? item.title ?? index,
        image: item.image ? resolveMediaUrl(item.image) : '',
        Icon,
        community: matched,
      };
    })
    .filter((item) => hasText(item.title) || hasText(item.name) || hasText(item.image) || Boolean(item.community));

  const homeSteps = (
    Array.isArray(pageContent.how_steps)
      ? pageContent.how_steps
      : []
  ).filter((step) => hasText(step?.title) || hasText(step?.description));

  const homeEventImages = Array.isArray(pageContent.event_images)
    ? pageContent.event_images
    : [];

  const aboutHighlights = (
    Array.isArray(pageContent.about_highlights)
      ? pageContent.about_highlights
      : []
  ).filter((feature) => hasText(feature?.title) || hasText(feature?.text));

  const previewIssues = issues.slice(0, 3);
  const upcomingEvents = events.slice(0, 3);
  const previewReports = reports.slice(0, 3);

  const resolvedIssues = issues.filter(
    (issue) => issue.status === 'Resolved'
  ).length;

  const activeIssues = issues.filter((issue) =>
    ['Open', 'In Progress', 'Under Review', 'Submitted', 'Forwarded to Relevant Authority']
      .includes(issue.status)
  ).length;

  const heroStats = (
    Array.isArray(pageContent.hero_stats)
      ? pageContent.hero_stats
      : []
  )
    .map((stat, index) => ({
      stat,
      index,
      value: resolveStatValue(stat, index, [
        communityCount,
        stateCount,
        issueCount,
        eventCount,
      ]),
    }))
    .filter(({ stat, value }) => hasText(stat?.label) && hasText(value));

  const deskItems = (
    Array.isArray(pageContent.desk_items)
      ? pageContent.desk_items
      : []
  )
    .map((item, index) => ({
      item,
      index,
      value: resolveStatValue(item, index, [
        communityCount,
        stateCount,
        issueCount,
      ]),
    }))
    .filter(({ item, value }) => hasText(item?.label) && hasText(value));

  const voiceStats = (
    Array.isArray(pageContent.voice_stats)
      ? pageContent.voice_stats
      : []
  )
    .map((item, index) => ({
      item,
      index,
      value: resolveStatValue(item, index, [
        issueCount,
        activeIssues,
        resolvedIssues,
      ]),
    }))
    .filter(({ item, value }) => hasText(item?.label) && hasText(value));

  const networkStats = (
    Array.isArray(pageContent.network_stats)
      ? pageContent.network_stats
      : []
  )
    .map((stat, index) => ({
      stat,
      index,
      value: resolveStatValue(stat, index, [
        stateCount,
        districtsCount,
        communityCount,
        eventCount,
      ]),
    }))
    .filter(({ stat, value }) => hasText(stat?.label) && hasText(value));

  const reportsStats = (
    Array.isArray(pageContent.reports_stats)
      ? pageContent.reports_stats
      : []
  )
    .map((stat, index) => ({
      stat,
      index,
      value: resolveStatValue(stat, index, [
        reportCount,
        issueCategoriesCount,
        resolvedIssues,
      ]),
    }))
    .filter(({ stat, value }) => hasText(stat?.label) && hasText(value));

  const heroTitle = hasText(pageContent.hero_title) ? t(pageContent.hero_title) : '';
  const heroTitleWords = heroTitle.trim()
    ? heroTitle.trim().split(/\s+/)
    : [];

  const heroTitleHighlight = heroTitleWords.pop() || '';

  const rawHeroBackground = pageContent.background_image
    ? resolveMediaUrl(pageContent.background_image)
    : '';
  const heroBackground = rawHeroBackground && !failedImages[rawHeroBackground]
    ? rawHeroBackground
    : '';

  const rawAboutImage = pageContent.about_image
    ? resolveMediaUrl(pageContent.about_image)
    : '';
  const aboutImage = rawAboutImage && !failedImages[rawAboutImage] ? rawAboutImage : '';

  const rawNetworkImage = pageContent.network_image
    ? resolveMediaUrl(pageContent.network_image)
    : '';
  const networkImage = rawNetworkImage && !failedImages[rawNetworkImage] ? rawNetworkImage : '';

  const heroPrimaryLink = validLink(pageContent.primary_button_link);
  const heroSecondaryLink = validLink(pageContent.secondary_button_link);
  const heroVoiceLink = validLink(pageContent.hero_voice_button_link);

  return (
    <main aria-busy={pageLoading}>
      {pageLoading && (
        <p role="status" className="container-custom py-1.5 text-xs text-navy-500">
          {t('Loading page content…')}
        </p>
      )}

      {pageError && (
        <p role="status" className="container-custom py-2 text-xs text-amber-800">
          {t(pageError)}
        </p>
      )}

      {liveError && (
        <p role="status" className="container-custom py-1 text-xs text-amber-800">
          {t(liveError)}
        </p>
      )}

      {!pageLoading && (
        hasText(pageContent.hero_title) ||
        hasText(pageContent.hero_badge) ||
        hasText(pageContent.hero_description) ||
        hasText(pageContent.hero_hindi_description) ||
        heroBackground ||
        heroStats.length > 0 ||
        hasText(pageContent.desk_badge) ||
        hasText(pageContent.desk_title) ||
        hasText(pageContent.desk_description) ||
        deskItems.length > 0
      ) && (
        <section className="relative overflow-hidden bg-warm-50 text-navy-900">
          {heroBackground && (
            <img
              src={heroBackground}
              alt=""
              onError={() => markImageFailed(heroBackground)}
              className="absolute inset-0 z-0 h-full w-full object-cover object-center"
              aria-hidden="true"
            />
          )}

          {heroBackground && (
            <div className="absolute inset-0 z-[1] bg-white/40" aria-hidden="true" />
          )}

          <div className="container-custom relative z-10 py-10 sm:py-14 lg:py-16">
            <div className="grid items-center gap-8 lg:grid-cols-[1.15fr_0.85fr]">
              <div className="text-center lg:text-left">
                {pageContent.hero_badge && (
                  <span className="badge-saffron mb-5">
                    {t(pageContent.hero_badge)}
                  </span>
                )}

                {heroTitleWords.length + (heroTitleHighlight ? 1 : 0) > 0 && (
                  <h1 className="text-4xl font-extrabold leading-tight tracking-tight text-navy-950 sm:text-5xl lg:text-6xl">
                    {heroTitleWords.join(' ')}{' '}
                    <span className="text-saffron-600">{heroTitleHighlight}</span>
                  </h1>
                )}

                {hasText(pageContent.hero_hindi_description) && (
                  <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-navy-800 sm:text-xl lg:mx-0">
                    {t(pageContent.hero_hindi_description)}
                  </p>
                )}

                {pageContent.hero_description && (
                  <p className="mx-auto mt-3 max-w-xl text-base leading-relaxed text-navy-700 lg:mx-0">
                    {t(pageContent.hero_description)}
                  </p>
                )}

                {(heroPrimaryLink || heroSecondaryLink || heroVoiceLink) && (
                  <div className="mt-8 flex flex-wrap justify-center gap-3 lg:justify-start">
                    {heroPrimaryLink && pageContent.primary_button_text && (
                      <Link to={heroPrimaryLink} className="btn-primary px-6 py-3.5 text-base">
                        <Sparkles size={19} />
                        {t(pageContent.primary_button_text)}
                      </Link>
                    )}

                    {heroSecondaryLink && pageContent.secondary_button_text && (
                      <Link to={heroSecondaryLink} className="btn-secondary bg-white px-5 py-3.5 text-navy-900">
                        <Users size={19} />
                        {t(pageContent.secondary_button_text)}
                      </Link>
                    )}

                    {heroVoiceLink && pageContent.hero_voice_button_text && (
                      <Link to={heroVoiceLink} className="btn-outline bg-white/90 px-5 py-3.5 text-navy-800">
                        <Megaphone size={19} />
                        {t(pageContent.hero_voice_button_text)}
                      </Link>
                    )}
                  </div>
                )}

                {heroStats.length > 0 && (
                  <div className="mx-auto mt-9 grid max-w-xl grid-cols-2 gap-3 lg:mx-0">
                    {heroStats.map(({ stat, index, value }) => (
                      <div
                        key={`${stat.label}-${index}`}
                        className="rounded-xl border border-navy-100 bg-white/95 px-4 py-3 text-left"
                      >
                        <p className="text-2xl font-extrabold leading-none text-navy-900">
                          {value}
                        </p>
                        <p className="mt-2 text-xs font-semibold text-navy-600 sm:text-sm">
                          {t(stat.label)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {pageContent.hero_stats_note && (
                  <p className="mx-auto mt-3 max-w-xl text-left text-xs text-navy-600 lg:mx-0">
                    {t(pageContent.hero_stats_note)}
                  </p>
                )}
              </div>

              {(pageContent.desk_badge ||
                pageContent.desk_title ||
                pageContent.desk_description ||
                deskItems.length ||
                (pageContent.desk_button_link && pageContent.desk_button_text)) && (
                <div className="mx-auto w-full max-w-md">
                  <div className="rounded-2xl border border-navy-800 bg-navy-900 p-6 text-white sm:p-8">
                    {pageContent.desk_badge && (
                      <span className="text-sm font-bold text-saffron-300">
                        {t(pageContent.desk_badge)}
                      </span>
                    )}

                    {pageContent.desk_title && (
                      <p className="mt-4 text-2xl font-bold leading-snug sm:text-3xl">
                        {t(pageContent.desk_title)}
                      </p>
                    )}

                    {pageContent.desk_description && (
                      <p className="mt-2 text-sm leading-relaxed text-navy-100">
                        {t(pageContent.desk_description)}
                      </p>
                    )}

                    {deskItems.length > 0 && (
                      <div className="mt-6 space-y-3">
                        {deskItems.map(({ item, index, value }) => (
                          <div
                            key={`${item.label}-${index}`}
                            className="flex items-center justify-between gap-3 rounded-lg bg-navy-800 px-4 py-3"
                          >
                            <span className="text-sm text-navy-100">
                              {t(item.label)}
                            </span>
                            <span className="text-right text-sm font-bold text-white">
                              {value}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {validLink(pageContent.desk_button_link) && pageContent.desk_button_text && (
                      <Link
                        to={pageContent.desk_button_link}
                        className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-white hover:text-saffron-300"
                      >
                        {t(pageContent.desk_button_text)}
                        <ArrowRight size={16} />
                      </Link>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {!pageLoading && (
        aboutImage ||
        hasText(pageContent.about_badge) ||
        hasText(pageContent.about_heading) ||
        hasText(pageContent.about_subtitle) ||
        hasText(pageContent.about_description) ||
        hasText(pageContent.about_detail) ||
        aboutHighlights.length > 0
      ) && (
        <section className="section-padding bg-white" aria-labelledby="about-jodo-title">
          <div className="container-custom">
            <div className={`grid items-center gap-10 ${aboutImage ? 'lg:grid-cols-2 lg:gap-16' : ''}`}>
              {aboutImage && (
                <div className="relative">
                  <img
                    src={aboutImage}
                    alt={pageContent.about_image_alt || ''}
                    onError={() => markImageFailed(aboutImage)}
                    className="aspect-[4/3] w-full rounded-[1.75rem] object-cover"
                    loading="lazy"
                  />

                  {(pageContent.about_image_title || pageContent.about_image_subtitle) && (
                    <div className="absolute bottom-4 left-4 rounded-xl bg-white px-4 py-3 shadow-sm sm:bottom-6 sm:left-6">
                      {pageContent.about_image_title && (
                        <p className="text-sm font-bold text-navy-900">
                          {t(pageContent.about_image_title)}
                        </p>
                      )}
                      {pageContent.about_image_subtitle && (
                        <p className="mt-0.5 text-xs text-navy-600">
                          {t(pageContent.about_image_subtitle)}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div>
                {pageContent.about_badge && (
                  <span className="badge-saffron mb-4">
                    {t(pageContent.about_badge)}
                  </span>
                )}

                {hasText(pageContent.about_heading) && (
                  <h2
                    id="about-jodo-title"
                    className="text-3xl font-extrabold tracking-tight text-navy-900 sm:text-4xl"
                  >
                    {t(pageContent.about_heading)}
                  </h2>
                )}

                {pageContent.about_subtitle && (
                  <p className="mt-3 text-lg font-semibold text-navy-700">
                    {t(pageContent.about_subtitle)}
                  </p>
                )}

                {pageContent.about_description && (
                  <p className="mt-4 leading-relaxed text-navy-700">
                    {t(pageContent.about_description)}
                  </p>
                )}

                {pageContent.about_detail && (
                  <p className="mt-3 leading-relaxed text-navy-600">
                    {t(pageContent.about_detail)}
                  </p>
                )}

                {aboutHighlights.length > 0 && (
                  <div className="mt-7 grid gap-3 sm:grid-cols-2">
                    {aboutHighlights.map((feature, index) => {
                      const Icon = homeIcons[feature.icon];

                      return (
                        <div
                          key={feature.id ?? feature.title ?? index}
                          className="flex gap-3 rounded-2xl border border-navy-100 bg-white p-4"
                        >
                          {Icon && (
                            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${highlightColors[feature.color] || ''}`}>
                              <Icon size={20} />
                            </span>
                          )}

                          <div>
                            {feature.title && (
                              <h3 className="font-bold text-navy-900">
                                {t(feature.title)}
                              </h3>
                            )}
                            {feature.text && (
                              <p className="mt-1 text-sm leading-relaxed text-navy-600">
                                {t(feature.text)}
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {validLink(pageContent.about_button_link) && pageContent.about_button_text && (
                  <Link to={pageContent.about_button_link} className="btn-primary mt-7">
                    {t(pageContent.about_button_text)}
                    <ArrowRight size={17} />
                  </Link>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {!pageLoading && (
        hasText(pageContent.how_badge) ||
        hasText(pageContent.how_heading) ||
        hasText(pageContent.how_description) ||
        homeSteps.length > 0
      ) && (
        <section className="section-padding bg-warm-50" aria-labelledby="how-it-works-title">
          <div className="container-custom">
            <div className="mb-10 flex flex-col gap-3 sm:mb-12 sm:flex-row sm:items-end sm:justify-between">
              <div>
                {pageContent.how_badge && (
                  <span className="badge-navy mb-3">{t(pageContent.how_badge)}</span>
                )}
                {pageContent.how_heading && (
                  <h2 id="how-it-works-title" className="section-title">
                    {t(pageContent.how_heading)}
                  </h2>
                )}
                {pageContent.how_description && (
                  <p className="section-subtitle">{t(pageContent.how_description)}</p>
                )}
              </div>

              {validLink(pageContent.how_button_link) && pageContent.how_button_text && (
                <Link to={pageContent.how_button_link} className="btn-outline self-start bg-white sm:self-auto">
                  {t(pageContent.how_button_text)}
                  <ArrowRight size={16} />
                </Link>
              )}
            </div>

            {homeSteps.length > 0 && (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {homeSteps.map((step, index) => {
                  const Icon = typeof step.icon === 'string'
                    ? homeIcons[step.icon]
                    : step.icon;

                  return (
                    <article
                      key={step.id ?? step.number ?? index}
                      className="rounded-2xl border border-navy-100 bg-white p-5 sm:p-6"
                    >
                      <div className="flex items-center justify-between">
                        {Icon && (
                          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-50 text-navy-800">
                            <Icon size={21} />
                          </span>
                        )}
                        {step.number && (
                          <span className="text-2xl font-extrabold text-navy-200">
                            {step.number}
                          </span>
                        )}
                      </div>

                      {step.title && (
                        <h3 className="mt-5 text-lg font-bold text-navy-900">
                          {t(step.title)}
                        </h3>
                      )}
                      {step.description && (
                        <p className="mt-2 text-sm leading-relaxed text-navy-600">
                          {t(step.description)}
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {!pageLoading && (
        hasText(pageContent.communities_badge) ||
        hasText(pageContent.communities_heading) ||
        hasText(pageContent.communities_description) ||
        showcaseCommunities.length > 0
      ) && (
        <section className="section-padding bg-white" aria-labelledby="communities-title">
          <div className="container-custom">
            <div className="mb-8 flex flex-col gap-4 sm:mb-10 sm:flex-row sm:items-end sm:justify-between">
              <div>
                {pageContent.communities_badge && (
                  <span className="badge-saffron mb-3">
                    {t(pageContent.communities_badge)}
                  </span>
                )}
                {pageContent.communities_heading && (
                  <h2 id="communities-title" className="section-title">
                    {t(pageContent.communities_heading)}
                  </h2>
                )}
                {pageContent.communities_description && (
                  <p className="section-subtitle">
                    {t(pageContent.communities_description)}
                  </p>
                )}
              </div>

              {validLink(pageContent.communities_button_link) && pageContent.communities_button_text && (
                <Link to={pageContent.communities_button_link} className="btn-outline self-start sm:self-auto">
                  {t(pageContent.communities_button_text)}
                  <ArrowRight size={16} />
                </Link>
              )}
            </div>

            {showcaseCommunities.length > 0 && (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {showcaseCommunities.map(({ key, title, image, Icon, community }) => {
                  const showImage = Boolean(image && !failedImages[image]);
                  return (
                    <Link
                      key={key}
                      to={community?.id ? `/community/${community.id}` : '/communities'}
                      className="group overflow-hidden rounded-2xl border border-navy-100 bg-white transition-colors hover:border-saffron-300"
                    >
                      {showImage && (
                        <div className="relative overflow-hidden">
                          <img
                            src={image}
                            alt={title || ''}
                            onError={() => markImageFailed(image)}
                            className="aspect-[16/10] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                            loading="lazy"
                          />
                          {community?.category && (
                            <span className="absolute left-4 top-4 rounded-full bg-white px-3 py-1 text-xs font-semibold text-navy-800">
                              {t(community.category)}
                            </span>
                          )}
                        </div>
                      )}

                    <div className="p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          {title && (
                            <h3 className="text-lg font-bold text-navy-900 group-hover:text-saffron-700">
                              {t(title)}
                            </h3>
                          )}
                          {community?.name && (
                            <p className="mt-1 text-sm font-medium text-navy-600">
                              {community.name}
                            </p>
                          )}
                        </div>

                        {Icon && (
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-navy-50 text-navy-800">
                            <Icon size={18} />
                          </span>
                        )}
                      </div>

                      {community?.description && (
                        <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-navy-600">
                          {t(community.description)}
                        </p>
                      )}

                      {community && (
                        <div className="mt-4 flex items-center justify-between border-t border-navy-100 pt-4">
                          {community.memberships_count !== undefined && (
                            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy-700">
                              <Users size={15} />
                              {t('{count} members', {
                                count: Number(community.memberships_count || 0).toLocaleString(intlLocale),
                              })}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 text-sm font-semibold text-saffron-700">
                            {t('Explore')}
                            <ArrowUpRight size={15} />
                          </span>
                        </div>
                      )}
                    </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {!pageLoading && (
        hasText(pageContent.voice_badge) ||
        hasText(pageContent.voice_heading) ||
        hasText(pageContent.voice_description) ||
        voiceStats.length > 0 ||
        hasText(pageContent.voice_cta_title) ||
        hasText(pageContent.voice_cta_description)
      ) && (
        <section className="section-padding bg-growth-50" aria-labelledby="voices-title">
          <div className="container-custom">
            <div className="mb-8 flex flex-col gap-4 sm:mb-10 sm:flex-row sm:items-end sm:justify-between">
              <div>
                {pageContent.voice_badge && (
                  <span className="badge-green mb-3">{t(pageContent.voice_badge)}</span>
                )}
                {pageContent.voice_heading && (
                  <h2 id="voices-title" className="section-title">
                    {t(pageContent.voice_heading)}
                  </h2>
                )}
                {pageContent.voice_description && (
                  <p className="section-subtitle">{t(pageContent.voice_description)}</p>
                )}
              </div>

              {validLink(pageContent.voice_button_link) && pageContent.voice_button_text && (
                <Link to={pageContent.voice_button_link} className="btn-secondary self-start bg-white sm:self-auto">
                  {t(pageContent.voice_button_text)}
                  <ArrowRight size={16} />
                </Link>
              )}
            </div>

            {voiceStats.length > 0 && (
              <div className="mb-6 grid gap-3 sm:grid-cols-3">
                {voiceStats.map(({ item, index, value }) => {
                  const voiceIcons = [Megaphone, Activity, Heart];
                  const voiceColors = [
                    'text-saffron-700 bg-saffron-100',
                    'text-navy-700 bg-navy-100',
                    'text-growth-700 bg-growth-100',
                  ];
                  const Icon = voiceIcons[index % voiceIcons.length];

                  return (
                    <div
                      key={`${item.label}-${index}`}
                      className="flex items-center gap-3 rounded-2xl border border-growth-200 bg-white p-4"
                    >
                      <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${voiceColors[index % voiceColors.length]}`}>
                        <Icon size={19} />
                      </span>
                      <div>
                        <p className="text-xl font-extrabold text-navy-900">{value}</p>
                        <p className="text-sm text-navy-600">{t(item.label)}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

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
                      {issue.status && <StatusBadge status={issue.status} />}
                      {issue.category && <span className="badge-navy">{t(issue.category)}</span>}
                    </div>

                    {issue.title && (
                      <h3 className="mt-4 text-lg font-bold leading-snug text-navy-900">
                        {issue.title}
                      </h3>
                    )}
                    {issue.description && (
                      <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-navy-600">
                        {issue.description}
                      </p>
                    )}

                    <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-navy-100 pt-4 text-sm text-navy-600">
                      {issue.suggestions_count !== undefined && (
                        <span className="inline-flex items-center gap-1.5">
                          <MessageCircle size={15} />
                          {issue.suggestions_count}
                        </span>
                      )}
                      {issue.tracking_id && (
                        <span className="text-xs font-medium text-navy-500">
                          {issue.tracking_id}
                        </span>
                      )}
                      {(issue.state?.name || issue.district?.name) && (
                        <span className="ml-auto inline-flex items-center gap-1">
                          <MapPin size={14} />
                          {issue.state?.name || issue.district?.name}
                        </span>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            ) : null}

            {(pageContent.voice_cta_title ||
              pageContent.voice_cta_description ||
              (validLink(pageContent.voice_cta_button_link) && pageContent.voice_cta_button_text)) && (
              <div className="mt-6 flex flex-col items-start justify-between gap-4 rounded-2xl bg-navy-900 p-5 text-white sm:flex-row sm:items-center sm:p-6">
                <div>
                  {pageContent.voice_cta_title && (
                    <h3 className="text-lg font-bold">{t(pageContent.voice_cta_title)}</h3>
                  )}
                  {pageContent.voice_cta_description && (
                    <p className="mt-1 text-sm text-navy-100">
                      {t(pageContent.voice_cta_description)}
                    </p>
                  )}
                </div>

                {validLink(pageContent.voice_cta_button_link) && pageContent.voice_cta_button_text && (
                  <Link to={pageContent.voice_cta_button_link} className="btn-primary shrink-0">
                    <Megaphone size={17} />
                    {t(pageContent.voice_cta_button_text)}
                  </Link>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {!pageLoading && (
        hasText(pageContent.network_badge) ||
        hasText(pageContent.network_heading) ||
        hasText(pageContent.network_description) ||
        networkStats.length > 0 ||
        Boolean(networkImage)
      ) && (
        <section className="section-padding bg-navy-50" aria-labelledby="network-title">
          <div className="container-custom">
            <div className={`grid items-center gap-8 ${networkImage ? 'lg:grid-cols-[0.9fr_1.1fr] lg:gap-14' : ''}`}>
              <div>
                {pageContent.network_badge && (
                  <span className="badge-navy mb-4">{t(pageContent.network_badge)}</span>
                )}
                {pageContent.network_heading && (
                  <h2 id="network-title" className="section-title">
                    {t(pageContent.network_heading)}
                  </h2>
                )}
                {pageContent.network_description && (
                  <p className="section-subtitle">{t(pageContent.network_description)}</p>
                )}

                {networkStats.length > 0 && (
                  <div className="mt-7 grid grid-cols-2 gap-3">
                    {networkStats.map(({ stat, index, value }) => (
                      <div key={`${stat.label}-${index}`} className="rounded-2xl border border-navy-100 bg-white p-4">
                        <p className="text-2xl font-extrabold text-navy-900">{value}</p>
                        <p className="mt-1 text-sm text-navy-600">{t(stat.label)}</p>
                      </div>
                    ))}
                  </div>
                )}

                {pageContent.network_stats_note && (
                  <p className="mt-3 text-xs leading-relaxed text-navy-600">
                    {t(pageContent.network_stats_note)}
                  </p>
                )}

                {validLink(pageContent.network_button_link) && pageContent.network_button_text && (
                  <Link to={pageContent.network_button_link} className="btn-primary mt-6">
                    <Network size={17} />
                    {t(pageContent.network_button_text)}
                  </Link>
                )}
              </div>

              {networkImage && (
                <div className="overflow-hidden rounded-[1.75rem] border border-navy-100 bg-white p-3 sm:p-5">
                  <img
                    src={networkImage}
                    alt={pageContent.network_image_alt || ''}
                    onError={() => markImageFailed(networkImage)}
                    className="w-full rounded-2xl"
                    loading="lazy"
                  />
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {!pageLoading && (
        hasText(pageContent.events_badge) ||
        hasText(pageContent.events_heading) ||
        hasText(pageContent.events_description) ||
        homeEventImages.length > 0
      ) && (
        <section className="section-padding bg-white" aria-labelledby="events-title">
          <div className="container-custom">
            <div className="mb-8 flex flex-col gap-4 sm:mb-10 sm:flex-row sm:items-end sm:justify-between">
              <div>
                {pageContent.events_badge && (
                  <span className="badge-green mb-3">{t(pageContent.events_badge)}</span>
                )}
                {pageContent.events_heading && (
                  <h2 id="events-title" className="section-title">
                    {t(pageContent.events_heading)}
                  </h2>
                )}
                {pageContent.events_description && (
                  <p className="section-subtitle">{t(pageContent.events_description)}</p>
                )}
              </div>

              {validLink(pageContent.events_button_link) && pageContent.events_button_text && (
                <Link to={pageContent.events_button_link} className="btn-outline self-start sm:self-auto">
                  {t(pageContent.events_button_text)}
                  <ArrowRight size={16} />
                </Link>
              )}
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
                  const eventTime = formatHomeTime(event.starts_at, intlLocale);
                  const imageValue = event.image || homeEventImages[index];
                  const resolvedEventImg = imageValue ? resolveMediaUrl(imageValue) : '';
                  const eventImage = resolvedEventImg && !failedImages[resolvedEventImg] ? resolvedEventImg : '';
                  const eventDate = formatHomeDate(event.starts_at, intlLocale);

                  return (
                    <article key={event.id} className="overflow-hidden rounded-2xl border border-navy-100 bg-white">
                      {eventImage && (
                        <img
                          src={eventImage}
                          alt={event.title || ''}
                          onError={() => markImageFailed(eventImage)}
                          className="aspect-[16/9] w-full object-cover"
                          loading="lazy"
                        />
                      )}

                      <div className="p-5">
                        <div className="flex flex-wrap items-center gap-2">
                          {event.category && (
                            <span className="badge-saffron">{t(event.category)}</span>
                          )}
                          {event.community?.name && (
                            <span className="badge-green">{event.community.name}</span>
                          )}
                        </div>

                        {event.title && (
                          <h3 className="mt-3 text-lg font-bold leading-snug text-navy-900">
                            {event.title}
                          </h3>
                        )}
                        {event.description && (
                          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-navy-600">
                            {event.description}
                          </p>
                        )}

                        <div className="mt-4 space-y-2 border-t border-navy-100 pt-4 text-sm text-navy-700">
                          {eventDate && (
                            <p className="flex items-start gap-2">
                              <Calendar size={15} className="mt-0.5 shrink-0 text-saffron-700" />
                              <span>{eventDate}{eventTime ? ` · ${eventTime}` : ''}</span>
                            </p>
                          )}

                          {event.venue && (
                            <p className="flex items-start gap-2">
                              <MapPin size={15} className="mt-0.5 shrink-0 text-saffron-700" />
                              <span>{event.venue}</span>
                            </p>
                          )}

                          {event.registrations_count !== undefined && (
                            <p className="flex items-center gap-2">
                              <Users size={15} className="shrink-0 text-navy-500" />
                              {t('{count} registered', {
                                count: event.registrations_count,
                              })}
                            </p>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : null}
          </div>
        </section>
      )}

      {!pageLoading && (
        hasText(pageContent.reports_badge) ||
        hasText(pageContent.reports_heading) ||
        hasText(pageContent.reports_description) ||
        reportsStats.length > 0
      ) && (
        <section className="section-padding bg-warm-50" aria-labelledby="reports-title">
          <div className="container-custom">
            <div className="mb-8 flex flex-col gap-4 sm:mb-10 sm:flex-row sm:items-end sm:justify-between">
              <div>
                {pageContent.reports_badge && (
                  <span className="badge-navy mb-3">{t(pageContent.reports_badge)}</span>
                )}
                {pageContent.reports_heading && (
                  <h2 id="reports-title" className="section-title">
                    {t(pageContent.reports_heading)}
                  </h2>
                )}
                {pageContent.reports_description && (
                  <p className="section-subtitle">{t(pageContent.reports_description)}</p>
                )}
              </div>

              {validLink(pageContent.reports_button_link) && pageContent.reports_button_text && (
                <Link to={pageContent.reports_button_link} className="btn-outline self-start bg-white sm:self-auto">
                  {t(pageContent.reports_button_text)}
                  <ArrowRight size={16} />
                </Link>
              )}
            </div>

            {reportsStats.length > 0 && (
              <div className="mb-6 grid gap-3 sm:grid-cols-3">
                {reportsStats.map(({ stat, index, value }) => {
                  const colors = [
                    'bg-navy-100 text-navy-800',
                    'bg-saffron-100 text-saffron-800',
                    'bg-growth-100 text-growth-800',
                  ];

                  return (
                    <div key={`${stat.label}-${index}`} className="flex items-center gap-3 rounded-2xl border border-navy-100 bg-white p-4">
                      <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${colors[index % colors.length]}`}>
                        <FileText size={18} />
                      </span>
                      <div>
                        <p className="text-xl font-extrabold text-navy-900">{value}</p>
                        <p className="text-sm text-navy-600">{t(stat.label)}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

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
                      {report.scope && (
                        <span className="badge-navy capitalize">{t(report.scope)}</span>
                      )}
                      {report.has_file !== undefined && (
                        <span className="badge-saffron">
                          {report.has_file ? t('Downloadable Report') : t('Insight Summary')}
                        </span>
                      )}
                    </div>

                    {report.title && (
                      <h3 className="mt-4 text-lg font-bold leading-snug text-navy-900">
                        {report.title}
                      </h3>
                    )}
                    {report.description && (
                      <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-navy-600">
                        {report.description}
                      </p>
                    )}

                    <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-navy-100 pt-4 text-sm text-navy-600">
                      {report.scope && (
                        <span className="inline-flex items-center gap-1.5 capitalize">
                          <FileText size={14} />
                          {t(report.scope)}
                        </span>
                      )}

                      {formatHomeDate(report.published_at, intlLocale) && (
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar size={14} />
                          {formatHomeDate(report.published_at, intlLocale)}
                        </span>
                      )}
                    </div>

                    {report.data_sources && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        <span className="rounded-full bg-warm-100 px-2.5 py-1 text-xs font-medium text-navy-700">
                          {report.data_sources}
                        </span>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            ) : null}
          </div>
        </section>
      )}

      {!pageLoading && (
        hasText(pageContent.join_icon) ||
        hasText(pageContent.join_title) ||
        hasText(pageContent.join_heading) ||
        hasText(pageContent.join_description) ||
        hasText(pageContent.join_hindi_description) ||
        (validLink(pageContent.join_primary_button_link) && hasText(pageContent.join_primary_button_text)) ||
        (validLink(pageContent.join_secondary_button_link) && hasText(pageContent.join_secondary_button_text))
      ) && (
        <section className="bg-saffron-100 py-14 sm:py-20" aria-labelledby="join-jodo-title">
          <div className="container-custom text-center">
            {hasText(pageContent.join_icon) && (
              <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-3xl" aria-hidden="true">
                {pageContent.join_icon}
              </span>
            )}

            {hasText(pageContent.join_title) && (
              <h2
                id="join-jodo-title"
                className="text-3xl font-extrabold leading-tight text-navy-950 sm:text-5xl"
              >
                {t(pageContent.join_title)}
              </h2>
            )}

            {hasText(pageContent.join_heading) && (
              <p className="mt-3 text-xl font-semibold text-navy-800 sm:text-2xl">
                {t(pageContent.join_heading)}
              </p>
            )}

            {hasText(pageContent.join_description) && (
              <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-navy-800 sm:text-lg">
                {t(pageContent.join_description)}
              </p>
            )}

            {hasText(pageContent.join_hindi_description) && (
              <p className="mx-auto mt-2 max-w-xl leading-relaxed text-navy-700">
                {t(pageContent.join_hindi_description)}
              </p>
            )}

            {((validLink(pageContent.join_primary_button_link) && hasText(pageContent.join_primary_button_text)) ||
              (validLink(pageContent.join_secondary_button_link) && hasText(pageContent.join_secondary_button_text))) && (
              <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                {validLink(pageContent.join_primary_button_link) && pageContent.join_primary_button_text && (
                  <Link
                    to={pageContent.join_primary_button_link}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-orange-400 !text-navy-950 px-6 py-3.5 font-bold transition-colors hover:bg-orange-500 shadow-sm"
                  >
                    <Heart size={18} />
                    <span className="!text-navy-950">
                      {t(pageContent.join_primary_button_text)}
                    </span>
                  </Link>
                )}

                {validLink(pageContent.join_secondary_button_link) && pageContent.join_secondary_button_text && (
                  <Link
                    to={pageContent.join_secondary_button_link}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-navy-200 bg-white px-6 py-3.5 font-bold text-navy-900 transition-colors hover:bg-navy-50"
                  >
                    <Users size={18} />
                    {t(pageContent.join_secondary_button_text)}
                  </Link>
                )}
              </div>
            )}
          </div>
        </section>
      )}
    </main>
  );
}