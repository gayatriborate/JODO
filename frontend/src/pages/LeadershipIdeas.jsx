
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  FileText,
  Search,
  UserRound,
  Sparkles,
  Lightbulb,
} from 'lucide-react';

import {
  Modal,
  EmptyState,
  ClearFilters,
} from '../components/common';

import { getArticles, getMyIdeas, resolveMediaUrl, submitIdea } from '../services/userFeatures';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

const formatDate = (value, month = 'short', intlLocale = 'en-IN', fallbackText = 'Date not available') => {
  if (!value) return fallbackText;

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return fallbackText;
  }

  return date.toLocaleDateString(intlLocale, {
    year: 'numeric',
    month,
    day: 'numeric',
  });
};

export default function LeadershipIdeas() {
  const { user } = useAuth();
  const { t, intlLocale } = useLanguage();
  const [query, setQuery] = useState('');
  const [selectedEntry, setSelectedEntry] = useState(null);

  const [entries, setEntries] = useState([]);
  const [total, setTotal] = useState(0);

  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [myIdeas, setMyIdeas] = useState([]);
  const [myIdeasError, setMyIdeasError] = useState('');
  const [submissionOpen, setSubmissionOpen] = useState(false);
  const [submissionSaving, setSubmissionSaving] = useState(false);
  const [submissionMessage, setSubmissionMessage] = useState('');
  const [submissionError, setSubmissionError] = useState('');
  const [ideaForm, setIdeaForm] = useState({
    title: '',
    category: '',
    person_name: '',
    excerpt: '',
    body: '',
    source_links: '',
    image: null,
  });

  useEffect(() => {
    let active = true;

    const loadArticles = async () => {
      setLoading(true);
      setError('');

      try {
        const response = await getArticles({
          page,
          per_page: 12,
          ...(query.trim()
            ? { search: query.trim() }
            : {}),
        });

        if (!active) return;

        const result = response?.data;

        // Laravel pagination response
        const articleList = Array.isArray(result?.data)
          ? result.data
          : Array.isArray(result)
            ? result
            : [];

        setEntries(articleList);
        setTotal(Number(result?.total) || articleList.length);
        setLastPage(
          Math.max(1, Number(result?.last_page) || 1)
        );
      } catch (requestError) {
        if (!active) return;

        setEntries([]);
        setTotal(0);
        setLastPage(1);

        setError(
          requestError.response?.data?.message ||
          'Unable to load published articles. Please try again.'
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadArticles();

    return () => {
      active = false;
    };
  }, [page, query]);

  useEffect(() => {
    if (!user) {
      setMyIdeas([]);
      setMyIdeasError('');
      return undefined;
    }

    let active = true;
    getMyIdeas()
      .then((response) => {
        if (active) setMyIdeas(response.data?.data || []);
      })
      .catch((requestError) => {
        if (active) {
          setMyIdeasError(requestError.response?.data?.message || 'Your submissions could not be loaded.');
        }
      });
    return () => { active = false; };
  }, [user]);

  const clearFilters = () => {
    setQuery('');
    setPage(1);
  };

  const scrollToIdeas = () => {
    document.getElementById('leadership-ideas')?.scrollIntoView({
      behavior: 'smooth',
    });
  };

  const submitNewIdea = async (event) => {
    event.preventDefault();
    setSubmissionError('');
    setSubmissionMessage('');
    setSubmissionSaving(true);
    const formData = new FormData();
    ['title', 'category', 'person_name', 'excerpt', 'body'].forEach((key) => {
      if (ideaForm[key]) formData.append(key, ideaForm[key]);
    });
    ideaForm.source_links.split(/\r?\n/).map((link) => link.trim()).filter(Boolean)
      .forEach((link, index) => formData.append(`source_links[${index}]`, link));
    if (ideaForm.image) formData.append('image', ideaForm.image);

    try {
      const response = await submitIdea(formData);
      setSubmissionMessage(response.data?.message || t('Your idea was submitted for review.'));
      setIdeaForm({
        title: '',
        category: '',
        person_name: '',
        excerpt: '',
        body: '',
        source_links: '',
        image: null,
      });
      setSubmissionOpen(false);
      const ideasResponse = await getMyIdeas();
      setMyIdeas(ideasResponse.data?.data || []);
    } catch (requestError) {
      setSubmissionError(
        requestError.response?.data?.message ||
        Object.values(requestError.response?.data?.errors || {})[0]?.[0] ||
        t('Your idea could not be submitted. Please try again.')
      );
    } finally {
      setSubmissionSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-warm-50 overflow-hidden">

      {/* ================= HERO ================= */}
      <section className="relative min-h-[540px] lg:min-h-[620px] flex items-center overflow-hidden bg-navy-950">

        {/* Background Image */}
        <div
          className="absolute inset-0 bg-cover bg-center bg-no-repeat scale-105"
          style={{
            backgroundImage:
              "url('/images/leadership/leadership-hero.jpg')",
          }}
        />

        {/* Overlay */}
        <div className="absolute inset-0 bg-gradient-to-r from-navy-950 via-navy-950/90 to-navy-950/45" />
        <div className="absolute inset-0 bg-gradient-to-t from-navy-950 via-transparent to-navy-950/20" />

        {/* Decorative circles */}
        <div className="absolute -top-28 -right-28 w-[420px] h-[420px] rounded-full border border-white/10" />
        <div className="absolute -top-16 -right-16 w-[320px] h-[320px] rounded-full border border-saffron-400/20" />
        <div className="absolute bottom-10 right-10 w-40 h-40 rounded-full bg-saffron-500/5 blur-3xl" />

        <div className="relative z-10 container-custom px-4 sm:px-6 lg:px-8 py-20 lg:py-24 w-full">

          <div className="max-w-4xl">

            {/* Label */}
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-saffron-400/30 bg-saffron-500/10 backdrop-blur-md mb-6">
              <Sparkles className="w-4 h-4 text-saffron-400" />

              <span className="text-xs sm:text-sm text-saffron-300 font-bold uppercase tracking-[0.2em]">
                {t('Leadership · Knowledge · Ideas')}
              </span>
            </div>

            {/* Heading */}
            <h1 className="text-4xl sm:text-5xl lg:text-7xl font-extrabold text-white tracking-tight leading-[1.08]">
              {t('Public Leadership')}

              <span className="block text-saffron-400 mt-2">
                {t('& Ideas')}
              </span>
            </h1>

            <h2 className="text-xl sm:text-2xl lg:text-3xl text-white/80 font-medium mt-4">
              {t('Public Leadership and Ideas')}
            </h2>

            {/* Description */}
            <p className="max-w-2xl mt-6 text-base sm:text-lg lg:text-xl text-white/65 leading-relaxed">
              {t('Explore public profiles, perspectives, knowledge and ideas that inspire conversations and shape the future of our society.')}
            </p>

            {/* CTA */}
            <div className="flex flex-wrap gap-4 mt-9">

              <button
                type="button"
                onClick={scrollToIdeas}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-saffron-500 hover:bg-saffron-600 text-white font-bold shadow-lg shadow-saffron-900/20 transition-all hover:-translate-y-0.5"
              >
                {t('Explore Ideas')}
                <ArrowRight className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={scrollToIdeas}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border border-white/20 bg-white/5 hover:bg-white/10 backdrop-blur-md text-white font-semibold transition-all"
              >
                <BookOpen className="w-5 h-5" />
                {t('Discover Knowledge')}
              </button>

            </div>
          </div>

          {/* Hero Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-5 max-w-3xl mt-14">

            <div className="rounded-2xl border border-white/10 bg-white/[0.06] backdrop-blur-md p-4 sm:p-5">
              <Lightbulb className="w-5 h-5 text-saffron-400 mb-3" />

              <p className="text-2xl sm:text-3xl font-extrabold text-white">
                {total}
              </p>

              <p className="text-white/50 text-xs sm:text-sm mt-1">
                {t('Total Entries')}
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.06] backdrop-blur-md p-4 sm:p-5">
              <UserRound className="w-5 h-5 text-saffron-400 mb-3" />

              <p className="text-2xl sm:text-3xl font-extrabold text-white">
                {entries.length}
              </p>

              <p className="text-white/50 text-xs sm:text-sm mt-1">
                {t('Articles on This Page')}
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.06] backdrop-blur-md p-4 sm:p-5 col-span-2 sm:col-span-1">
              <BookOpen className="w-5 h-5 text-saffron-400 mb-3" />

              <p className="text-2xl sm:text-3xl font-extrabold text-white">
                {total}
              </p>

              <p className="text-white/50 text-xs sm:text-sm mt-1">
                {t('Published Articles')}
              </p>
            </div>

          </div>
        </div>

        {/* Bottom accent */}
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-saffron-500 via-saffron-300 to-transparent" />

      </section>

      {/* ================= PUBLICATION NOTICE ================= */}
      <div className="bg-saffron-50 border-b border-saffron-200">
        <div className="container-custom px-4 sm:px-6 lg:px-8 py-3 flex items-start gap-3">

          <Lightbulb className="w-5 h-5 text-saffron-600 flex-shrink-0 mt-0.5" />

          <p className="text-sm text-navy-700 leading-relaxed">
            {t('This section displays published articles available in the JODO content library. Separate public profile and speech records are not supported by the current database.')}
          </p>

        </div>

        <section className="container-custom px-4 py-8 sm:px-6 lg:px-8" aria-labelledby="idea-submission-title">
          <div className="rounded-2xl border border-navy-100 bg-white p-5 shadow-sm sm:flex sm:items-center sm:justify-between sm:gap-6">
            <div>
              <h2 id="idea-submission-title" className="text-lg font-extrabold text-navy-900">{t('Share a leadership profile or idea')}</h2>
              <p className="mt-1 text-sm text-navy-500">{t('Submissions are private until reviewed and published.')}</p>
              {submissionMessage && <p role="status" className="mt-2 text-sm font-semibold text-emerald-700">{submissionMessage}</p>}
              {submissionError && <p role="alert" className="mt-2 text-sm font-semibold text-red-700">{submissionError}</p>}
              {myIdeasError && <p role="alert" className="mt-2 text-sm text-red-700">{myIdeasError}</p>}
            </div>
            {user ? (
              <button type="button" onClick={() => setSubmissionOpen((open) => !open)}className="mt-4 shrink-0 rounded-xl bg-saffron-500 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-saffron-900/20 transition-all hover:bg-saffron-600 sm:mt-0">
                {submissionOpen ? t('Close form') : t('Submit an idea')}
              </button>
            ) : (
              <Link to="/login" className="mt-4 inline-flex shrink-0 rounded-xl bg-saffron-500 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-saffron-900/20 transition-all hover:bg-saffron-600 sm:mt-0">
                {t('Sign in to submit')}
              </Link>
            )}
          </div>

          {submissionOpen && user && (
            <form onSubmit={submitNewIdea} className="mt-4 grid gap-4 rounded-2xl border border-navy-100 bg-white p-5 shadow-sm md:grid-cols-2">
              <label className="text-sm font-semibold text-navy-700">{t('Title')}
                <input required maxLength={255} value={ideaForm.title} onChange={(event) => setIdeaForm((current) => ({ ...current, title: event.target.value }))} className="input-field mt-2" />
              </label>
              <label className="text-sm font-semibold text-navy-700">{t('Category')}
                <input required maxLength={100} value={ideaForm.category} onChange={(event) => setIdeaForm((current) => ({ ...current, category: event.target.value }))} className="input-field mt-2" />
              </label>
              <label className="text-sm font-semibold text-navy-700">{t('Person / public figure (optional)')}
                <input value={ideaForm.person_name} onChange={(event) => setIdeaForm((current) => ({ ...current, person_name: event.target.value }))} className="input-field mt-2" />
              </label>
              <label className="text-sm font-semibold text-navy-700">{t('Short summary (optional)')}
                <textarea rows={2} maxLength={5000} value={ideaForm.excerpt} onChange={(event) => setIdeaForm((current) => ({ ...current, excerpt: event.target.value }))} className="input-field mt-2" />
              </label>
              <label className="text-sm font-semibold text-navy-700 md:col-span-2">{t('Idea or profile details')}
                <textarea required rows={6} maxLength={100000} value={ideaForm.body} onChange={(event) => setIdeaForm((current) => ({ ...current, body: event.target.value }))} className="input-field mt-2" />
              </label>
              <label className="text-sm font-semibold text-navy-700 md:col-span-2">{t('Sources and references (one URL per line)')}
                <textarea rows={3} value={ideaForm.source_links} onChange={(event) => setIdeaForm((current) => ({ ...current, source_links: event.target.value }))} className="input-field mt-2" />
              </label>
              <label className="text-sm font-semibold text-navy-700 md:col-span-2">{t('Image (optional, JPG/PNG/WEBP, up to 5 MB)')}
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setIdeaForm((current) => ({ ...current, image: event.target.files?.[0] || null }))} className="input-field mt-2" />
              </label>
              <div className="flex items-center justify-end md:col-span-2">
                <button type="submit" disabled={submissionSaving} className="rounded-xl bg-saffron-600 px-5 py-3 text-sm font-bold text-white disabled:opacity-60">
                  {submissionSaving ? t('Submitting…') : t('Send for review')}
                </button>
              </div>
            </form>
          )}

          {user && myIdeas.length > 0 && (
            <div className="mt-4 rounded-2xl border border-navy-100 bg-white p-5">
              <h3 className="font-bold text-navy-900">{t('Your submissions')}</h3>
              <ul className="mt-3 space-y-2">
                {myIdeas.map((idea) => (
                  <li key={idea.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-navy-100 pt-3 text-sm">
                    <span className="font-semibold text-navy-800">{idea.title}</span>
                    <span className="rounded-full bg-navy-50 px-3 py-1 text-xs font-bold capitalize text-navy-700">{t(idea.status.replaceAll('_', ' '))}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>

      {/* ================= CONTENT SECTION ================= */}
      <section
        id="leadership-ideas"
        className="section-padding scroll-mt-20"
      >
        <div className="container-custom">

          {/* Section Header */}
          <div className="mb-9">

            <div className="flex items-center gap-2 text-saffron-600 font-bold text-xs uppercase tracking-[0.2em] mb-3">
              <span className="w-8 h-0.5 bg-saffron-500" />
              {t('Knowledge & Perspectives')}
            </div>

            <h2 className="text-3xl sm:text-4xl font-extrabold text-navy-950">
              {t('Explore Leadership & Ideas')}
            </h2>

            <p className="text-navy-500 mt-3 max-w-2xl leading-relaxed">
              {t('Explore published articles and ideas from the JODO content library.')}
            </p>

          </div>

          {/* ================= FILTER PANEL ================= */}
          <div className="rounded-3xl border border-navy-100 bg-white shadow-sm p-4 sm:p-6 mb-8">

            <div className="grid gap-3">

              {/* Search */}
              <label className="relative block">

                <span className="sr-only">
                  {t('Search leadership and ideas')}
                </span>

                <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-400" />

                <input
                  type="search"
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setPage(1);
                  }}
                  placeholder={t('Search published articles...')}
                  className="input-field !pl-10"
                />

              </label>

            </div>

            {/* Filter Description */}
            <div className="mt-5 pt-4 border-t border-navy-100 flex flex-wrap items-center justify-between gap-3">

              <div className="flex items-center gap-2 text-sm text-navy-500">
                <FileText className="w-4 h-4" />
                {t('Only published articles are listed')}
              </div>

              <ClearFilters
                visible={Boolean(query)}
                onClear={clearFilters}
              />

            </div>
          </div>

          {/* ================= RESULTS HEADER ================= */}
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">

            <div>
              <p className="text-sm text-navy-500">
                {t(total !== 1 ? 'Showing {count} articles' : 'Showing {count} article', { count: total })}
              </p>

              <p className="text-xs text-navy-400 mt-1">
                {t('Published articles')}
              </p>
            </div>

          </div>

          {/* ================= CONTENT CARDS ================= */}
          {error && (
            <p
              role="alert"
              className="mb-4 rounded-xl bg-red-50 p-4 text-sm text-red-700"
            >
              {error}
            </p>
          )}

          {loading ? (
            <p className="py-12 text-center text-navy-600">
              {t('Loading articles...')}
            </p>
          ) : entries.length === 0 ? (
            <EmptyState
              icon="🔎"
              title={t('No entries found')}
              message={t('Try a different search term or check back later.')}
            />
          ) : (

            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">

              {entries.map((entry) => (
                <article
                  key={entry.id}
                  className="group relative bg-white rounded-2xl border border-navy-100 overflow-hidden flex flex-col transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-navy-900/5 hover:border-saffron-300"
                >

                  {/* Top Accent */}
                  <div className="h-1 w-full bg-gradient-to-r from-saffron-400 via-saffron-500 to-navy-700" />
                  {entry.image_url && (
                    <img src={resolveMediaUrl(entry.image_url)} alt="" className="aspect-[16/9] w-full object-cover" loading="lazy" />
                  )}

                  <div className="p-5 sm:p-6 flex flex-col flex-1">

                    {/* Publication Badge */}
                    <div className="flex items-center justify-between gap-3 mb-5">
                      <span className="badge-saffron">{t(entry.category || 'Published Article')}</span>
                    </div>

                    {/* Icon */}
                    <div className="w-12 h-12 rounded-xl bg-navy-50 flex items-center justify-center mb-4 group-hover:bg-saffron-50 transition-colors">
                      <BookOpen className="w-6 h-6 text-navy-600 group-hover:text-saffron-600 transition-colors" />
                    </div>

                    {/* Title */}
                    <h2 className="text-lg sm:text-xl font-extrabold text-navy-900 leading-snug group-hover:text-saffron-600 transition-colors">
                      {entry.title || t('Untitled Article')}
                    </h2>

                    {/* Author */}
                    <p className="mt-3 flex items-center gap-2 text-sm text-navy-500">
                      <UserRound className="h-4 w-4 flex-shrink-0" />
                      {entry.person_name || entry.author?.name || t('Author not specified')}
                    </p>

                    {/* Summary */}
                    <p className="mt-4 flex-1 text-sm leading-relaxed text-navy-600 line-clamp-4">
                      {entry.excerpt || entry.body || t('No summary available.')}
                    </p>

                    {/* Footer */}
                    <div className="mt-5 flex items-center justify-between border-t border-navy-100 pt-4 gap-3">

                      {/* Date */}
                      <span className="flex items-center gap-1.5 text-xs text-navy-400">
                        <Calendar className="h-3.5 w-3.5 flex-shrink-0" />

                        {formatDate(entry.published_at, 'short', intlLocale, t('Date not available'))}
                      </span>

                      {/* Read More */}
                      <button
                        type="button"
                        onClick={() => setSelectedEntry(entry)}
                        className="inline-flex items-center gap-1 text-sm font-bold text-saffron-600 hover:text-saffron-700 transition-colors"
                      >
                        {t('Read more')}

                        <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
                      </button>

                    </div>
                  </div>
                </article>
              ))}

            </div>
          )}

          {/* ================= PAGINATION ================= */}
          {!loading && lastPage > 1 && (
            <nav
              className="mt-8 flex items-center justify-center gap-3"
              aria-label={t('Article pages')}
            >

              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((current) => current - 1)}
                className="btn-secondary disabled:cursor-not-allowed disabled:opacity-50"
              >
                {t('Previous')}
              </button>

              <span className="text-sm text-navy-600">
                {t('Page {page} of {last}', { page, last: lastPage })}
              </span>

              <button
                type="button"
                disabled={page >= lastPage}
                onClick={() => setPage((current) => current + 1)}
                className="btn-secondary disabled:cursor-not-allowed disabled:opacity-50"
              >
                {t('Next')}
              </button>

            </nav>
          )}

        </div>
      </section>

      {/* ================= DETAILS MODAL ================= */}
      <Modal
        isOpen={Boolean(selectedEntry)}
        onClose={() => setSelectedEntry(null)}
        title={selectedEntry?.title || ''}
      >

        {selectedEntry && (
          <div className="space-y-5">

            {/* Publication Badge */}
            <div className="flex flex-wrap gap-2">
              <span className="badge-saffron">
                {t('Published Article')}
              </span>
            </div>

            {/* Author */}
            <p className="flex items-center gap-2 text-sm text-navy-500">
              <UserRound className="h-4 w-4" />
              {selectedEntry.person_name || selectedEntry.author?.name || t('Author not specified')}
            </p>

            {/* Date */}
            <p className="flex items-center gap-2 text-sm text-navy-500">
              <Calendar className="h-4 w-4" />
              {formatDate(selectedEntry.published_at, 'long', intlLocale, t('Date not available'))}
            </p>

            {/* Article Content */}
            <div>
              <h3 className="font-bold text-navy-900 mb-2">
                {t('Overview')}
              </h3>

              <p className="text-navy-700 leading-relaxed whitespace-pre-line">
                {selectedEntry.body ||
                  selectedEntry.excerpt ||
                  t('No article text is available.')}
              </p>
            </div>

            {selectedEntry.source_links?.length > 0 && (
              <div>
                <h3 className="font-bold text-navy-900 mb-2">{t('Sources and references')}</h3>
                <ul className="space-y-2">
                  {selectedEntry.source_links.map((source) => (
                    <li key={source}>
                      <a href={source} target="_blank" rel="noreferrer" className="break-all text-sm font-semibold text-saffron-700 underline">
                        {source}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}

          </div>
        )}

      </Modal>

    </div>
  );
}
