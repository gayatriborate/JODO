import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bell,
  Calendar,
  CheckCircle,
  ChevronRight,
  Clock,
  CreditCard,
  LogIn,
  Megaphone,
  MessageSquare,
  PanelLeft,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { Modal, StatusBadge } from '../components/common/index';
import CitizenProfileModal from '../components/dashboard/CitizenProfileModal';
import DashboardSidebar from '../components/dashboard/DashboardSidebar';
import { getUser } from '../services/auth';
import {
  getCommunityAnnouncements,
  getCommunityMessages,
  getCommunityPaymentHistory,
  getDistricts,
  getEvents,
  getMyCommunity,
  getMyEventRegistrations,
  getMyEventProposals,
  getMyIdeas,
  getMyIssues,
  getNotifications,
  getStates,
  leaveCommunity,
  markAllNotificationsRead,
  markNotificationRead,
  resolveMediaUrl,
  updateUserProfile,
} from '../services/userFeatures';
import {
  formatEventDateTime,
  isPastEvent,
  parseEventTimestamp,
} from '../utils/eventDates';

const panelSurface =
  'rounded-xl border border-navy-100 bg-white shadow-[0_1px_2px_rgba(29,53,87,0.04)] overflow-hidden';

const SUMMARY_GRID_CLASSES = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-2 lg:grid-cols-3',
  4: 'grid-cols-2 lg:grid-cols-4',
};

const profileFormFromUser = (user) => ({
  name: user?.name || '',
  email: user?.email || '',
  profession: user?.profile?.profession || '',
  state_id: user?.profile?.state_id ? String(user.profile.state_id) : '',
  district_id: user?.profile?.district_id ? String(user.profile.district_id) : '',
  state: user?.profile?.state?.name || '',
  district: user?.profile?.district?.name || '',
  city: user?.profile?.city || '',
  language: user?.profile?.preferred_language || '',
});

const getProfilePhotoUrl = (user) => {
  const raw =
    user?.profile?.profile_photo_url ||
    user?.profile?.profile_photo ||
    user?.profile_photo_url ||
    user?.profile_photo ||
    '';
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^(?:https?:\/\/|\/storage\/|data:|blob:)/i.test(trimmed)) {
    return resolveMediaUrl(trimmed);
  }
  return resolveMediaUrl(`/storage/${trimmed.replace(/^\/+/, '')}`);
};

const getCommunityThumbnail = (community) => {
  const candidate = community?.image_url || community?.image || '';
  if (!candidate || candidate === 'default') return '';
  if (/^(?:https?:\/\/|\/|data:|blob:)/i.test(candidate)) {
    return resolveMediaUrl(candidate);
  }
  return resolveMediaUrl(`/storage/${candidate.replace(/^\/+/, '')}`);
};

const parseTimestamp = (value) => {
  if (!value) return 0;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? 0 : ms;
};

