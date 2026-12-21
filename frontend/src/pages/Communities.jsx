
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Users,
  ArrowRight,
  Star,
  Sparkles,
  Search,
  X,
  LogIn,
  CheckCircle2,
  Clock,
  Upload,
  CreditCard,
  Image as ImageIcon,
  Loader2,
  AlertCircle,
} from 'lucide-react';

import {
  getCommunities,
  getMyCommunity,
  joinCommunity,
  getCommunityPaymentSettings,
  getCommunityPaymentQr,
  submitCommunityPayment,
  resolveMediaUrl,
} from '../services/userFeatures';

import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

const COMMUNITY_IMAGES = {
  default:
    'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=900&q=80',
  culture:
    'https://images.unsplash.com/photo-1511632765486-a01980e01a18?w=900&q=80',
  business:
    'https://images.unsplash.com/photo-1521737711867-e3b97375f902?w=900&q=80',
  education:
    'https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=900&q=80',
  youth:
    'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=900&q=80',
  women:
    'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=900&q=80',
};

const getErrorMessage = (error) =>
  error.response?.data?.message ||
  Object.values(error.response?.data?.errors || {})[0]?.[0] ||
  'Something went wrong. Please try again.';

const normalizeCommunity = (community) => ({
  ...community,
  id: Number(community.id),
  name: community.name || community.title || 'Community',
  description:
    community.description ||
    'Connect with people who share similar interests.',
  category: community.category || community.type || 'General',

  members: Number(
    community.memberships_count ??
    community.members_count ??
    community.members_count ??
    community.users_count ??
    (Array.isArray(community.members) ? community.members.length : 0) ??
    0
  ),

  featured: Boolean(community.featured),
  image: community.image_url || community.image || '',
});

const getCommunityImage = (community) => {
  const raw = community?.image_url || community?.image;

  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (trimmed && trimmed !== 'default') {
      if (/^\/images\//i.test(trimmed)) {
        return trimmed;
      }
      const normalized = /^(?:https?:\/\/|\/|data:|blob:)/i.test(trimmed)
        ? trimmed
        : `/storage/${trimmed.replace(/^\/+/, '')}`;
      const resolved = resolveMediaUrl(normalized);
      if (resolved) {
        return resolved;
      }
    }
  }

  const category = String(community?.category || '').toLowerCase();

  if (category.includes('culture')) return COMMUNITY_IMAGES.culture;
  if (category.includes('business')) return COMMUNITY_IMAGES.business;
  if (category.includes('education')) return COMMUNITY_IMAGES.education;
  if (category.includes('youth')) return COMMUNITY_IMAGES.youth;
  if (category.includes('women')) return COMMUNITY_IMAGES.women;

  return COMMUNITY_IMAGES.default;
};

const isPaymentRequiredError = (error) => {
  const status = error.response?.status;
  const message = String(error.response?.data?.message || '').toLowerCase();
  const errors = JSON.stringify(error.response?.data?.errors || {}).toLowerCase();

  return (
    status === 402 ||
    /payment|required|joining fee|approved payment|pay.*join|fee.*join/.test(
      `${message} ${errors}`
    )
  );
};

