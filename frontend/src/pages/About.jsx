
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Heart,
  Users,
  Globe,
  Lightbulb,
  Target,
  Shield,
  BookOpen,
  Megaphone,
  TrendingUp,
  ArrowRight,
  Eye,
  Compass,
  Network,
  Landmark,
  Scale,
  Star,
  Handshake,
  Sprout,
  MessageCircle,
} from 'lucide-react';

import {
  getCommunities,
  getStates,
  getWebsitePage,
  resolveMediaUrl,
} from '../services/userFeatures';

import { useLanguage } from '../context/LanguageContext';

// CMS icon mapping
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
  target: Target,
  eye: Eye,
  message: MessageCircle,
};

// Styling mappings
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

// Helpers
function hasText(value) {
  return (
    value !== undefined &&
    value !== null &&
    String(value).trim() !== ''
  );
}

function hasItems(value) {
  return Array.isArray(value) && value.length > 0;
}

function getInternalLink(value) {
  if (
    typeof value === 'string' &&
    value.startsWith('/') &&
    !value.startsWith('//')
  ) {
    return value;
  }

  return '';
}

function getCmsIcon(icon) {
  if (typeof icon !== 'string') return null;
  return aboutIcons[icon.toLowerCase()] || null;
}

function resolveAboutStatValue(item, index, autoValues) {
  const raw = item?.value;

  if (!hasText(raw)) return '';

  if (String(raw).trim().toLowerCase() === 'auto') {
    return autoValues[index] ?? '';
  }

  return raw;
}

function getApiList(response) {
  const payload = response?.data;

  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.states)) return payload.states;
  if (Array.isArray(payload?.communities)) return payload.communities;

  return [];
}

