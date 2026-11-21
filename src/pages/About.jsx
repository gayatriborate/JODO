import { Link } from 'react-router-dom';
import {
  Heart, Users, Globe, Lightbulb, Target, Shield,
  BookOpen, Megaphone, TrendingUp, ArrowRight, Eye, Compass,
  Network, Landmark, Scale, Star,
} from 'lucide-react';
import { PageHeader } from '../components/common';
import { communities } from '../data/communities';
import { indianStates } from '../data/india';

export default function About() {
  return (
    <div>
      {/* ─── Page Header ─── */}
      <PageHeader
        title="About JODO"
        hindi="JODO के बारे में"
        subtitle="JODO (जोड़ो) is India's citizen participation platform — connecting communities, amplifying voices, and empowering every citizen to shape the future of the nation."
      />

      {/* ─── What is JODO ─── */}
      <section className="section-padding bg-white">
        <div className="container-custom mx-auto">
          <div className="grid md:grid-cols-2 gap-14 items-center">
            <div>
              <span className="badge-saffron mb-4 inline-flex">🪷 What is JODO?</span>
              <h2 className="section-title">A Platform for Every Citizen</h2>
              <p className="section-subtitle">
                JODO — meaning "Connect" in Hindi — is a first-of-its-kind digital platform built for India's citizens. It is not a social media app. It is not a government portal. It is a citizen-powered space where people from every walk of life come together to raise issues, share ideas, build communities, and participate meaningfully in the life of the nation.
              </p>
              <p className="mt-4 text-navy-500 leading-relaxed">
                From farmers in Rajasthan to software developers in Bengaluru, from teachers in Bihar to doctors in Kerala — JODO brings India's incredible diversity under one roof. With over 100 professional and social communities, a voice platform for citizen issues, pan-India events, and data-driven insights, JODO makes civic participation accessible, inclusive, and impactful.
              </p>
            </div>

            <div className="bg-gradient-to-br from-navy-50 to-warm-100 rounded-3xl p-8 sm:p-10">
              <h3 className="text-xl font-bold text-navy-900 mb-4" style={{ fontFamily: 'var(--font-hindi)' }}>
                जोड़ो का मतलब
              </h3>
              <p className="text-navy-600 leading-relaxed" style={{ fontFamily: 'var(--font-hindi)' }}>
                "जोड़ो" का अर्थ है — जोड़ना, जुड़ना, साथ आना। JODO एक ऐसा मंच है जो भारत के नागरिकों को एक-दूसरे से, अपने समुदायों से, और अपने देश की प्रगति से जोड़ता है।
              </p>
              <div className="mt-6 grid grid-cols-3 gap-4 text-center">
                <div>
                  <span className="text-3xl">🤝</span>
                  <p className="text-sm font-semibold text-navy-800 mt-2">Connect</p>
                  <p className="text-xs text-navy-500">जोड़ना</p>
                </div>
                <div>
                  <span className="text-3xl">📢</span>
                  <p className="text-sm font-semibold text-navy-800 mt-2">Voice</p>
                  <p className="text-xs text-navy-500">आवाज़</p>
                </div>
                <div>
                  <span className="text-3xl">🌱</span>
                  <p className="text-sm font-semibold text-navy-800 mt-2">Grow</p>
                  <p className="text-xs text-navy-500">विकास</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── Vision & Mission ─── */}
      <section className="section-padding bg-warm-50">
        <div className="container-custom mx-auto">
          <div className="grid md:grid-cols-2 gap-8">
            {/* Vision */}
            <div className="card !p-10 border-t-4 border-t-saffron-500">
              <div className="w-14 h-14 rounded-2xl bg-saffron-100 flex items-center justify-center mb-5">
                <Eye size={28} className="text-saffron-600" />
              </div>
              <h3 className="text-2xl font-bold text-navy-900">Our Vision</h3>
              <p className="text-saffron-600 font-medium mt-1" style={{ fontFamily: 'var(--font-hindi)' }}>
                हमारा दृष्टिकोण
              </p>
              <p className="mt-4 text-navy-600 text-lg leading-relaxed">
                To build a connected India where every citizen's voice is heard, every community is empowered, and civic participation becomes a way of life — not a privilege, but a right exercised freely.
              </p>
            </div>

            {/* Mission */}
            <div className="card !p-10 border-t-4 border-t-growth-500">
              <div className="w-14 h-14 rounded-2xl bg-growth-100 flex items-center justify-center mb-5">
                <Target size={28} className="text-growth-600" />
              </div>
              <h3 className="text-2xl font-bold text-navy-900">Our Mission</h3>
              <p className="text-growth-600 font-medium mt-1" style={{ fontFamily: 'var(--font-hindi)' }}>
                हमारा मिशन
              </p>
              <p className="mt-4 text-navy-600 text-lg leading-relaxed">
                To create an inclusive digital platform for citizen participation that connects India's diverse communities, amplifies grassroots voices, and transforms citizen concerns into actionable insights for a better India.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ─── Our Purpose ─── */}
      <section className="section-padding bg-gradient-to-br from-navy-900 via-navy-800 to-navy-950 text-white relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-saffron-500/5 rounded-full -translate-y-1/2 translate-x-1/2" />
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-growth-500/5 rounded-full translate-y-1/2 -translate-x-1/2" />

        <div className="container-custom mx-auto relative z-10 text-center">
          <span className="badge bg-white/10 text-saffron-300 mb-4 inline-flex">🎯 Our Purpose</span>
          <h2 className="text-3xl sm:text-4xl font-bold">Why Does JODO Exist?</h2>
          <p className="mt-4 text-navy-300 max-w-3xl mx-auto text-lg leading-relaxed">
            India is a nation of 1.4 billion voices — but many go unheard. Communities across the country face challenges every day: broken roads, teacher shortages, environmental hazards, labour rights violations. These are not just statistics — they are the lived experiences of real people.
          </p>
          <p className="mt-4 text-navy-400 max-w-3xl mx-auto">
            JODO exists to bridge the gap between citizens and change. It gives every Indian — regardless of language, profession, caste, or geography — a platform to connect with their peers, share their concerns, and participate in building a better nation.
          </p>

          <div className="mt-14 grid sm:grid-cols-3 gap-8 max-w-4xl mx-auto">
            {[
              { icon: <Megaphone size={32} />, title: 'Amplify Voices', desc: 'Give every citizen a platform to speak up, raise issues, and be heard at scale.' },
              { icon: <Network size={32} />, title: 'Build Bridges', desc: 'Connect communities across profession, geography, language, and social boundaries.' },
              { icon: <TrendingUp size={32} />, title: 'Drive Change', desc: 'Transform citizen concerns into transparent reports and actionable insights.' },
            ].map((p) => (
              <div key={p.title} className="text-center">
                <div className="w-16 h-16 rounded-2xl bg-white/10 flex items-center justify-center mx-auto text-saffron-400 mb-4">
                  {p.icon}
                </div>
                <h4 className="font-bold text-lg">{p.title}</h4>
                <p className="text-navy-300 text-sm mt-2">{p.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── Why JODO ─── */}
      <section className="section-padding bg-white">
        <div className="container-custom mx-auto">
          <div className="text-center mb-14">
            <span className="badge-saffron mb-4 inline-flex">💡 Why JODO?</span>
            <h2 className="section-title mx-auto">Why India Needs JODO</h2>
            <p className="section-subtitle mx-auto text-center">
              JODO is different from any other platform — here's why it matters.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              {
                icon: <Users size={28} className="text-saffron-600" />,
                title: 'Community-Centered',
                desc: 'Over 100 communities built around professions, causes, and social groups — not algorithms and ads.',
              },
              {
                icon: <Globe size={28} className="text-navy-600" />,
                title: 'Pan-India Reach',
                desc: 'Citizens from all 36 States and Union Territories. Urban and rural. Metro and village.',
              },
              {
                icon: <Shield size={28} className="text-growth-600" />,
                title: 'Citizen-First, Not Partisan',
                desc: 'JODO is a citizen platform — not a political party tool. Issues, not ideology. People, not propaganda.',
              },
              {
                icon: <BookOpen size={28} className="text-saffron-500" />,
                title: 'Transparency & Insights',
                desc: 'All citizen data is compiled into public reports. No hidden agendas — just transparent, data-driven insights.',
              },
              {
                icon: <Lightbulb size={28} className="text-growth-500" />,
                title: 'Inclusive by Design',
                desc: 'Multi-language support. Designed for first-time internet users and power users alike. Hindi + English throughout.',
              },
              {
                icon: <Heart size={28} className="text-saffron-600" />,
                title: 'Free & Open',
                desc: 'JODO is completely free for all citizens. No premium tiers, no paywalls. Every voice gets equal reach.',
              },
            ].map((r) => (
              <div key={r.title} className="card !p-8 flex flex-col">
                <div className="w-14 h-14 rounded-2xl bg-warm-50 flex items-center justify-center mb-4">
                  {r.icon}
                </div>
                <h3 className="text-lg font-bold text-navy-900">{r.title}</h3>
                <p className="mt-2 text-navy-500 text-sm leading-relaxed flex-1">{r.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── Our Approach ─── */}
      <section className="section-padding bg-warm-50">
        <div className="container-custom mx-auto">
          <div className="text-center mb-14">
            <span className="badge-navy mb-4 inline-flex">🧭 Our Approach</span>
            <h2 className="section-title mx-auto">How We Build JODO</h2>
            <p className="section-subtitle mx-auto text-center">
              JODO is designed with intention — every feature serves a purpose.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-8">
            {[
              {
                icon: <Compass size={28} className="text-saffron-600" />,
                title: 'Ground-Up Design',
                desc: 'JODO is built by listening to citizens first. Features are inspired by real needs — from ASHA workers in Jharkhand to startup founders in Hyderabad. We build what people actually need.',
              },
              {
                icon: <Scale size={28} className="text-navy-600" />,
                title: 'Balanced & Neutral',
                desc: 'The platform serves all citizens equally. We do not favour any political party, religion, caste, or ideology. Our commitment is to India\'s citizens, not to any agenda.',
              },
              {
                icon: <Landmark size={28} className="text-growth-600" />,
                title: 'Democratic Participation',
                desc: 'Every feature on JODO is designed to encourage democratic participation — from community discussions to raising issues to attending public events. Your voice is your vote.',
              },
              {
                icon: <Star size={28} className="text-saffron-500" />,
                title: 'Continuous Evolution',
                desc: 'JODO is not a finished product — it is a living platform that evolves with its citizens. New communities, features, and regions are added continuously based on citizen feedback.',
              },
            ].map((a) => (
              <div key={a.title} className="card !p-8 flex gap-5">
                <div className="w-14 h-14 rounded-2xl bg-warm-50 flex items-center justify-center shrink-0">
                  {a.icon}
                </div>
                <div>
                  <h3 className="text-lg font-bold text-navy-900">{a.title}</h3>
                  <p className="mt-2 text-navy-500 text-sm leading-relaxed">{a.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section-padding bg-white">
        <div className="container-custom">
          <div className="text-center mb-12">
            <span className="badge-navy mb-4 inline-flex">Timeline</span>
            <h2 className="section-title mx-auto">How participation unfolds</h2>
            <p className="section-subtitle mx-auto text-center">A product story for the interface — not a claim about a live national rollout.</p>
          </div>
          <ol className="grid md:grid-cols-4 gap-4">
            {[
              ['01', 'Listen', 'Citizens describe a local concern in their own words.'],
              ['02', 'Connect', 'They find a community that already works on that topic.'],
              ['03', 'Gather', 'Events and discussions keep the conversation in one place.'],
              ['04', 'Share', 'Sample reports show how those conversations could be summarized.'],
            ].map(([step, title, text]) => (
              <li key={step} className="card !p-6">
                <p className="text-sm font-bold text-saffron-600">{step}</p>
                <h3 className="mt-2 text-lg font-bold text-navy-900">{title}</h3>
                <p className="mt-2 text-sm text-navy-500 leading-relaxed">{text}</p>
              </li>
            ))}
          </ol>
          <div className="mt-8 grid sm:grid-cols-3 gap-4">
            {[
              [communities.length, 'Communities in the catalog'],
              [indianStates.length, 'States and Union Territories'],
              [indianStates.reduce((total, state) => total + state.districts.length, 0), 'Districts available to select'],
            ].map(([value, label]) => (
              <div key={label} className="rounded-2xl bg-navy-900 text-white p-6">
                <p className="text-3xl font-bold">{value}</p>
                <p className="mt-1 text-sm text-navy-300">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── Citizen Participation ─── */}
      <section className="section-padding bg-white">
        <div className="container-custom mx-auto text-center">
          <span className="badge-green mb-4 inline-flex">✊ Citizen Participation</span>
          <h2 className="section-title mx-auto">Your Platform, Your Power</h2>
          <p className="section-subtitle mx-auto text-center">
            JODO puts the power of participation in your hands. Here's what you can do.
          </p>

          <div className="mt-14 grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { emoji: '📢', title: 'Raise Issues', desc: 'Report local problems, infrastructure gaps, and governance failures.' },
              { emoji: '🤝', title: 'Join Communities', desc: 'Connect with peers from your profession or social group across India.' },
              { emoji: '📅', title: 'Attend Events', desc: 'Participate in town halls, workshops, rallies, and community meets.' },
              { emoji: '📊', title: 'View Reports', desc: 'Access transparent, data-driven citizen insights and community summaries.' },
            ].map((c) => (
              <div key={c.title} className="card !p-6 text-center">
                <span className="text-4xl">{c.emoji}</span>
                <h4 className="font-bold text-navy-900 mt-3">{c.title}</h4>
                <p className="text-navy-500 text-sm mt-2">{c.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── Community Collaboration ─── */}
      <section className="section-padding bg-gradient-to-r from-saffron-500 via-saffron-600 to-saffron-700 text-white relative overflow-hidden">
        <div className="absolute -top-16 -right-16 w-72 h-72 rounded-full bg-white/10 blur-2xl" />
        <div className="absolute -bottom-16 -left-16 w-56 h-56 rounded-full bg-white/10 blur-2xl" />

        <div className="container-custom mx-auto relative z-10">
          <div className="grid md:grid-cols-2 gap-12 items-center">
            <div>
              <span className="badge bg-white/20 text-white mb-4 inline-flex">🤝 Community Collaboration</span>
              <h2 className="text-3xl sm:text-4xl font-bold">Stronger Together</h2>
              <p
                className="text-white/80 text-lg mt-1"
                style={{ fontFamily: 'var(--font-hindi)' }}
              >
                साथ मिलकर हम मज़बूत हैं
              </p>
              <p className="mt-4 text-white/80 leading-relaxed">
                JODO believes that real change happens when communities work together. When a farmer in Punjab connects with a farmer in Tamil Nadu, when a nurse in Jharkhand shares insights with a doctor in Delhi — that's when India truly becomes one.
              </p>
              <p className="mt-3 text-white/70">
                Our community collaboration model encourages cross-community dialogue, joint events, shared reports, and collective advocacy — because no single community can solve India's challenges alone.
              </p>
              <Link to="/communities" className="mt-8 inline-flex items-center gap-2 bg-white text-saffron-600 font-bold rounded-xl px-6 py-3 hover:shadow-lg transition-all">
                Explore Communities <ArrowRight size={18} />
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {[
                { emoji: '🌾', label: 'Kisan Jodo', members: '12,450' },
                { emoji: '🚀', label: 'Yuva Jodo', members: '18,920' },
                { emoji: '👩', label: 'Mahila Jodo', members: '15,600' },
                { emoji: '🇮🇳', label: 'Citizen Jodo', members: '25,600' },
              ].map((c) => (
                <div key={c.label} className="bg-white/15 backdrop-blur-sm rounded-2xl p-5 text-center">
                  <span className="text-3xl">{c.emoji}</span>
                  <p className="font-bold text-white mt-2">{c.label}</p>
                  <p className="text-white/70 text-sm">{c.members} members</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ─── CTA ─── */}
      <section className="section-padding bg-navy-900 text-white text-center">
        <div className="container-custom mx-auto">
          <h2
            className="text-3xl sm:text-4xl font-extrabold"
            style={{ fontFamily: 'var(--font-hindi)' }}
          >
            आइए, भारत को जोड़ें। 🇮🇳
          </h2>
          <p className="mt-3 text-navy-300 text-lg max-w-xl mx-auto">
            Join thousands of citizens already building a connected India through JODO.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-4">
            <Link to="/register" className="btn-primary text-lg px-8 py-4">
              Join JODO <ArrowRight size={18} />
            </Link>
            <Link to="/communities" className="btn-secondary !border-white/20 !text-white hover:!bg-white/10 text-lg px-8 py-4">
              Explore Communities
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