export default function Communities() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t, intlLocale } = useLanguage();

  const [communities, setCommunities] = useState([]);
  const [categories, setCategories] = useState(['All']);
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');

  const [joinedCommunities, setJoinedCommunities] = useState([]);
  const [notice, setNotice] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [membershipLoading, setMembershipLoading] = useState(true);
  const [joiningId, setJoiningId] = useState(null);

  // Payment modal state
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paymentCommunity, setPaymentCommunity] = useState(null);
  const [paymentSettings, setPaymentSettings] = useState(null);
  const [paymentQr, setPaymentQr] = useState('');
  const [paymentScreenshot, setPaymentScreenshot] = useState(null);
  const [transactionReference, setTransactionReference] = useState('');
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paymentSettingsLoading, setPaymentSettingsLoading] = useState(false);
  const [paymentError, setPaymentError] = useState('');
  const [paymentPending, setPaymentPending] = useState(false);

  const loadCommunities = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const response = await getCommunities({ per_page: 100 });

      const responseData = response.data;
      const records = Array.isArray(responseData)
        ? responseData
        : responseData?.data || responseData?.communities?.data ||
          responseData?.communities || [];

      const normalized = records.map(normalizeCommunity);

      setCommunities(normalized);

      const availableCategories = [
        'All',
        ...new Set(
          normalized
            .map((community) => community.category)
            .filter(Boolean)
        ),
      ];

      setCategories(availableCategories);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMyCommunity = useCallback(async () => {
    if (!user) {
      setJoinedCommunities([]);
      setMembershipLoading(false);
      return;
    }

    setMembershipLoading(true);

    try {
      const response = await getMyCommunity();

      const records = response.data?.communities ||
        (response.data?.community ? [response.data.community] : []);
      setJoinedCommunities(records.map(normalizeCommunity));
    } catch (err) {
      if (err.response?.status === 404) {
        setJoinedCommunities([]);
      } else {
        console.error('Could not load community membership:', err);
      }
    } finally {
      setMembershipLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadCommunities();
  }, [loadCommunities]);

  useEffect(() => {
    loadMyCommunity();
  }, [loadMyCommunity]);

  // Revoke temporary QR image URL when it changes or component unmounts.
  useEffect(() => {
    return () => {
      if (paymentQr) {
        URL.revokeObjectURL(paymentQr);
      }
    };
  }, [paymentQr]);

  const openPaymentModal = async (community) => {
    setPaymentCommunity(community);
    setPaymentOpen(true);
    setPaymentError('');
    setPaymentScreenshot(null);
    setTransactionReference('');
    setPaymentPending(false);
    setPaymentSettings(null);

    setPaymentSettingsLoading(true);

    try {
      const [settingsResponse, qrResponse] = await Promise.all([
        getCommunityPaymentSettings(),
        getCommunityPaymentQr(),
      ]);

      setPaymentSettings(settingsResponse.data);

      const qrBlob = qrResponse.data;
      const qrUrl = URL.createObjectURL(qrBlob);

      setPaymentQr(qrUrl);
    } catch (err) {
      setPaymentError(
        getErrorMessage(err) ||
        t('Unable to load payment details. Please try again.')
      );
    } finally {
      setPaymentSettingsLoading(false);
    }
  };

  const closePaymentModal = () => {
    if (paymentLoading) return;

    setPaymentOpen(false);
    setPaymentCommunity(null);
    setPaymentError('');
    setPaymentScreenshot(null);
    setTransactionReference('');
    setPaymentPending(false);
  };

  const handlePaymentSubmit = async (event) => {
    event.preventDefault();

    if (!paymentCommunity) return;

    if (!paymentScreenshot) {
      setPaymentError(t('Please upload your payment screenshot.'));
      return;
    }

    if (!transactionReference.trim()) {
      setPaymentError(t('Please enter your UPI transaction reference.'));
      return;
    }

    const formData = new FormData();

formData.append('community_id', String(paymentCommunity.id));
formData.append('payment_screenshot', paymentScreenshot);
formData.append('transaction_reference', transactionReference.trim());
    setPaymentLoading(true);
    setPaymentError('');

    try {
      const response = await submitCommunityPayment(formData);

      setPaymentPending(true);
      setNotice({
        type: 'success',
        message:
          response.data?.message ||
          t('Payment submitted successfully. Waiting for admin approval.'),
      });
    } catch (err) {
      setPaymentError(getErrorMessage(err));
    } finally {
      setPaymentLoading(false);
    }
  };

  

const toggleJoin = async (community) => {
  if (!user) {
    navigate('/login');
    return;
  }

  if (joiningId || membershipLoading) return;

  const alreadyJoined = joinedCommunities.some(
    (item) => Number(item.id) === Number(community.id)
  );

  if (alreadyJoined) {
    setNotice({
      type: 'success',
      message: t('You have already joined {name}. Open it from Your Active Communities on the Dashboard.', { name: community.name }),
    });
    return;
  }

  setNotice(null);
  setError('');
  setJoiningId(community.id);

  try {
    const response = await joinCommunity(community.id);
    await loadMyCommunity();

    setNotice({
      type: 'success',
      message: response.data?.message || t('You have successfully joined {name}.', { name: community.name }),
    });
  } catch (err) {
    if (isPaymentRequiredError(err)) {
      await openPaymentModal(community);
    } else {
      setNotice({ type: 'error', message: getErrorMessage(err) });
    }
  } finally {
    setJoiningId(null);
  }
};


  const filteredCommunities = useMemo(() => {
    const searchValue = search.trim().toLowerCase();

    return communities.filter((community) => {
      const matchesCategory =
        activeCategory === 'All' ||
        community.category === activeCategory;

      const matchesSearch =
        !searchValue ||
        community.name.toLowerCase().includes(searchValue) ||
        community.description.toLowerCase().includes(searchValue) ||
        community.category.toLowerCase().includes(searchValue);

      return matchesCategory && matchesSearch;
    });
  }, [communities, search, activeCategory]);

  const featuredCommunities = useMemo(
    () => filteredCommunities.filter((community) => community.featured),
    [filteredCommunities]
  );

  const regularCommunities = useMemo(
    () => filteredCommunities.filter((community) => !community.featured),
    [filteredCommunities]
  );

  const renderCommunityCard = (community, featured = false) => {
    const isJoined = joinedCommunities.some(
      (item) => Number(item.id) === Number(community.id)
    );
    const isJoining = joiningId === community.id;

    return (
      <article
        key={community.id}
        className="group overflow-hidden rounded-2xl border border-navy-100 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl"
      >
        <div className="relative h-48 overflow-hidden">
          <img
            src={getCommunityImage(community)}
            alt={community.name}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            onError={(event) => {
              if (event.currentTarget.dataset.fallbackApplied) return;
              event.currentTarget.dataset.fallbackApplied = '1';
              event.currentTarget.src = COMMUNITY_IMAGES.default;
            }}
          />

          <div className="absolute inset-0 bg-gradient-to-t from-navy-950/70 via-transparent to-transparent" />

          {community.featured && (
            <span className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-saffron-500 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wide text-navy-950">
              <Star size={12} fill="currentColor" />
              {t('Featured')}
            </span>
          )}

          <span className="absolute bottom-4 left-4 rounded-full border border-white/20 bg-white/15 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-md">
            {t(community.category)}
          </span>
        </div>

        <div className="p-5">
          <div className="mb-3 flex items-start justify-between gap-3">
            <h3 className="text-lg font-extrabold text-navy-900 transition-colors group-hover:text-saffron-700">
              {community.name}
            </h3>

            <div className="flex shrink-0 items-center gap-1.5 text-xs font-semibold text-navy-400">
              <Users size={15} />
              {community.members.toLocaleString(intlLocale)}
            </div>
          </div>

          <p className="min-h-[60px] text-sm leading-relaxed text-navy-500">
            {community.description}
          </p>

          <div className="mt-5">
            <button
              type="button"
              onClick={() => toggleJoin(community)}
              disabled={isJoined || isJoining || membershipLoading}
              className={`inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-70 ${
                isJoined
                  ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'bg-saffron-500 text-navy-950 hover:bg-saffron-400'
              }`}
            >
              {isJoining ? (
                <Loader2 size={16} className="animate-spin" />
              ) : isJoined ? (
                <CheckCircle2 size={16} />
              ) : (
                <Users size={16} />
              )}
              {isJoining ? t('Please wait...') : isJoined ? t('Joined') : t('Join Community')}
            </button>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="min-h-screen bg-[#f7f8fc]">
      {/* HERO SECTION */}
      <section className="relative overflow-hidden bg-gradient-to-br from-navy-950 via-navy-900 to-[#304b73] px-4 py-16 text-white sm:px-8 lg:py-20">
        <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full border-[40px] border-white/5" />
        <div className="pointer-events-none absolute -bottom-32 left-1/3 h-72 w-72 rounded-full bg-saffron-500/10 blur-3xl" />

        <div className="relative mx-auto max-w-7xl">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-[10px] font-bold uppercase tracking-[2px] text-saffron-300">
              <Sparkles size={14} />
              {t('Discover Your Community')}
            </span>

            <h1 className="mt-6 text-3xl font-extrabold leading-tight sm:text-5xl lg:text-6xl">
              {t('Find Your People.')}
              <span className="block text-saffron-400">
                {t('Build Your Community.')}
              </span>
            </h1>

            <p className="mt-5 max-w-2xl text-sm leading-relaxed text-white/70 sm:text-base">
              {t('Connect with people who share your interests, exchange ideas, participate in activities and grow together through JODO.')}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4 text-sm text-white/80">
              <div className="flex items-center gap-2">
                <Users size={18} className="text-saffron-400" />
                {t('{count} Communities', { count: communities.length })}
              </div>
              <div className="flex items-center gap-2">
                <Sparkles size={18} className="text-saffron-400" />
                {t('Join Multiple Communities')}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* MAIN CONTENT */}
      <main className="mx-auto max-w-7xl px-4 py-12 sm:px-8">
        {/* NOTIFICATION */}
        {notice && (
          <div
            role="status"
            className={`mb-6 flex items-start justify-between gap-3 rounded-xl border p-4 text-sm ${
              notice.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-red-200 bg-red-50 text-red-700'
            }`}
          >
            <div className="flex items-start gap-2">
              {notice.type === 'success' ? (
                <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
              ) : (
                <AlertCircle size={18} className="mt-0.5 shrink-0" />
              )}
              <span>{notice.message}</span>
            </div>

            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label={t('Close notification')}
            >
              <X size={18} />
            </button>
          </div>
        )}

        {error && (
          <div className="mb-8 rounded-2xl border border-orange-200 bg-orange-50 p-5">
            {error}
            <button
              type="button"
              onClick={loadCommunities}
              className="ml-3 font-bold underline"
            >
              {t('Retry')}
            </button>
          </div>
        )}

        {/* CURRENT MEMBERSHIPS */}
        {joinedCommunities.length > 0 && (
          <div className="mb-8 rounded-2xl border border-orange-200 bg-orange-50 p-5">
            <p className="mb-4 text-xs font-bold uppercase tracking-wide text-orange-700">
              {t('Your Active Communities')}
            </p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {joinedCommunities.map((community) => (
                <div key={community.id} className="flex items-center justify-between gap-3 rounded-xl bg-white p-4">
                  <div className="min-w-0">
                    <h3 className="truncate font-extrabold text-orange-950">
  {community.name}
</h3>
<p className="mt-1 text-xs text-orange-700">
  {t('{count} members', { count: community.members })}
</p>
                  </div>
                  <Link
                    to={`/community/${community.id}`}
                  className="shrink-0 rounded-lg bg-orange-500 px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-orange-400"
                  >
                    {t('Open')}
                  </Link>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SEARCH AND FILTER */}
        <section className="mb-10">
          <div className="mb-5">
            <h2 className="text-2xl font-extrabold text-navy-900">
              {t('Explore Communities')}
            </h2>
            <p className="mt-2 text-sm text-navy-500">
              {t('Discover communities based on your interests.')}
            </p>
          </div>

          <div className="flex flex-col gap-4 rounded-2xl border border-navy-100 bg-white p-4 shadow-sm lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search
                size={18}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-navy-400"
              />
              <input
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t('Search communities...')}
                className="w-full rounded-xl border border-navy-200 bg-[#fafbfe] py-3 pl-11 pr-4 text-sm text-navy-900 outline-none transition focus:border-saffron-500 focus:ring-2 focus:ring-saffron-100"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {categories.map((category) => (
                <button
                  key={category}
                  type="button"
                  onClick={() => setActiveCategory(category)}
                  className={`rounded-full px-4 py-2.5 text-xs font-bold transition ${
                    activeCategory === category
                      ? 'bg-navy-900 text-white'
                      : 'border border-navy-200 bg-white text-navy-600 hover:border-navy-400'
                  }`}
                >
                  {t(category)}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* LOADING */}
        {loading ? (
          <div className="flex min-h-[250px] flex-col items-center justify-center gap-3">
            <Loader2 size={32} className="animate-spin text-saffron-600" />
            <p className="text-sm font-medium text-navy-500">
              {t('Loading communities...')}
            </p>
          </div>
        ) : filteredCommunities.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-navy-200 bg-white px-5 py-16 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-navy-50 text-navy-400">
              <Search size={28} />
            </div>
            <h3 className="mt-5 text-lg font-extrabold text-navy-900">
              {t('No Communities Found')}
            </h3>
            <p className="mt-2 text-sm text-navy-500">
              {t('Try changing your search or selecting another category.')}
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setActiveCategory('All');
              }}
              className="mt-5 rounded-xl bg-navy-900 px-5 py-3 text-sm font-bold text-white hover:bg-navy-800"
            >
              {t('Clear Filters')}
            </button>
          </div>
        ) : (
          <>
            {/* FEATURED COMMUNITIES */}
            {featuredCommunities.length > 0 && (
              <section className="mb-12">
                <div className="mb-6 flex items-center gap-3">
                  <div className="rounded-xl bg-saffron-100 p-3 text-saffron-700">
                    <Star size={20} fill="currentColor" />
                  </div>
                  <div>
                    <h2 className="text-xl font-extrabold text-navy-900">
                      {t('Featured Communities')}
                    </h2>
                    <p className="mt-1 text-xs text-navy-500">
                      {t('Explore highlighted communities on JODO.')}
                    </p>
                  </div>
                </div>

                <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                  {featuredCommunities.map((community) =>
                    renderCommunityCard(community, true)
                  )}
                </div>
              </section>
            )}

            {/* ALL COMMUNITIES */}
            {regularCommunities.length > 0 && (
              <section>
                <div className="mb-6">
                  <h2 className="text-xl font-extrabold text-navy-900">
                    {t('All Communities')}
                  </h2>
                  <p className="mt-1 text-xs text-navy-500">
                    {t('Find the right group and start connecting.')}
                  </p>
                </div>

                <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                  {regularCommunities.map((community) =>
                    renderCommunityCard(community)
                  )}
                </div>
              </section>
            )}
          </>
        )}

        {/* BOTTOM CTA */}
        <section className="mt-14 overflow-hidden rounded-3xl bg-gradient-to-r from-navy-900 to-[#304b73] p-7 text-white sm:p-10">
          <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div>
              <div className="mb-3 flex items-center gap-2 text-saffron-400">
                <Sparkles size={18} />
                <span className="text-xs font-bold uppercase tracking-[2px]">
                  {t('Grow Together')}
                </span>
              </div>
              <h2 className="text-2xl font-extrabold sm:text-3xl">
                {t('Be Part of Something Bigger')}
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/65">
                {t('Join a community, connect with members and make meaningful contributions.')}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                if (!user) navigate('/login');
                else window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-saffron-500 px-6 py-3.5 text-sm font-bold text-navy-950 transition hover:bg-saffron-400"
            >
              {t('Explore Communities')}
              <ArrowRight size={17} />
            </button>
          </div>
        </section>
      </main>

      {/* COMMUNITY PAYMENT MODAL */}
      {paymentOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-navy-950/70 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closePaymentModal();
            }
          }}
        >
          <div className="my-auto w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl">
            {/* MODAL HEADER */}
            <div className="flex items-center justify-between bg-navy-900 px-6 py-5 text-white">
              <div>
                <div className="flex items-center gap-2 text-saffron-400">
                  <CreditCard size={18} />
                  <span className="text-[10px] font-bold uppercase tracking-[2px]">
                    {t('Community Membership')}
                  </span>
                </div>
                <h2 className="mt-2 text-xl font-extrabold">
                  {t('Community Joining Payment')}
                </h2>
              </div>

              <button
                type="button"
                onClick={closePaymentModal}
                disabled={paymentLoading}
                className="rounded-xl p-2 text-white/70 transition hover:bg-white/10 hover:text-white disabled:opacity-50"
                aria-label={t('Close payment modal')}
              >
                <X size={21} />
              </button>
            </div>

            <div className="max-h-[75vh] overflow-y-auto p-6">
              {paymentPending ? (
                <div className="py-8 text-center">
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-100 text-amber-700">
                    <Clock size={30} />
                  </div>

                  <h3 className="mt-5 text-xl font-extrabold text-navy-900">
                    {t('Payment Submitted!')}
                  </h3>

                  <p className="mt-3 text-sm leading-relaxed text-navy-500">
                    {t('Your payment details have been submitted for {name}. Your membership will be activated after admin approval.', { name: paymentCommunity?.name || '' })}
                  </p>

                  <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                    <div className="flex items-center justify-center gap-2 font-bold">
                      <Clock size={17} />
                      {t('Status: Pending Approval')}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={closePaymentModal}
                    className="mt-6 w-full rounded-xl bg-navy-900 px-5 py-3.5 text-sm font-bold text-white transition hover:bg-navy-800"
                  >
                    {t('Close')}
                  </button>
                </div>
              ) : paymentSettingsLoading ? (
                <div className="flex min-h-[250px] flex-col items-center justify-center gap-3">
                  <Loader2 size={30} className="animate-spin text-saffron-600" />
                  <p className="text-sm text-navy-500">
                    {t('Loading payment details...')}
                  </p>
                </div>
              ) : (
                <>
                  <div className="rounded-xl border border-navy-100 bg-[#f8f9fc] p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-navy-400">
                      {t('Selected Community')}
                    </p>
                    <p className="mt-1 font-extrabold text-navy-900">
                      {paymentCommunity?.name}
                    </p>
                  </div>

                  <div className="mt-5 text-center">
                    <p className="text-sm font-semibold text-navy-500">
                      {t('Community Joining Fee')}
                    </p>

                    <p className="mt-1 text-4xl font-extrabold text-navy-900">
                      ₹
                      {Number(paymentSettings?.joining_fee || 0).toLocaleString(
                        intlLocale
                      )}
                    </p>

                    <p className="mt-2 text-xs text-navy-400">
                      {t('Pay using any UPI application by scanning the QR code.')}
                    </p>
                  </div>

                  <div className="mt-5 rounded-2xl border border-navy-100 p-4 text-center">
                    <p className="mb-3 text-sm font-bold text-navy-800">
                      {t('Scan Admin UPI QR Code')}
                    </p>

                    {paymentQr ? (
                      <img
                        src={paymentQr}
                        alt="Admin UPI payment QR code"
                        className="mx-auto max-h-56 w-56 rounded-xl border border-navy-100 object-contain"
                      />
                    ) : (
                      <div className="flex min-h-40 flex-col items-center justify-center gap-2 text-sm text-red-600">
                        <ImageIcon size={30} />
                        {t('Payment QR code is not available.')}
                      </div>
                    )}
                  </div>

                  <form onSubmit={handlePaymentSubmit} className="mt-6 space-y-4">
                    <div>
                      <label
                        htmlFor="transactionReference"
                        className="mb-2 block text-sm font-bold text-navy-800"
                      >
                        {t('UPI Transaction Reference / UTR')}
                      </label>

                      <input
                        id="transactionReference"
                        type="text"
                        value={transactionReference}
                        onChange={(event) =>
                          setTransactionReference(event.target.value)
                        }
                        placeholder={t('Enter transaction reference')}
                        required
                        className="w-full rounded-xl border border-navy-200 px-4 py-3 text-sm outline-none transition focus:border-saffron-500 focus:ring-2 focus:ring-saffron-100"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="paymentScreenshot"
                        className="mb-2 block text-sm font-bold text-navy-800"
                      >
                        {t('Upload Payment Screenshot')}
                      </label>

                      <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-navy-200 bg-[#fafbfe] px-4 py-6 text-center transition hover:border-saffron-400 hover:bg-saffron-50">
                        <Upload size={25} className="text-navy-400" />

                        <span className="mt-2 text-sm font-bold text-navy-700">
                          {paymentScreenshot
                            ? paymentScreenshot.name
                            : t('Choose payment screenshot')}
                        </span>

                        <span className="mt-1 text-xs text-navy-400">
                          {t('JPG, PNG or JPEG')}
                        </span>

                        <input
                          id="paymentScreenshot"
                          type="file"
                          accept="image/jpeg,image/png,image/jpg"
                          className="hidden"
                          onChange={(event) => {
                            const file = event.target.files?.[0] || null;
                            setPaymentScreenshot(file);
                            setPaymentError('');
                          }}
                        />
                      </label>
                    </div>

                    {paymentError && (
                      <div
                        role="alert"
                        className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                      >
                        {paymentError}
                      </div>
                    )}

                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-800">
                      {t('Please verify your payment before submitting. Your community membership will remain pending until the admin approves your payment.')}
                    </div>

                    <button
                      type="submit"
                      disabled={
                        paymentLoading ||
                        !paymentQr ||
                        !paymentSettings?.qr_available
                      }
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-saffron-500 px-5 py-3.5 text-sm font-extrabold text-navy-950 transition hover:bg-saffron-400 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {paymentLoading ? (
                        <>
                          <Loader2 size={18} className="animate-spin" />
                          {t('Submitting...')}
                        </>
                      ) : (
                        <>
                          <CheckCircle2 size={18} />
                          {t('Submit Payment for Approval')}
                        </>
                      )}
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