export default function Dashboard() {
  const navigate = useNavigate();
  const { user, setUser, logout } = useAuth();
  const { t, intlLocale } = useLanguage();

  const [profileForm, setProfileForm] = useState(() => profileFormFromUser(user));
  const [profilePhoto, setProfilePhoto] = useState(null);
  const [profilePhotoName, setProfilePhotoName] = useState('');
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  const [recordsModalOpen, setRecordsModalOpen] = useState(false);
  const [activeRecordTab, setActiveRecordTab] = useState('payments');

  const [joinedCommunities, setJoinedCommunities] = useState([]);
  const [myIssues, setMyIssues] = useState([]);
  const [myIdeas, setMyIdeas] = useState([]);
  const [events, setEvents] = useState([]);
  const [registeredEvents, setRegisteredEvents] = useState([]);
  const [myEventProposals, setMyEventProposals] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [paymentHistory, setPaymentHistory] = useState([]);
  const [states, setStates] = useState([]);
  const [districts, setDistricts] = useState([]);

  const [communityDiscussions, setCommunityDiscussions] = useState([]);
  const [communityAnnouncements, setCommunityAnnouncements] = useState([]);
  const [feedLoading, setFeedLoading] = useState(false);
  const [communitiesModalOpen, setCommunitiesModalOpen] = useState(false);
  const [notificationsModalOpen, setNotificationsModalOpen] = useState(false);
  const [showAllNotifications, setShowAllNotifications] = useState(false);
  const [notificationFilter, setNotificationFilter] = useState('all');
  const [dataAvailability, setDataAvailability] = useState({
    communities: false,
    activities: false,
    issues: false,
    events: false,
  });

  const [pageError, setPageError] = useState('');
  const [profileError, setProfileError] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [saved, setSaved] = useState(false);
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState('');
  const [failedCommunityThumbs, setFailedCommunityThumbs] = useState({});
  const [referenceNow] = useState(() => Date.now());
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => typeof window !== 'undefined' && window.innerWidth >= 768 && window.innerWidth < 1024
  );
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [activeSidebarSection, setActiveSidebarSection] = useState('dashboard');
  const [communityPickerMode, setCommunityPickerMode] = useState(null);

  useEffect(() => {
    if (!user) return undefined;

    let active = true;
    setProfileForm(profileFormFromUser(user));
    setDashboardLoading(true);

    Promise.allSettled([
      getMyCommunity(),
      getMyIssues({ per_page: 100 }),
      getEvents({ per_page: 100 }),
      getMyEventRegistrations(),
      getMyEventProposals(),
      getNotifications(),
      getStates(),
      getCommunityPaymentHistory(),
      getMyIdeas(),
    ])
      .then((results) => {
        if (!active) return;

        const [
          membershipRes,
          issueRes,
          eventRes,
          registrationRes,
          proposalRes,
          notificationRes,
          stateRes,
          paymentRes,
          ideasRes,
        ] = results;

        if (membershipRes.status === 'fulfilled') {
          const joinedList =
            membershipRes.value.data?.communities ||
            (membershipRes.value.data?.community ? [membershipRes.value.data.community] : []);
          setJoinedCommunities(
            joinedList.map((community) => ({
              ...community,
              members: Number(
                community.memberships_count ??
                  community.members_count ??
                  community.members?.length ??
                  0
              ),
            }))
          );
        }

        if (issueRes.status === 'fulfilled') {
          setMyIssues(issueRes.value.data?.data || []);
        }

        if (eventRes.status === 'fulfilled') {
          setEvents(eventRes.value.data?.data || []);
        }

        if (registrationRes.status === 'fulfilled') {
          setRegisteredEvents(
            (registrationRes.value.data?.data || [])
              .map((registration) => registration.event)
              .filter(Boolean)
          );
        }

        if (proposalRes.status === 'fulfilled') {
          setMyEventProposals(proposalRes.value.data?.data || []);
        }

        if (notificationRes.status === 'fulfilled') {
          setNotifications(
            (notificationRes.value.data?.data || []).map((notification) => ({
              ...notification,
              read: Boolean(notification.read_at),
              text: notification.data?.message || notification.data?.title || notification.type,
              time: notification.created_at,
            }))
          );
        }

        if (stateRes.status === 'fulfilled') {
          setStates(stateRes.value.data?.data || []);
        }

        if (paymentRes.status === 'fulfilled') {
          setPaymentHistory(paymentRes.value.data?.data || []);
        }

        if (ideasRes.status === 'fulfilled') {
          setMyIdeas(ideasRes.value.data?.data || []);
        }

        setDataAvailability({
          communities: membershipRes.status === 'fulfilled',
          activities: [registrationRes, proposalRes, issueRes, ideasRes, paymentRes].some(
            (res) => res.status === 'fulfilled'
          ),
          issues: issueRes.status === 'fulfilled',
          events: eventRes.status === 'fulfilled',
        });

        const primaryFailure = [membershipRes, issueRes, eventRes, notificationRes].find(
          (res) => res.status === 'rejected'
        );
        if (primaryFailure && [membershipRes, issueRes, eventRes].every((res) => res.status === 'rejected')) {
          setPageError(
            primaryFailure.reason?.response?.data?.message || t('Unable to load your dashboard data.')
          );
        }
      })
      .finally(() => {
        if (active) setDashboardLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user, t]);

  useEffect(() => {
    const activeCommunities = joinedCommunities
      .filter((community) => !community.membership_status || community.membership_status === 'active')
      .slice(0, 3);

    if (activeCommunities.length === 0) {
      setCommunityAnnouncements([]);
      setCommunityDiscussions([]);
      setFeedLoading(false);
      return undefined;
    }

    let active = true;
    setFeedLoading(true);

    Promise.allSettled(
      activeCommunities.map(async (community) => {
        const [annRes, msgRes] = await Promise.allSettled([
          getCommunityAnnouncements(community.id),
          getCommunityMessages(community.id, { per_page: 5 }),
        ]);

        const announcements =
          annRes.status === 'fulfilled'
            ? (annRes.value.data?.data || annRes.value.data?.announcements || []).slice(0, 3).map((item) => ({
                ...item,
                communityName: community.name,
                communityId: community.id,
              }))
            : [];

        const messages =
          msgRes.status === 'fulfilled'
            ? (msgRes.value.data?.data || []).slice(0, 4).map((msg) => ({
                ...msg,
                communityName: community.name,
                communityId: community.id,
              }))
            : [];

        return { announcements, messages };
      })
    )
      .then((results) => {
        if (!active) return;
        const allAnnouncements = [];
        const allMessages = [];
        results.forEach((result) => {
          if (result.status === 'fulfilled') {
            allAnnouncements.push(...result.value.announcements);
            allMessages.push(...result.value.messages);
          }
        });
        setCommunityAnnouncements(allAnnouncements);
        setCommunityDiscussions(allMessages);
      })
      .finally(() => {
        if (active) setFeedLoading(false);
      });

    return () => {
      active = false;
    };
  }, [joinedCommunities]);

  useEffect(() => {
    const stateId = profileForm.state_id;
    if (!stateId) {
      setDistricts([]);
      return;
    }

    let active = true;
    getDistricts(stateId)
      .then(({ data }) => {
        if (active) setDistricts(data.data || []);
      })
      .catch((requestError) => {
        if (active) setProfileError(requestError.response?.data?.message || t('Unable to load districts.'));
      });

    return () => {
      active = false;
    };
  }, [profileForm.state_id, t]);

  const profileFields = [
    profileForm.name,
    profileForm.email,
    profileForm.profession,
    profileForm.state_id,
    profileForm.district_id,
    profileForm.city,
    profileForm.language,
  ];

  const profileCompletion = Math.round(
    (profileFields.filter(Boolean).length / profileFields.length) * 100
  );

  const registeredEventIds = useMemo(
    () => new Set(registeredEvents.map((event) => String(event.id))),
    [registeredEvents]
  );

  const joinedCommunityIds = useMemo(
    () => new Set(joinedCommunities.map((community) => String(community.id))),
    [joinedCommunities]
  );

  const upcomingEvents = useMemo(() => {
    return events
      .filter((event) => {
        if (isPastEvent(event, referenceNow)) return false;
        if (!event.community?.id) return true;
        return (
          joinedCommunityIds.has(String(event.community.id)) ||
          registeredEventIds.has(String(event.id))
        );
      })
      .sort((a, b) => {
        const startA = parseEventTimestamp(a.starts_at) ?? Number.MAX_SAFE_INTEGER;
        const startB = parseEventTimestamp(b.starts_at) ?? Number.MAX_SAFE_INTEGER;
        return startA - startB;
      });
  }, [events, joinedCommunityIds, referenceNow, registeredEventIds]);

  const activityFeedItems = useMemo(() => {
    const items = [];

    communityDiscussions.forEach((msg) => {
      const sender = msg.user?.name || t('Citizen');
      items.push({
        id: `disc-${msg.communityId}-${msg.id}`,
        kind: 'Discussion',
        title: `${sender} · ${msg.communityName}`,
        summary: msg.message || '',
        timestamp: parseTimestamp(msg.created_at),
        dateLabel: msg.created_at
          ? new Date(msg.created_at).toLocaleString(intlLocale, { dateStyle: 'medium', timeStyle: 'short' })
          : '',
        to: `/community/${msg.communityId}/chat`,
        badge: t('Discussion'),
      });
    });

    communityAnnouncements.forEach((ann) => {
      const rawDate = ann.published_at || ann.created_at;
      items.push({
        id: `ann-${ann.communityId}-${ann.id}`,
        kind: 'Announcement',
        title: ann.title,
        summary: ann.communityName,
        timestamp: parseTimestamp(rawDate),
        dateLabel: rawDate ? new Date(rawDate).toLocaleDateString(intlLocale, { dateStyle: 'medium' }) : '',
        to: `/community/${ann.communityId}`,
        badge: t('Announcement'),
      });
    });

    upcomingEvents.slice(0, 4).forEach((ev) => {
      items.push({
        id: `ev-${ev.id}`,
        kind: 'Events',
        title: ev.title,
        summary: [ev.community?.name, ev.venue].filter(Boolean).join(' · ') || t('Upcoming Events'),
        timestamp: parseEventTimestamp(ev.starts_at) ?? 0,
        dateLabel: formatEventDateTime(ev.starts_at, undefined, intlLocale),
        to: '/events',
        badge: t('Upcoming'),
      });
    });

    myIssues.slice(0, 4).forEach((issue) => {
      items.push({
        id: `issue-${issue.id}`,
        kind: 'Activity',
        title: t('Submitted issue: {title}', { title: issue.title }),
        summary: `${t('Submission status')}: ${t(issue.status)}`,
        timestamp: parseTimestamp(issue.created_at),
        dateLabel: issue.created_at
          ? new Date(issue.created_at).toLocaleDateString(intlLocale, { dateStyle: 'medium' })
          : '',
        to: '/peoples-voice',
        badge: t('Activity'),
      });
    });

    myIdeas.slice(0, 3).forEach((idea) => {
      items.push({
        id: `idea-${idea.id}`,
        kind: 'Activity',
        title: t('Submitted idea: {title}', { title: idea.title }),
        summary: idea.category || t('Leadership & Ideas'),
        timestamp: parseTimestamp(idea.created_at),
        dateLabel: idea.created_at
          ? new Date(idea.created_at).toLocaleDateString(intlLocale, { dateStyle: 'medium' })
          : '',
        to: '/leadership',
        badge: t('Activity'),
      });
    });

    paymentHistory.slice(0, 3).forEach((payment) => {
      items.push({
        id: `pay-${payment.id}`,
        kind: 'Activity',
        title: payment.community?.name || t('Community payment'),
        summary: `₹${Number(payment.amount || 0).toLocaleString(intlLocale)} · ${t(
          payment.status ? `${payment.status.charAt(0).toUpperCase()}${payment.status.slice(1)}` : 'Pending'
        )}`,
        timestamp: parseTimestamp(payment.created_at),
        dateLabel: payment.created_at
          ? new Date(payment.created_at).toLocaleDateString(intlLocale, { dateStyle: 'medium' })
          : '',
        actionTab: 'payments',
        badge: t('Payment'),
      });
    });

    return items.sort((a, b) => b.timestamp - a.timestamp);
  }, [
    communityAnnouncements,
    communityDiscussions,
    intlLocale,
    myIdeas,
    myIssues,
    paymentHistory,
    t,
    upcomingEvents,
  ]);

  const recentActivityItems = useMemo(
    () => activityFeedItems.slice(0, 5),
    [activityFeedItems]
  );

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const visibleNotifications = useMemo(() => {
    const list =
      notificationFilter === 'unread'
        ? notifications.filter((n) => !n.read)
        : notifications;
    return showAllNotifications ? list : list.slice(0, 6);
  }, [notificationFilter, notifications, showAllNotifications]);

  const totalUserActivitiesCount =
    registeredEvents.length + myEventProposals.length + myIssues.length + myIdeas.length + paymentHistory.length;

  const displayName = user?.name || t('Citizen');
  const avatarUrl = getProfilePhotoUrl(user);
  const showAvatarPhoto = Boolean(avatarUrl && failedAvatarUrl !== avatarUrl);

  const summaryCards = useMemo(() => {
    const cards = [];
    if (dataAvailability.communities) {
      cards.push({
        id: 'communities',
        label: t('My Communities'),
        value: joinedCommunities.length.toLocaleString(intlLocale),
        icon: Users,
        onClick: () => setCommunitiesModalOpen(true),
      });
    }
    if (dataAvailability.activities) {
      cards.push({
        id: 'activities',
        label: t('My Activities'),
        value: totalUserActivitiesCount.toLocaleString(intlLocale),
        icon: Activity,
        onClick: () => openRecordsModal('events'),
      });
    }
    if (dataAvailability.issues) {
      cards.push({
        id: 'issues',
        label: t('My Issues'),
        value: myIssues.length.toLocaleString(intlLocale),
        icon: AlertTriangle,
        onClick: () => openRecordsModal('issues'),
      });
    }
    if (dataAvailability.events) {
      cards.push({
        id: 'events',
        label: t('Upcoming Events'),
        value: upcomingEvents.length.toLocaleString(intlLocale),
        icon: Calendar,
        onClick: () => openRecordsModal('events'),
      });
    }
    return cards;
  }, [
    dataAvailability,
    intlLocale,
    joinedCommunities.length,
    myIssues.length,
    myEventProposals.length,
    t,
    totalUserActivitiesCount,
    upcomingEvents.length,
  ]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const handleLeave = async (communityId) => {
    const confirmed = window.confirm(t('Are you sure you want to leave this community?'));
    if (!confirmed) return;

    try {
      await leaveCommunity(communityId);
      const { data } = await getMyCommunity();
      const joinedList =
        data?.communities || (data?.community ? [data.community] : []);
      setJoinedCommunities(
        joinedList.map((community) => ({
          ...community,
          members: Number(
            community.memberships_count ??
              community.members_count ??
              community.members?.length ??
              0
          ),
        }))
      );
      setPageError('');
    } catch (requestError) {
      setPageError(requestError.response?.data?.message || t('Unable to leave this community.'));
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileError('');
    const profileData = {
      name: profileForm.name.trim(),
      profession: profileForm.profession,
      city: profileForm.city,
      preferred_language: profileForm.language,
      state_id: profileForm.state_id || null,
      district_id: profileForm.district_id || null,
    };
    const requestData = profilePhoto ? new FormData() : profileData;
    if (profilePhoto) {
      Object.entries(profileData).forEach(([key, value]) => requestData.append(key, value ?? ''));
      requestData.append('profile_photo', profilePhoto);
    }

    try {
      await updateUserProfile(requestData);
      const { data } = await getUser();
      setUser(data.user);
      setProfileForm(profileFormFromUser(data.user));
      setProfilePhoto(null);
      setProfilePhotoName('');
      setFailedAvatarUrl('');
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (requestError) {
      setProfileError(requestError.response?.data?.message || t('Unable to save profile changes.'));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleMarkRead = async (id) => {
    try {
      await markNotificationRead(id);
      setNotifications((current) =>
        current.map((notification) =>
          notification.id === id ? { ...notification, read: true } : notification
        )
      );
    } catch (requestError) {
      setPageError(requestError.response?.data?.message || t('Unable to update notification.'));
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsRead();
      setNotifications((current) =>
        current.map((notification) => ({ ...notification, read: true }))
      );
    } catch (requestError) {
      setPageError(requestError.response?.data?.message || t('Unable to update notifications.'));
    }
  };

  const openRecordsModal = (tab = 'payments') => {
    setActiveRecordTab(tab);
    setRecordsModalOpen(true);
  };

  const scrollToElement = (elementId) => {
    const target = document.getElementById(elementId);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSelectDashboard = () => {
    setActiveSidebarSection('dashboard');
    scrollToElement('dashboard-top');
  };

  const handleSelectCommunities = () => {
    setActiveSidebarSection('communities');
    setCommunitiesModalOpen(true);
  };

  const handleSelectDiscussions = () => {
    setActiveSidebarSection('discussions');
    setCommunityPickerMode('discussions');
  };

  const handleSelectAnnouncements = () => {
    setActiveSidebarSection('announcements');
    setCommunityPickerMode('announcements');
  };

  const handleSelectIssues = () => {
    setActiveSidebarSection('issues');
    openRecordsModal('issues');
  };

  const handleSelectNotifications = () => {
    setActiveSidebarSection('notifications');
    setNotificationsModalOpen(true);
  };

  const handleOpenProfile = () => {
    setActiveSidebarSection('profile');
    setProfileModalOpen(true);
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-warm-50 flex items-center justify-center px-4">
        <div className="max-w-md w-full rounded-xl bg-white border border-navy-100 shadow-sm text-center p-8">
          <div className="w-14 h-14 rounded-xl bg-navy-50 flex items-center justify-center mx-auto mb-4">
            <LogIn className="w-7 h-7 text-navy-700" />
          </div>
          <h2 className="text-xl font-bold text-navy-900 mb-2">{t('Please Login First')}</h2>
          <p className="text-sm text-navy-500 mb-6">{t('You need to be logged in to access your dashboard.')}</p>
          <Link to="/login" className="btn-primary inline-flex items-center gap-2">
            <LogIn className="w-4 h-4" />
            {t('Go to Login')}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-[calc(100dvh-4.5rem)] bg-warm-50 text-navy-900">
      <DashboardSidebar
        activeSection={activeSidebarSection}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        counts={{
          communities: joinedCommunities.length,
          issues: myIssues.length,
          unreadNotifications: unreadCount,
        }}
        onSelectDashboard={handleSelectDashboard}
        onSelectCommunities={handleSelectCommunities}
        onSelectDiscussions={handleSelectDiscussions}
        onSelectAnnouncements={handleSelectAnnouncements}
        onSelectIssues={handleSelectIssues}
        onSelectNotifications={handleSelectNotifications}
        onOpenProfile={handleOpenProfile}
        onLogout={handleLogout}
      />

      <div id="dashboard-top" className="flex-1 min-w-0 flex flex-col">
        <main className="w-full flex-1 px-4 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-5">
          {/* 1. Prominent Navy Welcome Banner */}
          <section
            aria-labelledby="dashboard-welcome-heading"
            className="overflow-hidden rounded-2xl bg-gradient-to-r from-navy-900 via-navy-800 to-navy-900 px-5 py-5 sm:px-7 sm:py-6 text-white shadow-[0_6px_20px_rgba(29,53,87,0.14)]"
          >
            <div className="flex items-center justify-between gap-4 sm:gap-6">
              <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => setMobileSidebarOpen(true)}
                  aria-label={t('Portal Menu')}
                  aria-expanded={mobileSidebarOpen}
                  className="md:hidden mt-0.5 sm:mt-0 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20 cursor-pointer"
                >
                  <PanelLeft className="h-4.5 w-4.5" />
                </button>

                <div className="min-w-0">
                  <h1
                    id="dashboard-welcome-heading"
                    className="text-xl sm:text-2xl lg:text-[1.75rem] font-bold tracking-tight text-white break-words"
                  >
                    {t('Welcome back,')} {displayName}
                  </h1>
                  <p className="mt-1 text-xs sm:text-sm text-navy-100/90">
                    {t('Your citizen portal at a glance.')}
                  </p>
                </div>
              </div>

              {showAvatarPhoto ? (
                <img
                  src={avatarUrl}
                  alt={displayName}
                  onError={() => setFailedAvatarUrl(avatarUrl)}
                  className="h-14 w-14 sm:h-16 sm:w-16 lg:h-[4.5rem] lg:w-[4.5rem] shrink-0 rounded-full border-2 border-saffron-400/80 object-cover bg-navy-800 shadow-md"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="flex h-14 w-14 sm:h-16 sm:w-16 lg:h-[4.5rem] lg:w-[4.5rem] shrink-0 items-center justify-center rounded-full border-2 border-saffron-400/75 bg-white/10 text-lg sm:text-xl font-bold text-white shadow-md"
                >
                  {displayName.slice(0, 1).toUpperCase()}
                </div>
              )}
            </div>
          </section>

          {pageError && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
              {pageError}
            </div>
          )}

          {/* 2. Compact Summary Cards (real API data only) */}
          {dashboardLoading ? (
            <section aria-label={t('My Overview')} className={panelSurface}>
              <div className="grid grid-cols-2 lg:grid-cols-4 divide-y divide-navy-100 lg:divide-y-0 lg:divide-x">
                {Array.from({ length: 4 }, (_, idx) => (
                  <div key={idx} className="px-4 py-4 animate-pulse space-y-2">
                    <div className="h-3 w-20 rounded bg-navy-100" />
                    <div className="h-6 w-10 rounded bg-navy-100" />
                  </div>
                ))}
              </div>
            </section>
          ) : summaryCards.length > 0 ? (
            <section aria-labelledby="overview-metrics-heading" className={panelSurface}>
              <h2 id="overview-metrics-heading" className="sr-only">
                {t('My Overview')}
              </h2>
              <div
                className={`grid ${SUMMARY_GRID_CLASSES[summaryCards.length] || 'grid-cols-2 lg:grid-cols-4'} divide-y divide-navy-100 lg:divide-y-0 lg:divide-x`}
              >
                {summaryCards.map((card, index) => {
                  const CardIcon = card.icon;
                  const needsRightDividerOnMobile =
                    summaryCards.length > 1 && index % 2 === 0;

                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={card.onClick}
                      className={`group block w-full text-left px-4 py-3.5 sm:px-5 transition-colors hover:bg-warm-50/70 cursor-pointer ${
                        needsRightDividerOnMobile ? 'border-r border-navy-100 lg:border-r-0' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-medium text-navy-500">
                        <span className="truncate">{card.label}</span>
                        <CardIcon className="h-4 w-4 text-navy-400 group-hover:text-saffron-600 shrink-0" />
                      </div>
                      <p className="mt-1.5 text-2xl font-bold tracking-tight text-navy-900 tabular-nums">
                        {card.value}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>
          ) : null}

          {/* 3. Small Quick Actions Section (max 3-4 actions, no sidebar link duplicates) */}
          <section
            aria-labelledby="quick-actions-heading"
            className="rounded-xl border border-navy-100 bg-white px-4 py-3.5 sm:px-5 shadow-[0_1px_2px_rgba(29,53,87,0.04)]"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 id="quick-actions-heading" className="text-sm font-semibold text-navy-800">
                {t('Quick Actions')}
              </h2>

              <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap items-center">
                <Link
    to="/communities"
    className="inline-flex items-center justify-center gap-2 rounded-lg bg-orange-500 px-3.5 py-2 text-xs sm:text-sm font-semibold text-navy-950 transition-colors hover:bg-orange-400"
  >
    <Users className="h-4 w-4 text-navy-950 shrink-0" />
    <span>{t('Join Community')}</span>
  </Link>

                <Link
                  to="/peoples-voice"
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-navy-200 bg-warm-50/70 px-3.5 py-2 text-xs sm:text-sm font-semibold text-navy-800 transition-colors hover:border-saffron-400 hover:bg-saffron-50/60"
                >
                  <AlertTriangle className="h-4 w-4 text-saffron-600 shrink-0" />
                  <span>{t('Raise an Issue')}</span>
                </Link>

                <button
                  type="button"
                  onClick={() => openRecordsModal('payments')}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-navy-200 bg-warm-50/70 px-3.5 py-2 text-xs sm:text-sm font-semibold text-navy-800 transition-colors hover:border-saffron-400 hover:bg-saffron-50/60 cursor-pointer"
                >
                  <CreditCard className="h-4 w-4 text-navy-600 shrink-0" />
                  <span>{t('Payment History')}</span>
                </button>

                <Link
                  to="/events?propose=1"
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-saffron-200 bg-saffron-50/70 px-3.5 py-2 text-xs sm:text-sm font-semibold text-navy-800 transition-colors hover:border-saffron-400 hover:bg-saffron-100/70"
                >
                  <Calendar className="h-4 w-4 text-saffron-700 shrink-0" />
                  <span>{t('Propose an Event')}</span>
                </Link>
              </div>
            </div>
          </section>

          {/* 4. Compact Recent Activity (only when real activity data exists) */}
          {!dashboardLoading && !feedLoading && recentActivityItems.length > 0 && (
            <section aria-labelledby="recent-activity-heading" className={panelSurface}>
              <div className="border-b border-navy-100 px-4 py-3 sm:px-5">
                <h2 id="recent-activity-heading" className="text-sm font-bold text-navy-900">
                  {t('Recent Activity')}
                </h2>
              </div>

              <div className="divide-y divide-navy-100">
                {recentActivityItems.map((item) => {
                  const iconEl =
                    item.kind === 'Discussion' ? (
                      <MessageSquare className="h-4 w-4 text-saffron-600" />
                    ) : item.kind === 'Announcement' ? (
                      <Megaphone className="h-4 w-4 text-growth-600" />
                    ) : item.kind === 'Events' ? (
                      <Calendar className="h-4 w-4 text-navy-600" />
                    ) : (
                      <Clock className="h-4 w-4 text-navy-500" />
                    );

                  const rowContent = (
                    <div className="group flex items-center gap-3 px-4 py-3 sm:px-5 transition-colors hover:bg-warm-50/70">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-warm-100">
                        {iconEl}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-navy-900 group-hover:text-saffron-800">
                          {item.title}
                        </p>
                        {item.dateLabel && (
                          <p className="mt-0.5 text-[11px] text-navy-400">{item.dateLabel}</p>
                        )}
                      </div>
                      <span className="shrink-0 rounded-md bg-navy-50 px-2 py-0.5 text-[11px] font-medium text-navy-600">
                        {item.badge}
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-navy-300 transition-transform group-hover:translate-x-0.5 group-hover:text-saffron-600" />
                    </div>
                  );

                  if (item.actionTab) {
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => openRecordsModal(item.actionTab)}
                        className="block w-full text-left cursor-pointer"
                      >
                        {rowContent}
                      </button>
                    );
                  }

                  return (
                    <Link key={item.id} to={item.to} className="block">
                      {rowContent}
                    </Link>
                  );
                })}
              </div>
            </section>
          )}
        </main>

      {/* Edit Profile Modal */}
      <CitizenProfileModal
        isOpen={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
        profileForm={profileForm}
        setProfileForm={setProfileForm}
        states={states}
        districts={districts}
        profilePhotoName={profilePhotoName}
        onSelectPhoto={(file) => {
          setProfilePhoto(file);
          setProfilePhotoName(file?.name || '');
        }}
        onSaveProfile={handleSaveProfile}
        savingProfile={savingProfile}
        saved={saved}
        profileError={profileError}
        profileCompletion={profileCompletion}
      />

      {/* Citizen Submissions & Payment History Modal */}
      <Modal
        isOpen={recordsModalOpen}
        onClose={() => setRecordsModalOpen(false)}
        title={t('My Records')}
      >
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5 rounded-lg bg-warm-100 p-1">
            {[
              { id: 'payments', label: `${t('Payment History')} (${paymentHistory.length})` },
              { id: 'issues', label: `${t('My Issues')} (${myIssues.length})` },
              { id: 'events', label: `${t('Registered Events')} (${registeredEvents.length})` },
              { id: 'event-proposals', label: `${t('My Event Proposals')} (${myEventProposals.length})` },
              { id: 'ideas', label: `${t('My Ideas')} (${myIdeas.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveRecordTab(tab.id)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  activeRecordTab === tab.id
                    ? 'bg-white text-navy-900 shadow-xs'
                    : 'text-navy-600 hover:text-navy-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeRecordTab === 'payments' && (
            <div className="divide-y divide-navy-100 rounded-xl border border-navy-100">
              {paymentHistory.length === 0 ? (
                <p className="p-4 text-xs text-navy-500">
                  {t('You have no community payment submissions.')}
                </p>
              ) : (
                paymentHistory.map((payment) => (
                  <div key={payment.id} className="flex items-center justify-between gap-3 p-3.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-navy-900">
                        {payment.community?.name || t('Community payment')}
                      </p>
                      <p className="mt-0.5 text-[11px] text-navy-400">
                        {t('Submitted {datetime}', {
                          datetime: payment.created_at
                            ? new Date(payment.created_at).toLocaleString(intlLocale)
                            : '',
                        })}
                      </p>
                      {payment.rejection_reason && (
                        <p className="mt-1 text-xs font-semibold text-red-600">
                          {t('Reason: {reason}', { reason: payment.rejection_reason })}
                        </p>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-bold text-navy-900">
                        ₹{Number(payment.amount).toLocaleString(intlLocale)}
                      </p>
                      <p
                        className={`text-xs font-bold capitalize ${
                          payment.status === 'approved'
                            ? 'text-emerald-600'
                            : payment.status === 'rejected'
                              ? 'text-red-600'
                              : 'text-amber-600'
                        }`}
                      >
                        {t(
                          payment.status
                            ? `${payment.status.charAt(0).toUpperCase()}${payment.status.slice(1)}`
                            : 'Pending'
                        )}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeRecordTab === 'issues' && (
            <div className="space-y-3">
              <div className="divide-y divide-navy-100 rounded-xl border border-navy-100">
                {myIssues.length === 0 ? (
                  <div className="p-5 text-center">
                    <p className="text-xs text-navy-500">{t('You have not submitted any issues.')}</p>
                    <Link
                      to="/peoples-voice"
                      onClick={() => setRecordsModalOpen(false)}
                      className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-saffron-700"
                    >
                      {t('Submit a civic issue')} <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                ) : (
                  myIssues.map((sub) => (
                    <div
                      key={sub.id}
                      className="flex items-center justify-between gap-3 p-3.5"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-navy-900">{sub.title}</p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-navy-400">
                          <StatusBadge status={sub.status} />
                          {sub.tracking_id && (
                            <span className="font-mono text-navy-600">{sub.tracking_id}</span>
                          )}
                          {sub.category && <span>{t(sub.category)}</span>}
                          <span>{new Date(sub.created_at).toLocaleDateString(intlLocale)}</span>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {myIssues.length > 0 && (
                <div className="flex justify-end">
                  <Link
                    to="/peoples-voice"
                    onClick={() => setRecordsModalOpen(false)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-orange-500 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-orange-400"
                  >
                    {t('Raise New Issue')} <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              )}
            </div>
          )}

          {activeRecordTab === 'events' && (
            <div className="divide-y divide-navy-100 rounded-xl border border-navy-100">
              {registeredEvents.length === 0 ? (
                <div className="p-5 text-center">
                  <p className="text-xs text-navy-500">{t('You have not registered for an event yet.')}</p>
                  <Link
                    to="/events"
                    onClick={() => setRecordsModalOpen(false)}
                    className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-saffron-700"
                  >
                    {t('Browse all events')} <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              ) : (
                registeredEvents.map((event) => (
                  <Link
                    key={event.id}
                    to="/events"
                    onClick={() => setRecordsModalOpen(false)}
                    className="flex items-center justify-between gap-3 p-3.5 hover:bg-warm-50/70"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-navy-900">{event.title}</p>
                      <p className="mt-0.5 text-[11px] text-navy-500">
                        {formatEventDateTime(event.starts_at, undefined, intlLocale)}
                        {event.venue ? ` · ${event.venue}` : ''}
                      </p>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-navy-300" />
                  </Link>
                ))
              )}
            </div>
          )}

          {activeRecordTab === 'event-proposals' && (
            <div className="divide-y divide-navy-100 rounded-xl border border-navy-100">
              {myEventProposals.length === 0 ? (
                <div className="p-5 text-center">
                  <p className="text-xs text-navy-500">{t('You have not proposed any events yet.')}</p>
                  <Link
                    to="/events?propose=1"
                    onClick={() => setRecordsModalOpen(false)}
                    className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-saffron-700"
                  >
                    {t('Propose an Event')} <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              ) : (
                myEventProposals.map((proposal) => (
                  <div key={proposal.id} className="flex flex-col gap-2 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-navy-900">{proposal.title}</p>
                      <p className="mt-1 text-[11px] text-navy-500">
                        {[proposal.community?.name, proposal.district, proposal.state].filter(Boolean).join(' · ') || t('National event')}
                        {proposal.submitted_at ? ` · ${new Date(proposal.submitted_at).toLocaleDateString(intlLocale)}` : ''}
                      </p>
                      <p className={`mt-1 text-xs font-bold ${
                        proposal.approval_status === 'approved' ? 'text-emerald-700'
                          : proposal.approval_status === 'rejected' ? 'text-red-700'
                            : proposal.approval_status === 'changes_requested' ? 'text-amber-700'
                              : 'text-blue-700'
                      }`}>
                        {t(proposal.approval_status || 'Pending')}
                      </p>
                      {proposal.approval_feedback && (
                        <p className="mt-1 whitespace-pre-wrap text-xs text-navy-600">
                          {t('Admin feedback')}: {proposal.approval_feedback}
                        </p>
                      )}
                    </div>
                    {proposal.approval_status === 'changes_requested' && (
                      <Link
                        to={`/events?editProposal=${proposal.id}`}
                        onClick={() => setRecordsModalOpen(false)}
                        className="inline-flex shrink-0 items-center justify-center rounded-lg bg-navy-900 px-3 py-2 text-xs font-bold text-white hover:bg-navy-800"
                      >
                        {t('Edit & Resubmit')}
                      </Link>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {activeRecordTab === 'ideas' && (
            <div className="divide-y divide-navy-100 rounded-xl border border-navy-100">
              {myIdeas.length === 0 ? (
                <div className="p-5 text-center">
                  <p className="text-xs text-navy-500">{t('No submitted ideas yet.')}</p>
                  <Link
                    to="/leadership"
                    onClick={() => setRecordsModalOpen(false)}
                    className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-saffron-700"
                  >
                    {t('Share an Idea')} <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              ) : (
                myIdeas.map((idea) => (
                  <Link
                    key={idea.id}
                    to="/leadership"
                    onClick={() => setRecordsModalOpen(false)}
                    className="flex items-center justify-between gap-3 p-3.5 hover:bg-warm-50/70"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-navy-900">{idea.title}</p>
                      <div className="mt-1 flex items-center gap-2 text-[11px] text-navy-400">
                        {idea.status && <StatusBadge status={idea.status} />}
                        {idea.category && <span>{idea.category}</span>}
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-navy-300" />
                  </Link>
                ))
              )}
            </div>
          )}
        </div>
      </Modal>

      {/* Community Selector Modal for Discussions & Announcements */}
      <Modal
        isOpen={Boolean(communityPickerMode)}
        onClose={() => setCommunityPickerMode(null)}
        title={
          communityPickerMode === 'discussions'
            ? t('Select a Community for Discussions')
            : t('Select a Community for Announcements')
        }
      >
        <div className="space-y-4">
          <p className="text-xs text-navy-500">
            {communityPickerMode === 'discussions'
              ? t('Choose one of your joined communities to view its discussions.')
              : t('Choose one of your joined communities to view its announcements.')}
          </p>

          {joinedCommunities.length === 0 ? (
            <div className="rounded-xl border border-navy-100 bg-warm-50/60 p-6 text-center">
              <p className="text-sm font-semibold text-navy-900">{t('No Community Joined Yet')}</p>
              <p className="mt-1 text-xs text-navy-500">
                {t('Explore all available communities and join the ones you are interested in.')}
              </p>
              <Link
                to="/communities"
                onClick={() => setCommunityPickerMode(null)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy-800"
              >
                {t('Explore Communities')} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-navy-100 rounded-xl border border-navy-100">
              {joinedCommunities.map((community) => {
                const isActiveMember =
                  !community.membership_status || community.membership_status === 'active';
                const targetUrl =
                  communityPickerMode === 'discussions'
                    ? `/community/${community.id}/chat`
                    : `/community/${community.id}`;

                return (
                  <div
                    key={community.id}
                    className="flex flex-col gap-2.5 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-navy-900">{community.name}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-navy-500">
                        <span>{t('{count} members', { count: community.members.toLocaleString(intlLocale) })}</span>
                        <span
                          className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-semibold ${
                            isActiveMember
                              ? 'bg-growth-50 text-growth-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {isActiveMember ? t('Active Member') : t('Awaiting Approval')}
                        </span>
                      </div>
                      {!isActiveMember && (
                        <p className="mt-1 text-[11px] text-amber-700">
                          {t('Your membership request is currently awaiting approval.')}
                        </p>
                      )}
                    </div>

                    {isActiveMember ? (
                      <Link
                        to={targetUrl}
                        onClick={() => setCommunityPickerMode(null)}
                       className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-orange-500 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-orange-400"
                      >
                        {communityPickerMode === 'discussions'
                          ? t('Open Chat')
                          : t('View Announcements')}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    ) : (
                      <Link
                        to={`/community/${community.id}`}
                        onClick={() => setCommunityPickerMode(null)}
                        className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-navy-200 bg-white px-3 py-1.5 text-xs font-semibold text-navy-700 hover:bg-warm-50"
                      >
                        {t('View')}
                      </Link>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {joinedCommunities.length > 0 && (
            <div className="flex justify-end border-t border-navy-100 pt-3">
              <Link
                to="/communities"
                onClick={() => setCommunityPickerMode(null)}
                className="text-xs font-semibold text-saffron-700 hover:text-saffron-800"
              >
                {t('Explore Communities')}
              </Link>
            </div>
          )}
        </div>
      </Modal>

      {/* My Communities Modal */}
      <Modal
        isOpen={communitiesModalOpen}
        onClose={() => setCommunitiesModalOpen(false)}
        title={t('My Communities')}
      >
        <div className="space-y-4">
          {joinedCommunities.length === 0 ? (
            <div className="rounded-xl border border-navy-100 bg-warm-50/60 p-6 text-center">
              <p className="text-sm font-semibold text-navy-900">{t('No Community Joined Yet')}</p>
              <p className="mt-1 text-xs text-navy-500">
                {t('Explore all available communities and join the ones you are interested in.')}
              </p>
              <Link
                to="/communities"
                onClick={() => setCommunitiesModalOpen(false)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy-800"
              >
                {t('Explore Communities')} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-navy-100 rounded-xl border border-navy-100">
              {joinedCommunities.map((c) => {
                const thumbUrl = getCommunityThumbnail(c);
                const showThumb = Boolean(thumbUrl && !failedCommunityThumbs[c.id]);
                const isPendingStatus = c.membership_status && c.membership_status !== 'active';

                return (
                  <div
                    key={c.id}
                    className="flex items-center gap-3 p-3.5"
                  >
                    {showThumb ? (
                      <img
                        src={thumbUrl}
                        alt={c.name}
                        onError={() =>
                          setFailedCommunityThumbs((prev) => ({ ...prev, [c.id]: true }))
                        }
                        className="h-9 w-9 shrink-0 rounded-lg border border-navy-100 object-cover bg-white"
                      />
                    ) : (
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-navy-900 text-base text-white">
                        {c.icon || <Users className="h-4 w-4" />}
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/community/${c.id}`}
                        onClick={() => setCommunitiesModalOpen(false)}
                        className="block truncate text-sm font-semibold text-navy-900 hover:text-saffron-700"
                      >
                        {c.name}
                      </Link>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-navy-500">
                        <span>{t('{count} members', { count: c.members.toLocaleString(intlLocale) })}</span>
                        <span
                          className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.2 font-semibold ${
                            isPendingStatus
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-growth-50 text-growth-700'
                          }`}
                        >
                          <CheckCircle className="h-2.5 w-2.5" />
                          {isPendingStatus ? t('Awaiting Approval') : t('Active Member')}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <Link
                        to={`/community/${c.id}`}
                        onClick={() => setCommunitiesModalOpen(false)}
                        className="rounded-md border border-navy-200 bg-white px-2.5 py-1 text-xs font-semibold text-navy-800 hover:border-saffron-400 hover:text-saffron-800"
                      >
                        {t('View')}
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleLeave(c.id)}
                        className="rounded-md px-2 py-1 text-xs font-medium text-navy-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      >
                        {t('Leave')}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {joinedCommunities.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-navy-100 pt-3 text-xs">
              <button
                type="button"
                onClick={() => {
                  setCommunitiesModalOpen(false);
                  openRecordsModal('payments');
                }}
                className="inline-flex items-center gap-1 font-semibold text-navy-700 hover:text-saffron-700 cursor-pointer"
              >
                <CreditCard className="h-3.5 w-3.5" />
                <span>{t('Payment History')}</span>
              </button>
              <Link
                to="/communities"
                onClick={() => setCommunitiesModalOpen(false)}
                className="font-semibold text-saffron-700 hover:text-saffron-800"
              >
                {t('Explore Communities')}
              </Link>
            </div>
          )}
        </div>
      </Modal>

      {/* Notifications Modal */}
      <Modal
        isOpen={notificationsModalOpen}
        onClose={() => setNotificationsModalOpen(false)}
        title={t('Notifications')}
      >
        <div className="space-y-3">
          {notifications.length > 0 && (
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 rounded-lg bg-warm-100 p-1">
                {[
                  { id: 'all', label: t('All') },
                  { id: 'unread', label: t('Unread') },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setNotificationFilter(tab.id)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                      notificationFilter === tab.id
                        ? 'bg-white text-navy-900 shadow-xs font-semibold'
                        : 'text-navy-500 hover:text-navy-800'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="text-xs font-semibold text-saffron-700 hover:text-saffron-800 cursor-pointer"
                >
                  {t('Mark all read')}
                </button>
              )}
            </div>
          )}

          {visibleNotifications.length === 0 ? (
            <div className="rounded-xl border border-navy-100 p-6 text-center">
              <Bell className="mx-auto mb-2 h-5 w-5 text-navy-300" />
              <p className="text-xs text-navy-500">{t('You have no notifications.')}</p>
            </div>
          ) : (
            <div className="divide-y divide-navy-100 rounded-xl border border-navy-100 overflow-hidden">
              {visibleNotifications.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => handleMarkRead(n.id)}
                  aria-label={`${n.read ? 'Read' : 'Unread'} notification: ${n.text}`}
                  className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-warm-50/70 cursor-pointer ${
                    n.read ? 'bg-white' : 'bg-saffron-50/35'
                  }`}
                >
                  <span
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                      n.read ? 'bg-navy-200' : 'bg-saffron-600'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-navy-800 leading-snug">{n.text}</p>
                    <p className="mt-1 text-[11px] text-navy-400">
                      {new Date(n.time).toLocaleString(intlLocale)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}

          {notifications.length > 6 && (
            <div className="text-center text-xs">
              <button
                type="button"
                onClick={() => setShowAllNotifications((prev) => !prev)}
                className="font-semibold text-saffron-700 hover:text-saffron-800 cursor-pointer"
              >
                {showAllNotifications
                  ? t('Show less')
                  : t('Show all ({count})', { count: notifications.length })}
              </button>
            </div>
          )}
        </div>
      </Modal>
      </div>
    </div>
  );
}
