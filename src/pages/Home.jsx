import { Link } from 'react-router-dom';
import {
  Users, ArrowRight, Heart, MessageCircle, ThumbsUp, MapPin, Calendar,
  FileText, Handshake, Megaphone, Globe, Star, TrendingUp, Shield, Sparkles, Network,
} from 'lucide-react';
import { communities } from '../data/communities';
import { events } from '../data/events';
import { issues } from '../data/issues';
import { reports } from '../data/reports';
import { indianStates } from '../data/india';
import { StatusBadge } from '../components/common';

const stepStyles = {
  saffron: 'bg-saffron-100 text-saffron-600',
  navy: 'bg-navy-100 text-navy-700',
  growth: 'bg-growth-100 text-growth-700',
};

export default function Home() {
  const featuredCommunities = communities.filter((c) => c.featured).slice(0, 6);
  const districtCount = indianStates.reduce((total, state) => total + state.districts.length, 0);
  const previewIssues = issues.slice(0, 3);
  const upcomingEvents = events.slice(0, 3);
  const previewReports = reports.slice(0, 3);

  return (
    <div>
      {/* ─── 1. Hero Section ─── */}
      <section className="relative overflow-hidden bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 text-white">
        <div className="pattern-grid absolute inset-0" />
        <div className="absolute -top-32 -right-32 w-[500px] h-[500px] rounded-full bg-saffron-500/15 blur-3xl" />
        <div className="absolute bottom-0 -left-40 w-[420px] h-[420px] rounded-full bg-growth-500/10 blur-3xl" />

        <div className="container-custom relative z-10 section-padding">
          <div className="grid lg:grid-cols-[1.15fr_0.85fr] gap-12 items-center">
          <div className="text-center lg:text-left">
          <span className="badge-saffron text-sm mb-6 inline-flex">🇮🇳 भारत का नागरिक मंच</span>

          <h1
            className="text-4xl sm:text-5xl lg:text-6xl font-extrabold leading-tight tracking-tight mt-4"
            style={{ fontFamily: 'var(--font-hindi)' }}
          >
            आइए, भारत को <span className="text-saffron-400">जोड़ें</span>।
          </h1>

          <p
            className="mt-6 text-lg sm:text-xl text-navy-200 max-w-3xl mx-auto lg:mx-0 leading-relaxed"
            style={{ fontFamily: 'var(--font-hindi)' }}
          >
            भारत की विविधता, विचारों और नागरिक आवाज़ों को एक साझा डिजिटल मंच पर जोड़ने का प्रयास।
          </p>

          <p className="mt-3 text-navy-300 text-base max-w-2xl mx-auto lg:mx-0">
            Connecting India's diversity, ideas, and citizen voices on one shared digital platform.
          </p>

          <div className="mt-10 flex flex-wrap justify-center lg:justify-start gap-3">
            <Link to="/register" className="btn-primary text-base px-6 py-3.5">
              <Sparkles size={20} /> Join JODO
            </Link>
            <Link to="/communities" className="btn-secondary !border-white/20 !text-white hover:!bg-white/10 text-lg px-8 py-4">
              <Users size={20} /> Explore Communities
            </Link>
            <Link to="/peoples-voice" className="btn-outline !border-saffron-400 !text-saffron-400 hover:!bg-saffron-500 hover:!text-white text-lg px-8 py-4">
              <Megaphone size={20} /> Share Your Voice
            </Link>
          </div>

          {/* stats strip */}
          <div className="mt-12 grid grid-cols-2 gap-3 max-w-xl mx-auto lg:mx-0">
            {[
              { value: communities.length, label: 'Planned communities' },
              { value: indianStates.length, label: 'States & UTs' },
              { value: issues.length, label: 'Sample issues' },
              { value: events.length, label: 'Sample events' },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl border border-white/10 bg-white/5 px-4 py-4 text-left backdrop-blur-sm">
                <p className="text-2xl font-bold text-white">{s.value}</p>
                <p className="text-navy-300 text-sm mt-1">{s.label}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs text-navy-400 max-w-xl mx-auto lg:mx-0">
            Community totals reflect the current catalog. Issue and event totals are sample interface data.
          </p>
          </div>
          <div className="hidden lg:block" aria-hidden="true">
            <div className="relative mx-auto max-w-md rounded-[2rem] border border-white/10 bg-white/5 p-6 shadow-2xl backdrop-blur-sm">
              <div className="absolute -top-6 -right-4 h-24 w-24 rounded-full bg-saffron-400/20 blur-2xl" />
              <p className="text-saffron-300 text-sm font-semibold">Citizen desk</p>
              <p className="mt-2 text-2xl font-bold leading-snug">One place for communities, issues, and local events.</p>
              <div className="mt-6 space-y-3">
                {[
                  ['Communities', `${communities.length} listed`],
                  ['Network', `${indianStates.length} states & UTs`],
                  ['Voice', `${issues.length} sample issues`],
                ].map(([label, value]) => (
                  <div key={label} className="flex items-center justify-between rounded-xl bg-navy-950/50 px-4 py-3">
                    <span className="text-sm text-navy-200">{label}</span>
                    <span className="text-sm font-semibold text-white">{value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          </div>
        </div>
      </section>

      {/* ─── 2. About JODO ─── */}
      <section className="section-padding bg-white">
        <div className="container-custom mx-auto">
          <div className="grid md:grid-cols-2 gap-12 items-center">
            <div>
              <span className="badge-saffron mb-4 inline-flex">🪷 JODO क्या है?</span>
              <h2 className="section-title">
                India's Citizen Participation Platform
              </h2>
              <p className="section-subtitle !mt-4">
                JODO (जोड़ो) is a first-of-its-kind digital platform that brings together citizens from every corner of India — farmers and engineers, teachers and students, workers and entrepreneurs — to connect, collaborate, and drive real change.
              </p>
              <p className="mt-4 text-navy-500">
                Whether you want to raise an issue, join a community of professionals, attend citizen events, or simply make your voice heard — JODO gives you the tools and the stage.
              </p>
              <Link to="/about" className="btn-primary mt-8 inline-flex">
                Learn More <ArrowRight size={18} />
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {[
                { icon: <Users size={28} className="text-saffron-500" />, title: 'Community First', desc: '100+ professional and social communities' },
                { icon: <Megaphone size={28} className="text-growth-600" />, title: "People's Voice", desc: 'Raise issues that matter to you' },
                { icon: <Globe size={28} className="text-navy-600" />, title: 'Pan-India Network', desc: 'Location filters for all 36 States & UTs' },
                { icon: <Shield size={28} className="text-saffron-600" />, title: 'Citizen Rights', desc: 'Transparency and accountability' },
              ].map((f) => (
                <div key={f.title} className="card text-center !p-5">
                  <div className="mx-auto mb-3 w-12 h-12 rounded-xl bg-warm-50 flex items-center justify-center">
                    {f.icon}
                  </div>
                  <h4 className="font-semibold text-navy-900 text-sm">{f.title}</h4>
                  <p className="text-navy-500 text-xs mt-1">{f.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ─── 3. How JODO Works ─── */}
      <section className="section-padding bg-warm-50">
        <div className="container-custom mx-auto text-center">
          <span className="badge-navy mb-4 inline-flex">⚙️ How It Works</span>
          <h2 className="section-title mx-auto">Four Simple Steps</h2>
          <p className="section-subtitle mx-auto text-center">
            From signing up to creating impact — your JODO journey is simple.
          </p>

          <div className="mt-14 grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {[
              { step: '01', icon: <Star size={28} />, title: 'Join', desc: 'Create your free JODO account in under a minute. Tell us your state, profession, and interests.', color: 'saffron' },
              { step: '02', icon: <Handshake size={28} />, title: 'Connect', desc: 'Discover and join communities that match your profession, passion, or cause. Meet like-minded citizens.', color: 'navy' },
              { step: '03', icon: <Megaphone size={28} />, title: 'Participate', desc: "Raise issues, attend events, share your voice on People's Voice, and contribute to reports.", color: 'growth' },
              { step: '04', icon: <TrendingUp size={28} />, title: 'Impact', desc: 'Your participation helps build transparent, data-driven citizen insights that drive real change.', color: 'saffron' },
            ].map((s) => (
              <div key={s.step} className="relative card !p-8 text-left">
                <span className="text-4xl font-black text-navy-100 absolute top-4 right-5 select-none">
                  {s.step}
                </span>
                <div className={`w-14 h-14 rounded-2xl flex items-center justify-center mb-5 ${stepStyles[s.color]}`}>
                  {s.icon}
                </div>
                <h3 className="text-xl font-bold text-navy-900">{s.title}</h3>
                <p className="mt-2 text-navy-500 text-sm leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── 4. Explore Communities ─── */}
      <section className="section-padding bg-white">
        <div className="container-custom mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between mb-10">
            <div>
              <span className="badge-saffron mb-3 inline-flex">🤝 Communities</span>
              <h2 className="section-title">Explore Communities</h2>
              <p className="section-subtitle">Join professional and social communities from across India.</p>
            </div>
            <Link to="/communities" className="btn-outline mt-4 sm:mt-0 self-start sm:self-auto">
              View All <ArrowRight size={16} />
            </Link>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {featuredCommunities.map((c) => (
              <Link key={c.id} to="/communities" className="card group flex flex-col">
                <div className="flex items-center gap-4 mb-3">
                  <span className="text-4xl">{c.icon}</span>
                  <div>
                    <h3 className="font-bold text-navy-900 group-hover:text-saffron-600 transition-colors">{c.name}</h3>
                    <p className="text-sm text-saffron-500" style={{ fontFamily: 'var(--font-hindi)' }}>{c.hindi}</p>
                  </div>
                </div>
                <p className="text-navy-500 text-sm flex-1">{c.description}</p>
                <div className="mt-4 flex items-center justify-between">
                  <span className="badge-navy"><Users size={12} className="mr-1" />{c.members.toLocaleString()} members</span>
                  <span className="badge-saffron">{c.category}</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ─── 5. People's Voice ─── */}
      <section className="section-padding bg-gradient-to-br from-saffron-50 via-warm-50 to-white">
        <div className="container-custom mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between mb-10">
            <div>
              <span className="badge-green mb-3 inline-flex">📢 People&apos;s Voice</span>
              <h2 className="section-title">Citizens Are Speaking</h2>
              <p className="section-subtitle">Sample issue cards demonstrate how citizen reports could appear on the platform.</p>
            </div>
            <Link to="/peoples-voice" className="btn-outline mt-4 sm:mt-0 self-start sm:self-auto">
              See All Issues <ArrowRight size={16} />
            </Link>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {previewIssues.map((issue) => (
              <div key={issue.id} className="card flex flex-col">
                <div className="flex items-center gap-2 mb-3">
                  <StatusBadge status={issue.status} />
                  <span className="badge-navy">{issue.category}</span>
                </div>
                <h3 className="font-bold text-navy-900 text-lg">{issue.title}</h3>
                <p className="text-navy-500 text-sm mt-2 flex-1 line-clamp-3">{issue.description}</p>
                <div className="mt-4 flex items-center gap-4 text-sm text-navy-400">
                  <span className="flex items-center gap-1"><ThumbsUp size={14} /> {issue.upvotes}</span>
                  <span className="flex items-center gap-1"><MessageCircle size={14} /> {issue.comments}</span>
                  <span className="flex items-center gap-1 ml-auto"><MapPin size={14} /> {issue.state}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── 6. India Network ─── */}
      <section className="section-padding bg-gradient-to-br from-navy-900 via-navy-800 to-navy-950 text-white relative overflow-hidden">
        <div className="absolute inset-0">
          <div className="absolute top-10 left-10 w-3 h-3 rounded-full bg-saffron-400/40 animate-pulse" />
          <div className="absolute top-1/3 right-20 w-2 h-2 rounded-full bg-growth-400/50 animate-pulse" style={{ animationDelay: '1s' }} />
          <div className="absolute bottom-20 left-1/4 w-2 h-2 rounded-full bg-saffron-400/30 animate-pulse" style={{ animationDelay: '2s' }} />
          <div className="absolute top-1/2 right-1/3 w-3 h-3 rounded-full bg-white/20 animate-pulse" style={{ animationDelay: '0.5s' }} />
          <div className="absolute bottom-10 right-10 w-2 h-2 rounded-full bg-growth-400/40 animate-pulse" style={{ animationDelay: '1.5s' }} />
        </div>

        <div className="container-custom mx-auto relative z-10 text-center">
          <span className="badge bg-white/10 text-saffron-300 mb-4 inline-flex">🗺️ India Network</span>
          <h2 className="text-3xl sm:text-4xl font-bold">Connecting Every Corner of India</h2>
          <p className="mt-4 text-navy-300 max-w-2xl mx-auto text-lg">
            Explore sample location data spanning all 36 States and Union Territories, from Kashmir to Kanyakumari and Gujarat to the North-East.
          </p>

          <div className="mt-12 grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { label: 'States & UTs', value: indianStates.length },
              { label: 'Districts in catalog', value: districtCount },
              { label: 'Communities', value: communities.length },
              { label: 'Sample events', value: events.length },
            ].map((n) => (
              <div key={n.label} className="rounded-2xl border border-white/10 bg-white/5 px-4 py-5">
                <p className="text-3xl font-bold text-white">{n.value}</p>
                <p className="text-navy-300 text-sm mt-1">{n.label}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs text-navy-400">Counts come from the included catalog. They are not live civic statistics.</p>

          <Link to="/india-network" className="btn-primary mt-10 inline-flex">
            <Network size={18} /> Explore India Network
          </Link>
        </div>
      </section>

      {/* ─── 7. Community Events ─── */}
      <section className="section-padding bg-warm-50">
        <div className="container-custom mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between mb-10">
            <div>
              <span className="badge-green mb-3 inline-flex">📅 Events</span>
              <h2 className="section-title">Upcoming Community Events</h2>
              <p className="section-subtitle">Participate in events happening across India.</p>
            </div>
            <Link to="/events" className="btn-outline mt-4 sm:mt-0 self-start sm:self-auto">
              View All Events <ArrowRight size={16} />
            </Link>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {upcomingEvents.map((ev) => (
              <div key={ev.id} className="card flex flex-col">
                <div className="flex items-center gap-2 mb-3">
                  <span className="badge-saffron">{ev.category}</span>
                  {ev.featured && <span className="badge-green">Featured</span>}
                </div>
                <h3 className="font-bold text-navy-900 text-lg">{ev.title}</h3>
                <p className="text-sm text-saffron-500 mt-1" style={{ fontFamily: 'var(--font-hindi)' }}>{ev.hindi}</p>
                <p className="text-navy-500 text-sm mt-2 flex-1 line-clamp-2">{ev.description}</p>
                <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-navy-400">
                  <span className="flex items-center gap-1"><Calendar size={14} /> {ev.date}</span>
                  <span className="flex items-center gap-1"><MapPin size={14} /> {ev.location}</span>
                </div>
                <div className="mt-2 flex items-center gap-2 text-sm text-navy-400">
                  <Users size={14} /> {ev.attendees} attendees · {ev.community}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── 8. Reports & Insights ─── */}
      <section className="section-padding bg-white">
        <div className="container-custom mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between mb-10">
            <div>
              <span className="badge-navy mb-3 inline-flex">📊 Reports</span>
              <h2 className="section-title">Reports & Insights</h2>
              <p className="section-subtitle">Sample report cards demonstrate how community insights could be presented.</p>
            </div>
            <Link to="/reports" className="btn-outline mt-4 sm:mt-0 self-start sm:self-auto">
              View All Reports <ArrowRight size={16} />
            </Link>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {previewReports.map((r) => (
              <div key={r.id} className="card flex flex-col">
                <div className="flex items-center gap-2 mb-3">
                  <span className="badge-navy">{r.category}</span>
                  <span className="badge-saffron">{r.type}</span>
                </div>
                <h3 className="font-bold text-navy-900">{r.title}</h3>
                <p className="text-navy-500 text-sm mt-2 flex-1 line-clamp-3">{r.summary}</p>
                <div className="mt-4 flex items-center gap-3 text-sm text-navy-400">
                  <span className="flex items-center gap-1"><FileText size={14} /> {r.scope}</span>
                  <span className="flex items-center gap-1"><Calendar size={14} /> {r.date}</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1">
                  {r.tags.map((t) => (
                    <span key={t} className="text-xs bg-warm-100 text-navy-600 rounded-full px-2 py-0.5">{t}</span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── 9. Join the JODO Movement CTA ─── */}
      <section className="section-padding bg-gradient-to-r from-saffron-500 via-saffron-600 to-saffron-700 text-white relative overflow-hidden">
        <div className="absolute -top-20 -right-20 w-80 h-80 rounded-full bg-white/10 blur-2xl" />
        <div className="absolute -bottom-20 -left-20 w-60 h-60 rounded-full bg-white/10 blur-2xl" />

        <div className="container-custom mx-auto relative z-10 text-center">
          <span className="text-5xl mb-4 block">🇮🇳</span>
          <h2
            className="text-3xl sm:text-5xl font-extrabold leading-tight"
            style={{ fontFamily: 'var(--font-hindi)' }}
          >
            जोड़ो आंदोलन से जुड़ें
          </h2>
          <p className="text-xl sm:text-2xl mt-2 font-semibold text-white/90">
            Join the JODO Movement
          </p>
          <p className="mt-4 text-white/80 max-w-2xl mx-auto text-lg">
            Every voice matters. Every citizen counts. Together, we can build a more connected, transparent, and participatory India.
          </p>
          <p
            className="mt-2 text-white/70 max-w-xl mx-auto"
            style={{ fontFamily: 'var(--font-hindi)' }}
          >
            हर आवाज़ मायने रखती है। हर नागरिक की गिनती होती है। आइए, साथ मिलकर भारत को जोड़ें।
          </p>

          <div className="mt-10 flex flex-wrap justify-center gap-4">
            <Link to="/register" className="bg-white text-saffron-600 font-bold rounded-xl px-8 py-4 inline-flex items-center gap-2 shadow-lg hover:shadow-xl transition-all hover:scale-105">
              <Heart size={20} /> Join JODO Today
            </Link>
            <Link to="/communities" className="border-2 border-white text-white font-bold rounded-xl px-8 py-4 inline-flex items-center gap-2 hover:bg-white/10 transition-all">
              <Users size={20} /> Explore Communities
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