export default function About() {
  const { t } = useLanguage();

  const [pageContent, setPageContent] = useState({});
  const [pageLoading, setPageLoading] = useState(true);
  const [pageError, setPageError] = useState('');

  const [communitiesCount, setCommunitiesCount] = useState(null);
  const [statesCount, setStatesCount] = useState(null);
  const [districtCount, setDistrictCount] = useState(null);
  const [failedImages, setFailedImages] = useState({});

  const markImageFailed = (src) => {
    if (!src) return;
    setFailedImages((prev) => (prev[src] ? prev : { ...prev, [src]: true }));
  };

  useEffect(() => {
    let active = true;

    async function loadAboutPage() {
      setPageLoading(true);

      const results = await Promise.allSettled([
        getWebsitePage('about'),
        getCommunities({ per_page: 1 }),
        getStates(),
      ]);

      if (!active) return;

      const [pageResult, communityResult, stateResult] = results;

      // CMS content
      if (pageResult.status === 'fulfilled') {
        const content = pageResult.value?.data?.page?.content;

        setPageContent(
          content && typeof content === 'object' && !Array.isArray(content)
            ? content
            : {}
        );

        setPageError('');
      } else {
        // Never show hardcoded defaults if CMS cannot load.
        setPageContent({});
        setPageError('Website content could not be loaded.');
      }

      // Live community count
      if (communityResult.status === 'fulfilled') {
        const response = communityResult.value;
        const payload = response?.data;
        const list = getApiList(response);

        const total =
          payload?.total ??
          payload?.meta?.total ??
          payload?.pagination?.total ??
          list.length;

        setCommunitiesCount(
          Number.isFinite(Number(total)) ? Number(total) : null
        );
      } else {
        setCommunitiesCount(null);
      }

      // Live state and district counts
      if (stateResult.status === 'fulfilled') {
        const list = getApiList(stateResult.value);

        setStatesCount(list.length);

        const districts = list.reduce((total, state) => {
          if (Array.isArray(state?.districts)) {
            return total + state.districts.length;
          }

          const count = Number(state?.districts_count);

          return total + (
            Number.isFinite(count) && count >= 0 ? count : 0
          );
        }, 0);

        setDistrictCount(
          list.length > 0 ? districts : null
        );
      } else {
        setStatesCount(null);
        setDistrictCount(null);
      }

      setPageLoading(false);
    }

    loadAboutPage();

    return () => {
      active = false;
    };
  }, []);

  // CMS fields
  const heroTitle = hasText(pageContent.hero_title)
    ? t(pageContent.hero_title).trim().split(/\s+/)
    : [];

  const heroTitleStart = heroTitle[0] || '';
  const heroTitleEnd = heroTitle.slice(1).join(' ');

  const pageReasons = (
    Array.isArray(pageContent.reasons)
      ? pageContent.reasons
      : []
  ).filter((item) => hasText(item?.title) || hasText(item?.desc || item?.description));

  const pageApproaches = (
    Array.isArray(pageContent.approaches)
      ? pageContent.approaches
      : []
  ).filter((item) => hasText(item?.title) || hasText(item?.desc || item?.description));

  const pageParticipation = (
    Array.isArray(pageContent.participation_items)
      ? pageContent.participation_items
      : []
  ).filter((item) => hasText(item?.title) || hasText(item?.desc || item?.description) || hasText(item?.image));

  const pageCollaborationCommunities = (
    Array.isArray(pageContent.collaboration_communities)
      ? pageContent.collaboration_communities
      : []
  ).filter((item) => hasText(item?.label || item?.title) || hasText(item?.members) || hasText(item?.image));

  const pageJourneySteps = (
    Array.isArray(pageContent.journey_steps)
      ? pageContent.journey_steps
      : []
  ).filter((step) => hasText(step?.number) || hasText(step?.title) || hasText(step?.description));

  const rawPageJourneyStats = Array.isArray(pageContent.journey_stats)
    ? pageContent.journey_stats
    : [];

  const values = (
    Array.isArray(pageContent.values)
      ? pageContent.values
      : []
  ).filter((value) => hasText(value?.title) || hasText(value?.description));

  const purposeHighlights = (
    Array.isArray(pageContent.purpose_highlights)
      ? pageContent.purpose_highlights
      : []
  ).filter((item) => hasText(item?.title) || hasText(item?.description));

  const meaningItems = (
    Array.isArray(pageContent.meaning_items)
      ? pageContent.meaning_items
      : []
  ).filter((item) => hasText(item?.emoji) || hasText(item?.title) || hasText(item?.translation));

  const communityCount = communitiesCount;
  const stateCount = statesCount;

  const autoValues = [
    communityCount,
    stateCount,
    districtCount,
  ];

  const pageJourneyStats = rawPageJourneyStats
    .map((stat, index) => ({
      stat,
      index,
      value: resolveAboutStatValue(stat, index, autoValues),
    }))
    .filter(({ stat, value }) => hasText(value) && hasText(stat?.label));

  const rawHeroImage = hasText(pageContent.hero_image)
    ? resolveMediaUrl(pageContent.hero_image)
    : '';
  const heroImage = rawHeroImage && !failedImages[rawHeroImage] ? rawHeroImage : '';

  const ctaHeading = hasText(pageContent.cta_title)
    ? pageContent.cta_title
    : '';

  const showCtaLocalSubheading =
    hasText(pageContent.cta_local_description) &&
    hasText(pageContent.cta_title) &&
    pageContent.cta_local_description.trim() !==
      pageContent.cta_title.trim();

  // Section visibility
  const showHero =
    hasText(pageContent.hero_badge) ||
    heroTitle.length > 0 ||
    hasText(pageContent.hero_description) ||
    Boolean(heroImage) ||
    (
      hasText(pageContent.hero_primary_button_text) &&
      hasText(getInternalLink(pageContent.hero_primary_button_link))
    ) ||
    (
      hasText(pageContent.hero_secondary_button_text) &&
      hasText(getInternalLink(pageContent.hero_secondary_button_link))
    );

  const showOverview =
    hasText(pageContent.overview_badge) ||
    hasText(pageContent.overview_title) ||
    hasText(pageContent.overview_description) ||
    hasText(pageContent.overview_extra_description) ||
    hasText(pageContent.meaning_title) ||
    hasText(pageContent.meaning_description) ||
    hasItems(meaningItems);

  const showVision =
    hasText(pageContent.vision_heading) ||
    hasText(pageContent.vision_local_heading) ||
    hasText(pageContent.vision);

  const showMission =
    hasText(pageContent.mission_heading) ||
    hasText(pageContent.mission_local_heading) ||
    hasText(pageContent.mission);

  const showValues =
    hasText(pageContent.values_heading) ||
    hasText(pageContent.values_description) ||
    hasItems(values);

  const showDirection =
    hasText(pageContent.direction_badge) ||
    hasText(pageContent.direction_heading) ||
    hasText(pageContent.direction_description) ||
    showVision ||
    showMission ||
    showValues;

  const showPurpose =
    hasText(pageContent.purpose_badge) ||
    hasText(pageContent.purpose_title) ||
    hasText(pageContent.purpose_description) ||
    hasItems(purposeHighlights);

  const showWhy =
    hasText(pageContent.why_badge) ||
    hasText(pageContent.why_heading) ||
    hasText(pageContent.why_description) ||
    hasItems(pageReasons);

  const showApproach =
    hasText(pageContent.approach_badge) ||
    hasText(pageContent.approach_heading) ||
    hasText(pageContent.approach_description) ||
    hasItems(pageApproaches);

  const showParticipation =
    hasText(pageContent.participation_badge) ||
    hasText(pageContent.participation_heading) ||
    hasText(pageContent.participation_description) ||
    hasItems(pageParticipation);

  const showCollaboration =
    hasText(pageContent.collaboration_badge) ||
    hasText(pageContent.collaboration_heading) ||
    hasText(pageContent.collaboration_subtitle) ||
    hasText(pageContent.collaboration_description) ||
    hasText(pageContent.collaboration_extra_description) ||
    hasItems(pageCollaborationCommunities) ||
    (
      hasText(pageContent.collaboration_button_text) &&
      hasText(getInternalLink(pageContent.collaboration_button_link))
    );

  const showJourney =
    hasText(pageContent.journey_badge) ||
    hasText(pageContent.journey_heading) ||
    hasText(pageContent.journey_description) ||
    hasItems(pageJourneySteps) ||
    hasItems(pageJourneyStats);

  const showCta =
    hasText(pageContent.cta_title) ||
    hasText(pageContent.cta_local_description) ||
    hasText(pageContent.cta_description) ||
    (
      hasText(pageContent.cta_primary_button_text) &&
      hasText(getInternalLink(pageContent.cta_primary_button_link))
    ) ||
    (
      hasText(pageContent.cta_secondary_button_text) &&
      hasText(getInternalLink(pageContent.cta_secondary_button_link))
    );

  return (
    <div className="overflow-hidden bg-white" aria-busy={pageLoading}>

      {pageLoading && (
        <p
          role="status"
          className="container-custom py-1.5 text-xs text-navy-500"
        >
          {t('Loading page content…')}
        </p>
      )}

      {pageError && (
        <p
          role="status"
          className="container-custom py-2 text-xs text-amber-800"
        >
          {t(pageError)}
        </p>
      )}

      {/* ABOUT HERO */}
      {!pageLoading && showHero && (
        <section className="about-hero-section relative flex items-center overflow-hidden">

          {heroImage && (
            <img
              src={heroImage}
              alt={pageContent.hero_image_alt || ''}
              onError={() => markImageFailed(heroImage)}
              className="absolute inset-0 w-full h-full object-cover object-center"
            />
          )}

          <div className="about-hero-overlay" />

          <div className="container-custom mx-auto relative z-10 px-5 py-20">
            <div className="max-w-2xl">

              {hasText(pageContent.hero_badge) && (
                <span className="inline-flex items-center gap-2 rounded-full bg-orange-100 px-5 py-2 text-sm font-bold text-orange-700 mb-5">
                  {t(pageContent.hero_badge)}
                </span>
              )}

              {heroTitle.length > 0 && (
                <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-navy-900 leading-tight">
                  {heroTitleStart}
                  {heroTitleEnd && (
                    <span className="text-orange-500">
                      {' '}{heroTitleEnd}
                    </span>
                  )}
                </h1>
              )}

              {heroTitle.length > 0 && (
                <div className="w-20 h-1.5 rounded-full bg-orange-500 mt-5" />
              )}

              {hasText(pageContent.hero_description) && (
                <p className="mt-6 text-lg sm:text-xl text-navy-700 leading-relaxed">
                  {t(pageContent.hero_description)}
                </p>
              )}

              {(
                (
                  hasText(pageContent.hero_primary_button_text) &&
                  hasText(getInternalLink(pageContent.hero_primary_button_link))
                ) ||
                (
                  hasText(pageContent.hero_secondary_button_text) &&
                  hasText(getInternalLink(pageContent.hero_secondary_button_link))
                )
              ) && (
                <div className="mt-7 flex flex-wrap gap-3">

                  {hasText(pageContent.hero_primary_button_text) &&
                    getInternalLink(pageContent.hero_primary_button_link) && (
                      <Link
                        to={getInternalLink(pageContent.hero_primary_button_link)}
                        className="btn-primary"
                      >
                        {t(pageContent.hero_primary_button_text)}
                        <ArrowRight size={18} />
                      </Link>
                    )}

                  {hasText(pageContent.hero_secondary_button_text) &&
                    getInternalLink(pageContent.hero_secondary_button_link) && (
                      <Link
                        to={getInternalLink(pageContent.hero_secondary_button_link)}
                        className="inline-flex items-center gap-2 rounded-xl border border-navy-200 bg-white/90 px-6 py-3 font-bold text-navy-800 hover:bg-navy-50 transition"
                      >
                        {t(pageContent.hero_secondary_button_text)}
                      </Link>
                    )}

                </div>
              )}

            </div>
          </div>
        </section>
      )}

      {/* WHAT IS JODO */}
      {!pageLoading && showOverview && (
        <section className="section-padding bg-white">
          <div className="container-custom mx-auto">
            <div className="grid md:grid-cols-2 gap-14 items-center">

              <div>
                {hasText(pageContent.overview_badge) && (
                  <span className="badge-saffron mb-4 inline-flex">
                    {t(pageContent.overview_badge)}
                  </span>
                )}

                {hasText(pageContent.overview_title) && (
                  <h2 className="section-title">
                    {t(pageContent.overview_title)}
                  </h2>
                )}

                {hasText(pageContent.overview_description) && (
                  <p className="section-subtitle">
                    {t(pageContent.overview_description)}
                  </p>
                )}

                {hasText(pageContent.overview_extra_description) && (
                  <p className="mt-4 text-navy-500 leading-relaxed">
                    {t(pageContent.overview_extra_description)}
                  </p>
                )}
              </div>

              {(hasText(pageContent.meaning_title) ||
                hasText(pageContent.meaning_description) ||
                hasItems(meaningItems)) && (
                <div className="rounded-3xl border border-navy-100 bg-orange-50 p-8 sm:p-10">

                  {hasText(pageContent.meaning_title) && (
                    <h3 className="text-2xl font-bold text-navy-900 mb-4">
                      {t(pageContent.meaning_title)}
                    </h3>
                  )}

                  {hasText(pageContent.meaning_description) && (
                    <p className="text-navy-600 leading-relaxed">
                      {t(pageContent.meaning_description)}
                    </p>
                  )}

                  {hasItems(meaningItems) && (
                    <div className="mt-8 grid grid-cols-3 gap-4 text-center">
                      {meaningItems.map((item, index) => (
                        <div key={item.title || index}>
                          {hasText(item.emoji) && (
                            <span className="text-4xl">{item.emoji}</span>
                          )}

                          {hasText(item.title) && (
                            <p className="text-sm font-semibold text-navy-800 mt-2">
                              {t(item.title)}
                            </p>
                          )}

                          {hasText(item.translation) && (
                            <p className="text-xs text-navy-500">
                              {t(item.translation)}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                </div>
              )}

            </div>
          </div>
        </section>
      )}

      {/* VISION & MISSION */}
      {!pageLoading && showDirection && (
        <section className="section-padding bg-gradient-to-b from-orange-50/70 to-white">
          <div className="container-custom mx-auto">

            {(hasText(pageContent.direction_badge) ||
              hasText(pageContent.direction_heading) ||
              hasText(pageContent.direction_description)) && (
              <div className="text-center mb-12">

                {hasText(pageContent.direction_badge) && (
                  <span className="badge-saffron mb-4 inline-flex">
                    {t(pageContent.direction_badge)}
                  </span>
                )}

                {hasText(pageContent.direction_heading) && (
                  <h2 className="section-title">
                    {t(pageContent.direction_heading)}
                  </h2>
                )}

                {hasText(pageContent.direction_description) && (
                  <p className="section-subtitle mx-auto text-center">
                    {t(pageContent.direction_description)}
                  </p>
                )}

              </div>
            )}

            <div className="grid md:grid-cols-2 gap-7">

              {/* VISION */}
              {showVision && (
                <div className="relative overflow-hidden rounded-3xl border border-orange-100 bg-white p-8 sm:p-10 shadow-sm">
                  <div className="absolute -right-8 -top-8 w-40 h-40 rounded-full bg-orange-50" />

                  <div className="relative">
                    <div className="w-16 h-16 rounded-2xl bg-orange-100 flex items-center justify-center mb-6">
                      <Eye size={32} className="text-orange-600" />
                    </div>

                    {hasText(pageContent.vision_heading) && (
                      <h3 className="text-2xl font-extrabold text-navy-900">
                        {t(pageContent.vision_heading)}
                      </h3>
                    )}

                    {hasText(pageContent.vision_local_heading) && (
                      <p className="text-orange-600 font-semibold mt-1">
                        {t(pageContent.vision_local_heading)}
                      </p>
                    )}

                    {hasText(pageContent.vision) && (
                      <p className="mt-5 text-navy-600 leading-relaxed text-lg">
                        {t(pageContent.vision)}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* MISSION */}
              {showMission && (
                <div className="relative overflow-hidden rounded-3xl border border-green-100 bg-white p-8 sm:p-10 shadow-sm">
                  <div className="absolute -right-8 -top-8 w-40 h-40 rounded-full bg-green-50" />

                  <div className="relative">
                    <div className="w-16 h-16 rounded-2xl bg-green-100 flex items-center justify-center mb-6">
                      <Target size={32} className="text-green-600" />
                    </div>

                    {hasText(pageContent.mission_heading) && (
                      <h3 className="text-2xl font-extrabold text-navy-900">
                        {t(pageContent.mission_heading)}
                      </h3>
                    )}

                    {hasText(pageContent.mission_local_heading) && (
                      <p className="text-green-600 font-semibold mt-1">
                        {t(pageContent.mission_local_heading)}
                      </p>
                    )}

                    {hasText(pageContent.mission) && (
                      <p className="mt-5 text-navy-600 leading-relaxed text-lg">
                        {t(pageContent.mission)}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* VALUES */}
              {showValues && (
                <div className="relative overflow-hidden rounded-3xl border border-navy-100 bg-white p-8 sm:p-10 shadow-sm">
                  <div className="relative">

                    <div className="w-16 h-16 rounded-2xl bg-navy-100 flex items-center justify-center mb-6">
                      <Heart size={32} className="text-navy-700" />
                    </div>

                    {hasText(pageContent.values_heading) && (
                      <h3 className="text-2xl font-extrabold text-navy-900">
                        {t(pageContent.values_heading)}
                      </h3>
                    )}

                    {hasText(pageContent.values_description) && (
                      <p className="text-navy-600 font-semibold mt-1">
                        {t(pageContent.values_description)}
                      </p>
                    )}

                    {hasItems(values) && (
                      <ul className="mt-5 space-y-3">
                        {values.map((value, index) => (
                          <li key={value.title || index}>
                            {hasText(value.title) && (
                              <p className="font-bold text-navy-800">
                                {t(value.title)}
                              </p>
                            )}

                            {hasText(value.description) && (
                              <p className="text-sm text-navy-600">
                                {t(value.description)}
                              </p>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}

                  </div>
                </div>
              )}

            </div>
          </div>
        </section>
      )}

      {/* PURPOSE */}
      {!pageLoading && showPurpose && (
        <section className="section-padding bg-navy-950 text-white">
          <div className="container-custom mx-auto">
            <div className="grid lg:grid-cols-2 gap-12 items-center">

              <div>
                {hasText(pageContent.purpose_badge) && (
                  <span className="inline-flex rounded-full bg-white/10 text-orange-300 px-4 py-2 text-sm font-bold mb-5">
                    {t(pageContent.purpose_badge)}
                  </span>
                )}

                {hasText(pageContent.purpose_title) && (
                  <h2 className="text-3xl sm:text-4xl font-extrabold">
                    {t(pageContent.purpose_title)}
                  </h2>
                )}

                {hasText(pageContent.purpose_description) && (
                  <p className="mt-5 text-navy-200 text-lg leading-relaxed">
                    {t(pageContent.purpose_description)}
                  </p>
                )}
              </div>

              {hasItems(purposeHighlights) && (
                <div className="grid sm:grid-cols-3 gap-4">
                  {purposeHighlights.map((item, index) => {
                    const Icon = getCmsIcon(item.icon);

                    return (
                      <div
                        key={item.title || index}
                        className="rounded-2xl bg-white/5 border border-white/10 p-5 text-center"
                      >
                        {Icon && (
                          <Icon
                            size={34}
                            className={`mx-auto ${
                              purposeColors[item.color] || ''
                            }`}
                          />
                        )}

                        {hasText(item.title) && (
                          <h4 className="font-bold mt-4">
                            {t(item.title)}
                          </h4>
                        )}

                        {hasText(item.description) && (
                          <p className="text-sm text-navy-300 mt-2">
                            {t(item.description)}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

            </div>
          </div>
        </section>
      )}

      {/* WHY JODO */}
      {!pageLoading && showWhy && (
        <section className="section-padding bg-white">
          <div className="container-custom mx-auto">

            {(hasText(pageContent.why_badge) ||
              hasText(pageContent.why_heading) ||
              hasText(pageContent.why_description)) && (
              <div className="text-center mb-12">

                {hasText(pageContent.why_badge) && (
                  <span className="badge-saffron mb-4 inline-flex">
                    {t(pageContent.why_badge)}
                  </span>
                )}

                {hasText(pageContent.why_heading) && (
                  <h2 className="section-title">
                    {t(pageContent.why_heading)}
                  </h2>
                )}

                {hasText(pageContent.why_description) && (
                  <p className="section-subtitle mx-auto text-center">
                    {t(pageContent.why_description)}
                  </p>
                )}

              </div>
            )}

            {hasItems(pageReasons) && (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {pageReasons.map((item, index) => {
                  const Icon = getCmsIcon(item.icon);

                  return (
                    <div
                      key={item.title || index}
                      className="group rounded-3xl border border-navy-100 bg-white p-7 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300"
                    >
                      {Icon && (
                        <div
                          className={`w-14 h-14 rounded-2xl flex items-center justify-center ${
                            reasonColors[item.color] || ''
                          }`}
                        >
                          <Icon size={28} />
                        </div>
                      )}

                      {hasText(item.title) && (
                        <h3 className="mt-5 text-lg font-extrabold text-navy-900">
                          {t(item.title)}
                        </h3>
                      )}

                      {hasText(item.desc || item.description) && (
                        <p className="mt-3 text-sm text-navy-500 leading-relaxed">
                          {t(item.desc || item.description)}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

          </div>
        </section>
      )}

      {/* APPROACH */}
      {!pageLoading && showApproach && (
        <section className="section-padding bg-warm-50">
          <div className="container-custom mx-auto">

            {(hasText(pageContent.approach_badge) ||
              hasText(pageContent.approach_heading) ||
              hasText(pageContent.approach_description)) && (
              <div className="text-center mb-12">

                {hasText(pageContent.approach_badge) && (
                  <span className="badge-navy mb-4 inline-flex">
                    {t(pageContent.approach_badge)}
                  </span>
                )}

                {hasText(pageContent.approach_heading) && (
                  <h2 className="section-title">
                    {t(pageContent.approach_heading)}
                  </h2>
                )}

                {hasText(pageContent.approach_description) && (
                  <p className="section-subtitle mx-auto text-center">
                    {t(pageContent.approach_description)}
                  </p>
                )}

              </div>
            )}

            {hasItems(pageApproaches) && (
              <div className="grid md:grid-cols-2 gap-6">
                {pageApproaches.map((item, index) => {
                  const Icon = getCmsIcon(item.icon);

                  return (
                    <div
                      key={item.title || index}
                      className="rounded-3xl bg-white border border-navy-100 p-7 flex gap-5 shadow-sm hover:shadow-lg transition"
                    >
                      {Icon && (
                        <div className="w-14 h-14 rounded-2xl bg-orange-50 text-orange-600 flex items-center justify-center shrink-0">
                          <Icon size={28} />
                        </div>
                      )}

                      <div>
                        {hasText(item.title) && (
                          <h3 className="text-lg font-bold text-navy-900">
                            {t(item.title)}
                          </h3>
                        )}

                        {hasText(item.desc || item.description) && (
                          <p className="mt-2 text-navy-500 text-sm leading-relaxed">
                            {t(item.desc || item.description)}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

          </div>
        </section>
      )}

      {/* CITIZEN PARTICIPATION */}
      {!pageLoading && showParticipation && (
        <section className="section-padding bg-white">
          <div className="container-custom mx-auto">

            {(hasText(pageContent.participation_badge) ||
              hasText(pageContent.participation_heading) ||
              hasText(pageContent.participation_description)) && (
              <div className="text-center mb-12">

                {hasText(pageContent.participation_badge) && (
                  <span className="badge-green mb-4 inline-flex">
                    {t(pageContent.participation_badge)}
                  </span>
                )}

                {hasText(pageContent.participation_heading) && (
                  <h2 className="section-title mx-auto">
                    {t(pageContent.participation_heading)}
                  </h2>
                )}

                {hasText(pageContent.participation_description) && (
                  <p className="section-subtitle mx-auto text-center">
                    {t(pageContent.participation_description)}
                  </p>
                )}

              </div>
            )}

            {hasItems(pageParticipation) && (
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {pageParticipation.map((item, index) => {
                  const link = getInternalLink(item.link);
                  const rawImage = hasText(item.image)
                    ? resolveMediaUrl(item.image)
                    : '';
                  const image = rawImage && !failedImages[rawImage] ? rawImage : '';

                  const content = (
                    <>
                      {image && (
                        <div className="h-48 overflow-hidden">
                          <img
                            src={image}
                            alt={item.image_alt || item.title || ''}
                            onError={() => markImageFailed(image)}
                            className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                            loading="lazy"
                          />
                        </div>
                      )}

                      <div className="p-6">
                        {hasText(item.title) && (
                          <h3 className="text-lg font-bold text-navy-900">
                            {t(item.title)}
                          </h3>
                        )}

                        {hasText(item.desc || item.description) && (
                          <p className="mt-3 text-sm text-navy-500 leading-relaxed">
                            {t(item.desc || item.description)}
                          </p>
                        )}

                        {link && hasText(item.button_text) && (
                          <div className="mt-5 flex items-center gap-2 text-orange-600 font-semibold text-sm group-hover:gap-3 transition-all">
                            {t(item.button_text)}
                            <ArrowRight size={16} />
                          </div>
                        )}
                      </div>
                    </>
                  );

                  const className =
                    'group block overflow-hidden rounded-3xl border border-navy-100 bg-white shadow-sm hover:shadow-xl hover:-translate-y-2 transition-all duration-300';

                  return link ? (
                    <Link
                      key={item.title || index}
                      to={link}
                      className={className}
                    >
                      {content}
                    </Link>
                  ) : (
                    <div
                      key={item.title || index}
                      className={className}
                    >
                      {content}
                    </div>
                  );
                })}
              </div>
            )}

          </div>
        </section>
      )}

      {/* COMMUNITY COLLABORATION */}
      {!pageLoading && showCollaboration && (
        <section className="section-padding bg-gradient-to-r from-orange-100 via-orange-50 to-green-50">
          <div className="container-custom mx-auto">
            <div className="grid lg:grid-cols-2 gap-12 items-center">

              {/* Left Content */}
              <div>
                {hasText(pageContent.collaboration_badge) && (
                  <span className="badge-saffron mb-4 inline-flex">
                    {t(pageContent.collaboration_badge)}
                  </span>
                )}

                {hasText(pageContent.collaboration_heading) && (
                  <h2 className="text-3xl sm:text-4xl font-extrabold text-navy-900">
                    {t(pageContent.collaboration_heading)}
                  </h2>
                )}

                {hasText(pageContent.collaboration_subtitle) && (
                  <p className="mt-2 text-lg text-orange-700 font-semibold">
                    {t(pageContent.collaboration_subtitle)}
                  </p>
                )}

                {hasText(pageContent.collaboration_description) && (
                  <p className="mt-5 leading-relaxed text-navy-700">
                    {t(pageContent.collaboration_description)}
                  </p>
                )}

                {hasText(pageContent.collaboration_extra_description) && (
                  <p className="mt-4 text-navy-600 leading-relaxed">
                    {t(pageContent.collaboration_extra_description)}
                  </p>
                )}

                {hasText(pageContent.collaboration_button_text) &&
                  getInternalLink(pageContent.collaboration_button_link) && (
                    <Link
                      to={getInternalLink(pageContent.collaboration_button_link)}
                      className="btn-primary mt-7"
                    >
                      {t(pageContent.collaboration_button_text)}
                      <ArrowRight size={18} />
                    </Link>
                  )}
              </div>

              {/* Community Cards */}
              {hasItems(pageCollaborationCommunities) && (
                <div className="grid grid-cols-2 gap-4">
                  {pageCollaborationCommunities.map((community, index) => {
                    const rawCommunityImg = hasText(community.image)
                      ? resolveMediaUrl(community.image)
                      : '';
                    const communityImg = rawCommunityImg && !failedImages[rawCommunityImg] ? rawCommunityImg : '';

                    return (
                      <div
                        key={community.label || community.title || index}
                        className="group overflow-hidden rounded-3xl border border-white bg-white shadow-md transition-all duration-300 hover:-translate-y-2 hover:shadow-xl"
                      >
                        {communityImg && (
                          <div className="h-36 sm:h-44 overflow-hidden">
                            <img
                              src={communityImg}
                              alt={community.image_alt || community.label || ''}
                              onError={() => markImageFailed(communityImg)}
                              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                              loading="lazy"
                            />
                          </div>
                        )}

                      <div className="p-4 text-center">
                        {hasText(community.label || community.title) && (
                          <h3 className="font-extrabold text-navy-900">
                            {t(community.label || community.title)}
                          </h3>
                        )}

                        {hasText(community.members) && (
                          <p className="mt-1 text-sm text-navy-500">
                            {t('{count} members', {
                              count: community.members,
                            })}
                          </p>
                        )}
                      </div>
                    </div>
                    );
                  })}
                </div>
              )}

            </div>
          </div>
        </section>
      )}

      {/* TIMELINE & STATS */}
      {!pageLoading && showJourney && (
        <section className="section-padding bg-white">
          <div className="container-custom mx-auto">

            {(hasText(pageContent.journey_badge) ||
              hasText(pageContent.journey_heading) ||
              hasText(pageContent.journey_description)) && (
              <div className="text-center mb-12">

                {hasText(pageContent.journey_badge) && (
                  <span className="badge-navy mb-4 inline-flex">
                    {t(pageContent.journey_badge)}
                  </span>
                )}

                {hasText(pageContent.journey_heading) && (
                  <h2 className="section-title">
                    {t(pageContent.journey_heading)}
                  </h2>
                )}

                {hasText(pageContent.journey_description) && (
                  <p className="section-subtitle mx-auto text-center">
                    {t(pageContent.journey_description)}
                  </p>
                )}

              </div>
            )}

            {hasItems(pageJourneySteps) && (
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {pageJourneySteps.map((step, index) => (
                  <div
                    key={step.number || step.title || index}
                    className="rounded-3xl border border-navy-100 p-7"
                  >
                    {hasText(step.number) && (
                      <span className="text-4xl font-extrabold text-orange-500">
                        {step.number}
                      </span>
                    )}

                    {hasText(step.title) && (
                      <h3 className="mt-4 text-xl font-bold text-navy-900">
                        {t(step.title)}
                      </h3>
                    )}

                    {hasText(step.description) && (
                      <p className="mt-2 text-sm text-navy-500 leading-relaxed">
                        {t(step.description)}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}

            {hasItems(pageJourneyStats) && (
              <div className="mt-10 grid sm:grid-cols-3 gap-5">
                {pageJourneyStats.map(({ stat, index, value }) => (
                  <div
                    key={`${stat.label}-${index}`}
                    className="rounded-3xl bg-navy-900 text-white p-7 text-center"
                  >
                    <p className="text-4xl font-extrabold text-orange-400">
                      {value}
                    </p>

                    <p className="mt-2 text-sm text-navy-200">
                      {t(stat.label)}
                    </p>
                  </div>
                ))}
              </div>
            )}

          </div>
        </section>
      )}

      {/* CTA */}
      {!pageLoading && showCta && (
        <section className="section-padding bg-gradient-to-r from-orange-50 via-amber-50 to-orange-100 text-navy-900 text-center">
          <div className="container-custom mx-auto">

            {hasText(ctaHeading) && (
              <h2 className="text-3xl sm:text-5xl font-extrabold">
                {t(ctaHeading)}
              </h2>
            )}

            {showCtaLocalSubheading && (
              <p className="mt-3 text-lg sm:text-xl font-semibold text-orange-700">
                {t(pageContent.cta_local_description)}
              </p>
            )}

            {hasText(pageContent.cta_description) && (
              <p className="mt-4 text-navy-700 text-lg max-w-xl mx-auto">
                {t(pageContent.cta_description)}
              </p>
            )}

            {(
              (
                hasText(pageContent.cta_primary_button_text) &&
                hasText(getInternalLink(pageContent.cta_primary_button_link))
              ) ||
              (
                hasText(pageContent.cta_secondary_button_text) &&
                hasText(getInternalLink(pageContent.cta_secondary_button_link))
              )
            ) && (
              <div className="mt-8 flex flex-wrap justify-center gap-4">

                {hasText(pageContent.cta_primary_button_text) &&
                  getInternalLink(pageContent.cta_primary_button_link) && (
                    <Link
                      to={getInternalLink(pageContent.cta_primary_button_link)}
                      className="btn-primary text-lg px-8 py-4"
                    >
                      {t(pageContent.cta_primary_button_text)}
                      <ArrowRight size={18} />
                    </Link>
                  )}

                {hasText(pageContent.cta_secondary_button_text) &&
                  getInternalLink(pageContent.cta_secondary_button_link) && (
                    <Link
                      to={getInternalLink(pageContent.cta_secondary_button_link)}
                      className="btn-primary text-lg px-8 py-4"
                    >
                      {t(pageContent.cta_secondary_button_text)}
                    </Link>
                  )}

              </div>
            )}

          </div>
        </section>
      )}

    </div>
  );
}
