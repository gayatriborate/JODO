import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  CalendarDays,
  CheckCircle2,
  FileText,
  LayoutDashboard,
  Plus,
  Search,
  ShieldCheck,
  Users,
  Bell,
  Menu,
  X,
  ChevronRight,
  MapPin,
  Activity,
  ArrowUpRight,
  Pencil,
  Filter,
  Sparkles,
  Eye,
  Settings as SettingsIcon,
  CreditCard,
  Megaphone,
  KeyRound,
  Globe,
} from 'lucide-react';

import { EmptyState, Modal } from '../components/common';
import { communities as communityCatalog } from '../data/communities';
import { events as eventCatalog } from '../data/events';
import AdminCommunityPayments from '../components/common/AdminCommunityPayments';
import CommunityAnnouncementManager from '../components/common/CommunityAnnouncements';
import AdminReportForm from '../components/common/AdminReportForm';
import AdminContactInfoPanel from '../components/admin/AdminContactInfoPanel';
import AdminContactMessagesPanel from '../components/admin/AdminContactMessagesPanel';
import AdminEventApprovalsPanel from '../components/admin/AdminEventApprovalsPanel';
import {
  issues as issueCatalog,
  issueStatuses as issueStatusCatalog,
} from '../data/issues';
import { useNavigate } from 'react-router-dom';
import {
  adminLogout,
  getAdmin,
  createAdminCommunity,
  createAdminContent,
  createAdminEvent,
  getAdminContent,
  getAdminContentItem,
  getAdminCommunities,
  getAdminCommunity,
  getAdminDashboard,
  getAdminAnalytics,
  getAdminEvent,
  getAdminEvents,
  getAdminIssue,
  getAdminIssues,
  getAdminReport,
  getAdminReports,
  getAdminUser,
  getAdminUsers,
  updateAdminCommunity,
  updateAdminCommunityStatus,
  updateAdminContent,
  updateAdminContentStatus,
  updateAdminEvent,
  updateAdminEventStatus,
  deleteAdminEvent,
  updateAdminIssueStatus,
  updateAdminReportStatus,
  updateAdminUser,
  deleteAdminUser,
  updateAdminUserStatus,
  updateAdminUserVerification,
  getAdminAccounts,
  getAdminAccount,
  createAdminAccount,
  updateAdminAccount,
  updateAdminAccountStatus,
  deleteAdminAccount,
  getSystemSettings,
  updateSystemSettings,
  uploadAdminLogo,
  resetAdminLogo,
  changeAdminPassword,
  getAdminWebsitePage,
  saveAdminWebsitePageDraft,
  uploadAdminWebsiteImage,
  publishAdminWebsitePage,
  getAdminNotifications,
  markAdminNotificationRead,
  markAllAdminNotificationsRead,
} from '../services/auth';
import OperationalReports from './OperationalReports';
import BrandLogo from '../components/common/BrandLogo';
import { useBranding } from '../context/BrandingContext';
import { useLanguage } from '../context/LanguageContext';
import { getStates, getDistricts, getCommunities, resolveMediaUrl } from '../services/userFeatures';
import { formatAdminScope, translateScopeLabel } from '../utils/adminScope';
import {
  ADMIN_SECTION_DEFINITIONS,
  filterVisibleAdminSections,
  groupAdminSections,
} from '../utils/adminNavigation';
import SuperAdminDashboard from './dashboards/SuperAdminDashboard';
import NationalAdminDashboard from './dashboards/NationalAdminDashboard';
import StateAdminDashboard from './dashboards/StateAdminDashboard';
import DistrictAdminDashboard from './dashboards/DistrictAdminDashboard';
import CommunityCoordinatorDashboard from './dashboards/CommunityCoordinatorDashboard';
import ContentModeratorDashboard from './dashboards/ContentModeratorDashboard';


const SECTION_ICONS = {
  overview: LayoutDashboard,
  admins: ShieldCheck,
  users: Users,
  communities: Users,
  issues: ShieldCheck,
  events: CalendarDays,
  announcements: Megaphone,
  content: FileText,
  website: Globe,
  reports: FileText,
  'operational-reports': BarChart3,
  'moderation-reports': BarChart3,
  analytics: BarChart3,
  'account-settings': KeyRound,
  settings: SettingsIcon,
  payments: CreditCard,
};

const sections = ADMIN_SECTION_DEFINITIONS.map((section) => ({
  ...section,
  icon: SECTION_ICONS[section.id],
}));

const statusOptions = [
  'Active',
  'Pending',
  'Under Review',
  'In Progress',
  'Resolved',
  'Closed',
  'Published',
  'Unpublished',
];

function getRecordTitle(record, section) {
  if (section === 'users') return record.name;
  return record.title || record.name || 'Untitled';
}

function mapAdminUser(user) {
  const profile = user.profile || {};

  return {
    ...user,
    status: user.account_status === 'inactive' ? 'Inactive' : 'Active',
    verified: Boolean(user.admin_verified_at),
    category: user.role?.name || 'No role',
    location: [profile.city, profile.district, profile.state].filter(Boolean).join(', '),
    city: profile.city || '',
    profession: profile.profession || '',
    age_range: profile.age_range || '',
    preferred_language: profile.preferred_language || '',
  };
}

function mapAdminCommunity(community) {
  return {
    ...community,
    status: community.status === 'inactive' ? 'Inactive' : 'Active',
  };
}

function mapAdminIssue(issue, statuses) {
  const status = statuses.find(
    (knownStatus) => knownStatus.toLowerCase() === issue.status?.toLowerCase()
  ) || issue.status;

  return {
    ...issue,
    status,
    location: [issue.district?.name, issue.state?.name].filter(Boolean).join(', '),
  };
}

function mapAdminEvent(event) {
  return {
    ...event,
    status: event.status === 'published'
      ? 'Published'
      : event.status === 'draft' ? 'Unpublished' : event.status,
  };
}

function mapAdminPublishedRecord(record) {
  return {
    ...record,
    status: record.status === 'published'
      ? 'Published'
      : record.status === 'draft' ? 'Unpublished' : record.status,
  };
}

function formatContentStatus(status) {
  const statusLabels = {
    draft: 'Unpublished',
    submitted: 'Submitted',
    under_review: 'Under Review',
    approved: 'Approved',
    rejected: 'Rejected',
    published: 'Published',
  };
  return statusLabels[status] || status;
}

function mapAdminContent(article) {
  return {
    ...mapAdminPublishedRecord(article),
    status: formatContentStatus(article.status),
    category: article.category || 'General',
  };
}

function mapAdminReport(report) {
  return {
    ...mapAdminPublishedRecord(report),
    category: report.scope || 'Unspecified',
  };
}

function toDateTimeLocal(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}

function formatAdminDate(value, includeTime = false, locale = 'en-IN') {
  if (!value) return 'Date unavailable';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';

  return new Intl.DateTimeFormat(locale, includeTime
    ? { dateStyle: 'medium', timeStyle: 'short' }
    : { dateStyle: 'medium' }
  ).format(date);
}

function getApiErrorMessage(error, t) {
  const message = error.response?.data?.message ||
    Object.values(error.response?.data?.errors || {})[0]?.[0] ||
    'The request could not be completed.';
  return typeof t === 'function' ? t(message) : message;
}

function getStatusStyle(status) {
  const styles = {
    Active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Published: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Resolved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Verified: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Open: 'bg-amber-50 text-amber-700 border-amber-200',
    Submitted: 'bg-amber-50 text-amber-700 border-amber-200',
    Pending: 'bg-amber-50 text-amber-700 border-amber-200',
    'Under Review': 'bg-blue-50 text-blue-700 border-blue-200',
    'Forwarded to Relevant Authority': 'bg-indigo-50 text-indigo-700 border-indigo-200',
    'Response Received': 'bg-emerald-50 text-emerald-700 border-emerald-200',
    'In Progress': 'bg-indigo-50 text-indigo-700 border-indigo-200',
    Closed: 'bg-gray-100 text-gray-600 border-gray-200',
    Unpublished: 'bg-rose-50 text-rose-700 border-rose-200',
  };

  return styles[status] || 'bg-gray-100 text-gray-600 border-gray-200';
}

export default function Admin() {
  const navigate = useNavigate();
  const { t, intlLocale } = useLanguage();

  const handleAdminLogout = async () => {
  try {
    await adminLogout();
  } catch (error) {
    console.error('Admin logout error:', error);
  } finally {
    localStorage.removeItem('jodo_admin_token');
    navigate('/admin/login', { replace: true });
  }
};
  const [adminIdentity, setAdminIdentity] = useState(null);
  const [adminProfileLoading, setAdminProfileLoading] = useState(true);
  const [adminProfileError, setAdminProfileError] = useState('');
  const [accessDenied, setAccessDenied] = useState('');
  const [activeSection, setActiveSection] = useState('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [adminNotifications, setAdminNotifications] = useState([]);
  const [adminUnreadCount, setAdminUnreadCount] = useState(0);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsError, setNotificationsError] = useState('');
  const [notificationActionId, setNotificationActionId] = useState(null);
  const notificationPopoverRef = useRef(null);
  const [dashboard, setDashboard] = useState(null);
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState('');
  const [adminAccounts, setAdminAccounts] = useState([]);
  const [adminAccountsLoading, setAdminAccountsLoading] = useState(false);
  const [adminAccountsError, setAdminAccountsError] = useState('');

  const [users, setUsers] = useState([]);
  const [usersMeta, setUsersMeta] = useState({
    current_page: 1,
    last_page: 1,
    per_page: 6,
    total: 0,
  });
  const [usersSummary, setUsersSummary] = useState(null);
  const [userRoles, setUserRoles] = useState([]);
  const [resolvedUsersRequestKey, setResolvedUsersRequestKey] = useState('');
  const [usersError, setUsersError] = useState('');
  const [userNotice, setUserNotice] = useState(null);
  const [userActionId, setUserActionId] = useState(null);
  const [userFormSaving, setUserFormSaving] = useState(false);
  const [userRefresh, setUserRefresh] = useState(0);
  const [userDetailsOpen, setUserDetailsOpen] = useState(false);
  const [userDetails, setUserDetails] = useState(null);
  const [userDetailsLoading, setUserDetailsLoading] = useState(false);
  const [userDetailsError, setUserDetailsError] = useState('');
  const [adminCommunities, setAdminCommunities] = useState([]);
  const [communitiesMeta, setCommunitiesMeta] = useState({
    current_page: 1,
    last_page: 1,
    per_page: 6,
    total: 0,
  });
  const [communitiesSummary, setCommunitiesSummary] = useState(null);
  const [communityCategories, setCommunityCategories] = useState([]);
  const [resolvedCommunitiesRequestKey, setResolvedCommunitiesRequestKey] = useState('');
  const [communitiesError, setCommunitiesError] = useState('');
  const [communityNotice, setCommunityNotice] = useState(null);
  const [communityActionId, setCommunityActionId] = useState(null);
  const [communityFormSaving, setCommunityFormSaving] = useState(false);
  const [communityRefresh, setCommunityRefresh] = useState(0);
  const [communityDetailsOpen, setCommunityDetailsOpen] = useState(false);
  const [communityDetails, setCommunityDetails] = useState(null);
  const [communityDetailsLoading, setCommunityDetailsLoading] = useState(false);
  const [communityDetailsError, setCommunityDetailsError] = useState('');
  const [adminIssues, setAdminIssues] = useState([]);
  const [issuesMeta, setIssuesMeta] = useState({
    current_page: 1,
    last_page: 1,
    per_page: 6,
    total: 0,
  });
  const [issuesSummary, setIssuesSummary] = useState(null);
  const [issueCategories, setIssueCategories] = useState([]);
  const [issueWorkflowStatuses, setIssueWorkflowStatuses] = useState(
    issueStatusCatalog.filter((status) => status !== 'All')
  );
  const [resolvedIssuesRequestKey, setResolvedIssuesRequestKey] = useState('');
  const [issuesError, setIssuesError] = useState('');
  const [issueNotice, setIssueNotice] = useState(null);
  const [issueActionId, setIssueActionId] = useState(null);
  const [issueRefresh, setIssueRefresh] = useState(0);
  const [issueDetailsOpen, setIssueDetailsOpen] = useState(false);
  const [issueDetails, setIssueDetails] = useState(null);
  const [issueDetailsId, setIssueDetailsId] = useState(null);
  const [issueDetailsLoading, setIssueDetailsLoading] = useState(false);
  const [issueDetailsError, setIssueDetailsError] = useState('');
  const [adminEvents, setAdminEvents] = useState([]);
  const [eventsMeta, setEventsMeta] = useState({
    current_page: 1,
    last_page: 1,
    per_page: 6,
    total: 0,
  });
  const [eventsSummary, setEventsSummary] = useState(null);
  const [eventCommunities, setEventCommunities] = useState([]);
  const [eventStates, setEventStates] = useState([]);
  const [eventDistricts, setEventDistricts] = useState([]);
  const [eventWorkflowStatuses, setEventWorkflowStatuses] = useState([
    'Published',
    'Unpublished',
  ]);
  const [resolvedEventsRequestKey, setResolvedEventsRequestKey] = useState('');
  const [eventsError, setEventsError] = useState('');
  const [eventNotice, setEventNotice] = useState(null);
  const [eventActionId, setEventActionId] = useState(null);
  const [eventFormSaving, setEventFormSaving] = useState(false);
  const [eventImageFile, setEventImageFile] = useState(null);
  const [eventImagePreview, setEventImagePreview] = useState('');
  const [eventRefresh, setEventRefresh] = useState(0);
  const [eventCommunityFilter, setEventCommunityFilter] = useState('All');
  const [eventDateFrom, setEventDateFrom] = useState('');
  const [eventDateTo, setEventDateTo] = useState('');
  const [eventDetailsOpen, setEventDetailsOpen] = useState(false);
  const [eventDetails, setEventDetails] = useState(null);
  const [eventDetailsId, setEventDetailsId] = useState(null);
  const [eventDetailsLoading, setEventDetailsLoading] = useState(false);
  const [eventDetailsError, setEventDetailsError] = useState('');
  const [eventRegistrationsOpen, setEventRegistrationsOpen] = useState(false);
  const [eventRegistrations, setEventRegistrations] = useState([]);
  const [eventRegistrationsLoading, setEventRegistrationsLoading] = useState(false);
  const [eventRegistrationsError, setEventRegistrationsError] = useState('');
  const [adminContent, setAdminContent] = useState([]);
  const [contentMeta, setContentMeta] = useState({
    current_page: 1,
    last_page: 1,
    per_page: 6,
    total: 0,
  });
  const [contentSummary, setContentSummary] = useState(null);
  const [contentWorkflowStatuses, setContentWorkflowStatuses] = useState([
    'Submitted',
    'Under Review',
    'Approved',
    'Rejected',
    'Published',
    'Unpublished',
  ]);
  const [resolvedContentRequestKey, setResolvedContentRequestKey] = useState('');
  const [contentError, setContentError] = useState('');
  const [contentNotice, setContentNotice] = useState(null);
  const [contentActionId, setContentActionId] = useState(null);
  const [contentFormSaving, setContentFormSaving] = useState(false);
  const [contentRefresh, setContentRefresh] = useState(0);
  const [contentDetailsOpen, setContentDetailsOpen] = useState(false);
  const [contentDetails, setContentDetails] = useState(null);
  const [contentDetailsId, setContentDetailsId] = useState(null);
  const [contentDetailsLoading, setContentDetailsLoading] = useState(false);
  const [contentDetailsError, setContentDetailsError] = useState('');
  const [adminReports, setAdminReports] = useState([]);
  const [reportsMeta, setReportsMeta] = useState({
    current_page: 1,
    last_page: 1,
    per_page: 6,
    total: 0,
  });
  const [reportsSummary, setReportsSummary] = useState(null);
  const [reportScopes, setReportScopes] = useState([]);
  const [reportWorkflowStatuses, setReportWorkflowStatuses] = useState([
    'Published',
    'Unpublished',
  ]);
  const [reportScopeFilter, setReportScopeFilter] = useState('All');
  const [resolvedReportsRequestKey, setResolvedReportsRequestKey] = useState('');
  const [reportsError, setReportsError] = useState('');
  const [reportNotice, setReportNotice] = useState(null);
  const [reportActionId, setReportActionId] = useState(null);
  const [reportRefresh, setReportRefresh] = useState(0);
  const [reportDetailsOpen, setReportDetailsOpen] = useState(false);
  const [reportDetails, setReportDetails] = useState(null);
  const [reportDetailsId, setReportDetailsId] = useState(null);
  const [reportDetailsLoading, setReportDetailsLoading] = useState(false);
  const [reportDetailsError, setReportDetailsError] = useState('');
  const [reportCreateOpen, setReportCreateOpen] = useState(false);
  const [communities] = useState(() =>
    communityCatalog.map((item) => ({ ...item, status: 'Active' }))
  );
  const [issues] = useState(() =>
    issueCatalog.map((item) => ({ ...item }))
  );
  const [events] = useState(() =>
    eventCatalog.map((item) => ({ ...item, status: 'Published' }))
  );

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [verificationFilter, setVerificationFilter] = useState('All');
  const [page, setPage] = useState(1);
  const [issueDateFrom, setIssueDateFrom] = useState('');
  const [issueDateTo, setIssueDateTo] = useState('');

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [form, setForm] = useState({
    title: '',
    email: '',
    mobile: '',
    category: '',
    location: '',
    description: '',
    city: '',
    profession: '',
    age_range: '',
    preferred_language: '',
    community_id: '',
    state_id: '',
    district_id: '',
    venue: '',
    starts_at: '',
    ends_at: '',
    excerpt: '',
    body: '',
    person_name: '',
    source_links: '',
    icon: '',
    image: null,
    image_url: '',
    featured: false,
  });

  const [communityImagePreview, setCommunityImagePreview] = useState('');
  const [communityImageError, setCommunityImageError] = useState('');

  useEffect(() => {
    if (form.image instanceof File) {
      const objectUrl = URL.createObjectURL(form.image);
      setCommunityImagePreview(objectUrl);
      return () => URL.revokeObjectURL(objectUrl);
    }

    const rawUrl = typeof form.image_url === 'string' ? form.image_url.trim() : '';
    if (!rawUrl) {
      setCommunityImagePreview('');
      return undefined;
    }

    const normalized = /^(?:https?:\/\/|\/|data:|blob:)/i.test(rawUrl)
      ? rawUrl
      : `/storage/${rawUrl.replace(/^\/+/, '')}`;
    setCommunityImagePreview(resolveMediaUrl(normalized));
    return undefined;
  }, [form.image, form.image_url]);

  const visibleSections = useMemo(
    () => filterVisibleAdminSections(sections, adminIdentity),
    [adminIdentity]
  );
  const groupedSections = useMemo(
    () => groupAdminSections(visibleSections),
    [visibleSections]
  );
  const hasAdminPermission = (permission) =>
    Boolean(adminIdentity?.permissions?.includes(permission));

  const pageSize = 6;
  const usersRequestKey = JSON.stringify([
    activeSection,
    categoryFilter,
    page,
    query,
    statusFilter,
    userRefresh,
    verificationFilter,
  ]);
  const usersLoading =
    activeSection === 'users' && resolvedUsersRequestKey !== usersRequestKey;
  const communitiesRequestKey = JSON.stringify([
    activeSection,
    categoryFilter,
    page,
    query,
    statusFilter,
    communityRefresh,
  ]);
  const communitiesLoading =
    activeSection === 'communities' &&
    resolvedCommunitiesRequestKey !== communitiesRequestKey;
  const issuesRequestKey = JSON.stringify([
    activeSection,
    categoryFilter,
    issueDateFrom,
    issueDateTo,
    issueRefresh,
    page,
    query,
    statusFilter,
  ]);
  const issuesLoading =
    activeSection === 'issues' && resolvedIssuesRequestKey !== issuesRequestKey;
  const eventsRequestKey = JSON.stringify([
    activeSection,
    eventCommunityFilter,
    eventDateFrom,
    eventDateTo,
    eventRefresh,
    page,
    query,
    statusFilter,
  ]);
  const eventsLoading =
    activeSection === 'events' && resolvedEventsRequestKey !== eventsRequestKey;
  const contentRequestKey = JSON.stringify([
    activeSection,
    contentRefresh,
    page,
    query,
    statusFilter,
  ]);
  const contentLoading =
    activeSection === 'content' && resolvedContentRequestKey !== contentRequestKey;
  const reportsRequestKey = JSON.stringify([
    activeSection,
    page,
    query,
    reportRefresh,
    reportScopeFilter,
    statusFilter,
  ]);
  const reportsLoading =
    activeSection === 'reports' && resolvedReportsRequestKey !== reportsRequestKey;

  useEffect(() => {
    let cancelled = false;

    getAdmin()
      .then((response) => {
        if (!cancelled) setAdminIdentity(response.data?.admin || null);
      })
      .catch((error) => {
        if (cancelled) return;
        if (error.response?.status === 401 || error.response?.status === 403) {
          localStorage.removeItem('jodo_admin_token');
          navigate('/admin/login', { replace: true });
          return;
        }
        setAdminProfileError(getApiErrorMessage(error));
      })
      .finally(() => {
        if (!cancelled) setAdminProfileLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [navigate]);

  const fetchAdminNotifications = useCallback(async () => {
    const token = localStorage.getItem('jodo_admin_token');
    if (!token) return;

    setNotificationsLoading(true);
    setNotificationsError('');
    try {
      const response = await getAdminNotifications({ per_page: 20 });
      setAdminNotifications(Array.isArray(response.data?.data) ? response.data.data : []);
      setAdminUnreadCount(Number(response.data?.unread_count || 0));
    } catch (error) {
      setNotificationsError(getApiErrorMessage(error));
    } finally {
      setNotificationsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!adminIdentity?.id) return;
    fetchAdminNotifications();
  }, [adminIdentity?.id, fetchAdminNotifications]);

  useEffect(() => {
    if (!notificationsOpen) return undefined;

    const handleClickOutside = (event) => {
      if (
        notificationPopoverRef.current &&
        !notificationPopoverRef.current.contains(event.target)
      ) {
        setNotificationsOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setNotificationsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [notificationsOpen]);

  const handleToggleNotifications = () => {
    const nextOpen = !notificationsOpen;
    setNotificationsOpen(nextOpen);
    if (nextOpen) {
      fetchAdminNotifications();
    }
  };

  const handleMarkAdminNotificationRead = async (notificationId) => {
    setNotificationActionId(notificationId);
    setNotificationsError('');
    try {
      const response = await markAdminNotificationRead(notificationId);
      const updated = response.data?.notification;
      setAdminNotifications((prev) =>
        prev.map((item) =>
          item.id === notificationId
            ? updated || { ...item, read_at: new Date().toISOString() }
            : item
        )
      );
      setAdminUnreadCount(Number(response.data?.unread_count ?? 0));
    } catch (error) {
      setNotificationsError(getApiErrorMessage(error));
    } finally {
      setNotificationActionId(null);
    }
  };

  const handleMarkAllAdminNotificationsRead = async () => {
    setNotificationActionId('all');
    setNotificationsError('');
    try {
      await markAllAdminNotificationsRead();
      const readAt = new Date().toISOString();
      setAdminNotifications((prev) =>
        prev.map((item) => (item.read_at ? item : { ...item, read_at: readAt }))
      );
      setAdminUnreadCount(0);
    } catch (error) {
      setNotificationsError(getApiErrorMessage(error));
    } finally {
      setNotificationActionId(null);
    }
  };

  useEffect(() => {
    if (adminProfileLoading) return;
    if (!visibleSections.some((section) => section.id === activeSection)) {
      if (visibleSections.length > 0) {
        setActiveSection(visibleSections[0].id);
      }
    }
  }, [activeSection, adminProfileLoading, visibleSections]);

  useEffect(() => {
    if (adminProfileLoading) return undefined;
    if (!hasAdminPermission('dashboard.view')) {
      setDashboardLoading(false);
      return undefined;
    }

    let cancelled = false;

    getAdminDashboard()
      .then((response) => {
        if (!cancelled) setDashboard(response.data?.data || null);
      })
      .catch((error) => {
        if (cancelled) return;
        if (error.response?.status === 401) {
          navigate('/admin/login', { replace: true });
          return;
        }
        setDashboardError(
          error.response?.data?.message || 'Unable to load dashboard data.'
        );
      })
      .finally(() => {
        if (!cancelled) setDashboardLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [adminIdentity, adminProfileLoading, navigate]);

  useEffect(() => {
    if (activeSection !== 'users') return undefined;

    let cancelled = false;

    getAdminUsers({
      search: query.trim() || undefined,
      role: categoryFilter === 'All' ? undefined : categoryFilter,
      status: statusFilter === 'All' ? undefined : statusFilter.toLowerCase(),
      verified: verificationFilter === 'All'
        ? undefined
        : verificationFilter === 'Verified' ? '1' : '0',
      page,
      per_page: 6,
    })
      .then((response) => {
        if (cancelled) return;
        const payload = response.data || {};
        setUsers((payload.data || []).map(mapAdminUser));
        setUsersMeta(payload.meta || {
          current_page: 1,
          last_page: 1,
          per_page: 6,
          total: 0,
        });
        setUsersSummary(payload.summary || null);
        setUserRoles(payload.roles || []);
      })
      .catch((error) => {
        if (cancelled) return;
        if (error.response?.status === 401) {
          navigate('/admin/login', { replace: true });
          return;
        }
        setUsersError(getApiErrorMessage(error));
      })
      .finally(() => {
        if (!cancelled) setResolvedUsersRequestKey(usersRequestKey);
      });

    return () => {
      cancelled = true;
    };
  }, [
    activeSection,
    categoryFilter,
    navigate,
    page,
    query,
    statusFilter,
    userRefresh,
    usersRequestKey,
    verificationFilter,
  ]);

  useEffect(() => {
    if (activeSection !== 'communities') return undefined;

    let cancelled = false;
    setCommunitiesError('');

    getAdminCommunities({
      search: query.trim() || undefined,
      category: categoryFilter === 'All' ? undefined : categoryFilter,
      status: statusFilter === 'All' ? undefined : statusFilter.toLowerCase(),
      page,
      per_page: 6,
    })
      .then((response) => {
        if (cancelled) return;
        const payload = response.data || {};
        setAdminCommunities((payload.data || []).map(mapAdminCommunity));
        const meta = payload.meta || {
          current_page: 1,
          last_page: 1,
          per_page: 6,
          total: 0,
        };
        setCommunitiesMeta(meta);
        if (page > meta.last_page) setPage(meta.last_page);
        setCommunitiesSummary(payload.summary || null);
        setCommunityCategories(payload.categories || []);
      })
      .catch((error) => {
        if (cancelled) return;
        if (error.response?.status === 401) {
          navigate('/admin/login', { replace: true });
          return;
        }
        setCommunitiesError(getApiErrorMessage(error));
      })
      .finally(() => {
        if (!cancelled) {
          setResolvedCommunitiesRequestKey(communitiesRequestKey);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    activeSection,
    categoryFilter,
    communitiesRequestKey,
    navigate,
    page,
    query,
    statusFilter,
  ]);

  useEffect(() => {
    if (activeSection !== 'issues') return undefined;

    let cancelled = false;
    getAdminIssues({
      search: query.trim() || undefined,
      category: categoryFilter === 'All' ? undefined : categoryFilter,
      status: statusFilter === 'All' ? undefined : statusFilter,
      date_from: issueDateFrom || undefined,
      date_to: issueDateTo || undefined,
      page,
      per_page: 6,
    })
      .then((response) => {
        if (cancelled) return;
        const payload = response.data || {};
        const statuses = payload.statuses || issueStatusCatalog.filter((status) => status !== 'All');
        setIssuesError('');
        setIssueWorkflowStatuses(statuses);
        setAdminIssues((payload.data || []).map((issue) => mapAdminIssue(issue, statuses)));
        const meta = payload.meta || {
          current_page: 1,
          last_page: 1,
          per_page: 6,
          total: 0,
        };
        setIssuesMeta(meta);
        if (page > meta.last_page) setPage(meta.last_page);
        setIssuesSummary(payload.summary || null);
        setIssueCategories(payload.categories || []);
      })
      .catch((error) => {
        if (cancelled) return;
        if (error.response?.status === 401) {
          navigate('/admin/login', { replace: true });
          return;
        }
        setIssuesError(getApiErrorMessage(error));
      })
      .finally(() => {
        if (!cancelled) setResolvedIssuesRequestKey(issuesRequestKey);
      });

    return () => {
      cancelled = true;
    };
  }, [
    activeSection,
    categoryFilter,
    issueDateFrom,
    issueDateTo,
    issuesRequestKey,
    navigate,
    page,
    query,
    statusFilter,
  ]);

  useEffect(() => {
    getStates()
      .then((response) => setEventStates(response.data?.data || response.data || []))
      .catch(() => setEventStates([]));
  }, []);

  useEffect(() => {
    if (!form.state_id) {
      setEventDistricts([]);
      return undefined;
    }

    let cancelled = false;
    getDistricts(form.state_id)
      .then((response) => {
        if (!cancelled) {
          setEventDistricts(response.data?.districts || response.data?.data || []);
        }
      })
      .catch(() => {
        if (!cancelled) setEventDistricts([]);
      });

    return () => { cancelled = true; };
  }, [form.state_id]);

  useEffect(() => {
    if (activeSection !== 'events') return undefined;

    let cancelled = false;
    setEventsError('');

    getAdminEvents({
      search: query.trim() || undefined,
      community_id: eventCommunityFilter === 'All' ? undefined : eventCommunityFilter,
      status: statusFilter === 'All'
        ? undefined
        : statusFilter === 'Published' ? 'published' : 'draft',
      date_from: eventDateFrom || undefined,
      date_to: eventDateTo || undefined,
      page,
      per_page: 6,
    })
      .then((response) => {
        if (cancelled) return;
        const payload = response.data || {};
        const meta = payload.meta || {
          current_page: 1,
          last_page: 1,
          per_page: 6,
          total: 0,
        };
        setAdminEvents((payload.data || []).map(mapAdminEvent));
        setEventsMeta(meta);
        if (page > meta.last_page) setPage(meta.last_page);
        setEventsSummary(payload.summary || null);
        setEventCommunities(payload.communities || []);
        // Keep both event states available even if the API returns only
        // the currently-used status (for example, only `draft`).
        // updateEventStatus maps these labels to the API values `published` / `draft`.
        setEventWorkflowStatuses(['Published', 'Unpublished']);
      })
      .catch((error) => {
        if (cancelled) return;
        if (error.response?.status === 401) {
          navigate('/admin/login', { replace: true });
          return;
        }
        setEventsError(getApiErrorMessage(error));
      })
      .finally(() => {
        if (!cancelled) setResolvedEventsRequestKey(eventsRequestKey);
      });

    return () => {
      cancelled = true;
    };
  }, [
    activeSection,
    eventCommunityFilter,
    eventDateFrom,
    eventDateTo,
    eventsRequestKey,
    navigate,
    page,
    query,
    statusFilter,
  ]);

  useEffect(() => {
    if (activeSection !== 'content') return undefined;

    let cancelled = false;
    setContentError('');

    getAdminContent({
      search: query.trim() || undefined,
      status: statusFilter === 'All'
        ? undefined
        : statusFilter === 'Published' ? 'published' : 'draft',
      page,
      per_page: 6,
    })
      .then((response) => {
        if (cancelled) return;
        const payload = response.data || {};
        const meta = payload.meta || {
          current_page: 1,
          last_page: 1,
          per_page: 6,
          total: 0,
        };
        setAdminContent((payload.data || []).map(mapAdminContent));
        setContentMeta(meta);
        if (page > meta.last_page) setPage(meta.last_page);
        setContentSummary(payload.summary || null);
        setContentWorkflowStatuses((payload.statuses || ['published', 'draft']).map(formatContentStatus));
      })
      .catch((error) => {
        if (cancelled) return;
        if (error.response?.status === 401) {
          navigate('/admin/login', { replace: true });
          return;
        }
        setContentError(getApiErrorMessage(error));
      })
      .finally(() => {
        if (!cancelled) setResolvedContentRequestKey(contentRequestKey);
      });

    return () => {
      cancelled = true;
    };
  }, [
    activeSection,
    contentRefresh,
    contentRequestKey,
    navigate,
    page,
    query,
    statusFilter,
  ]);

  useEffect(() => {
    if (activeSection !== 'reports') return undefined;

    let cancelled = false;
    setReportsError('');

    getAdminReports({
      search: query.trim() || undefined,
      scope: reportScopeFilter === 'All' ? undefined : reportScopeFilter,
      status: statusFilter === 'All'
        ? undefined
        : statusFilter === 'Published' ? 'published' : 'draft',
      page,
      per_page: 6,
    })
      .then((response) => {
        if (cancelled) return;
        const payload = response.data || {};
        const meta = payload.meta || {
          current_page: 1,
          last_page: 1,
          per_page: 6,
          total: 0,
        };
        setAdminReports((payload.data || []).map(mapAdminReport));
        setReportsMeta(meta);
        if (page > meta.last_page) setPage(meta.last_page);
        setReportsSummary(payload.summary || null);
        setReportScopes(payload.scopes || []);
        setReportWorkflowStatuses(payload.statuses || ['Published', 'Unpublished']);
      })
      .catch((error) => {
        if (cancelled) return;
        if (error.response?.status === 401) {
          navigate('/admin/login', { replace: true });
          return;
        }
        setReportsError(getApiErrorMessage(error));
      })
      .finally(() => {
        if (!cancelled) setResolvedReportsRequestKey(reportsRequestKey);
      });

    return () => {
      cancelled = true;
    };
  }, [
    activeSection,
    navigate,
    page,
    query,
    reportRefresh,
    reportScopeFilter,
    reportsRequestKey,
    statusFilter,
  ]);

  const records =
    activeSection === 'users' ? users :
    activeSection === 'communities' ? adminCommunities :
    activeSection === 'issues' ? adminIssues :
    activeSection === 'events' ? adminEvents :
    activeSection === 'content' ? adminContent :
    activeSection === 'reports' ? adminReports :
    [];

  const filteredRecords = useMemo(() => {
    if (
      activeSection === 'users' ||
      activeSection === 'communities' ||
      activeSection === 'issues' ||
      activeSection === 'events' ||
      activeSection === 'content' ||
      activeSection === 'reports'
    ) return records;

    return records.filter((record) => {
      const text = `
        ${getRecordTitle(record, activeSection)}
        ${record.category || ''}
        ${record.state || ''}
        ${record.location || ''}
        ${record.status || ''}
        ${record.email || ''}
      `.toLowerCase();

      const category = record.category || record.type || '';

      return (
        text.includes(query.trim().toLowerCase()) &&
        (statusFilter === 'All' || record.status === statusFilter) &&
        (categoryFilter === 'All' || category === categoryFilter)
      );
    });
  }, [records, query, statusFilter, categoryFilter, activeSection]);

  const categories = useMemo(
    () =>
      [...new Set(
        records.map((record) => record.category || record.type).filter(Boolean)
      )].sort(),
    [records]
  );

  const pageCount = Math.max(
    1,
    activeSection === 'users'
      ? usersMeta.last_page
      : activeSection === 'communities'
        ? communitiesMeta.last_page
        : activeSection === 'issues'
          ? issuesMeta.last_page
          : activeSection === 'events'
            ? eventsMeta.last_page
            : activeSection === 'content'
              ? contentMeta.last_page
              : activeSection === 'reports'
                ? reportsMeta.last_page
      : Math.ceil(filteredRecords.length / pageSize)
  );

  const visibleRecords =
    activeSection === 'users' ||
    activeSection === 'communities' ||
    activeSection === 'issues' ||
    activeSection === 'events' ||
    activeSection === 'content' ||
    activeSection === 'reports'
    ? filteredRecords
    : filteredRecords.slice((page - 1) * pageSize, page * pageSize);

  const navigateTo = (section) => {
    const targetSection = sections.find((item) => item.id === section);
    if (!targetSection || !hasAdminPermission(targetSection.permission)) {
      setAccessDenied('Your admin role is not permitted to access this section.');
      return;
    }

    setAccessDenied('');
    setActiveSection(section);
    setPage(1);
    setQuery('');
    setStatusFilter('All');
    setCategoryFilter('All');
    setVerificationFilter('All');
    setIssueDateFrom('');
    setIssueDateTo('');
    setEventCommunityFilter('All');
    setEventDateFrom('');
    setEventDateTo('');
    setReportScopeFilter('All');
    setSidebarOpen(false);
    if (section === 'users') {
      setUserRefresh((current) => current + 1);
    }
  };

  const openNewEntry = () => {
    setEditingId(null);
    setCommunityImageError('');
    setEventImageFile(null);
    setEventImagePreview('');
    setForm({
      title: '',
      email: '',
      mobile: '',
      category: '',
      location: '',
      description: '',
      city: '',
      profession: '',
      age_range: '',
      preferred_language: '',
      community_id: '',
      state_id: '',
      district_id: '',
      venue: '',
      starts_at: '',
      ends_at: '',
      excerpt: '',
      body: '',
      person_name: '',
      source_links: '',
      icon: '',
      image: null,
      image_url: '',
      featured: false,
    });
    setEditorOpen(true);
  };

  const openEditEntry = (record) => {
    setEditingId(record.id);
    setCommunityImageError('');
    setEventImageFile(null);
    setEventImagePreview(record.image || '');

    setForm({
      title: getRecordTitle(record, activeSection),
      email: record.email || '',
      mobile: record.mobile || '',
      category: record.category || record.type || '',
      location:
        record.location ||
        [record.district, record.state].filter(Boolean).join(', '),
      description: record.description || record.summary || '',
      city: record.city || '',
      profession: record.profession || '',
      age_range: record.age_range || '',
      preferred_language: record.preferred_language || '',
      community_id: record.community_id ? String(record.community_id) : '',
      state_id: record.state_id ? String(record.state_id) : '',
      district_id: record.district_id ? String(record.district_id) : '',
      venue: record.venue || '',
      starts_at: toDateTimeLocal(record.starts_at),
      ends_at: toDateTimeLocal(record.ends_at),
      excerpt: record.excerpt || '',
      body: record.body || '',
      person_name: record.person_name || '',
      source_links: Array.isArray(record.source_links) ? record.source_links.join('\n') : '',
      icon: record.icon || '',
      image: null,
      image_url: record.image_url || record.image || '',
      featured: Boolean(record.featured),
    });

    setEditorOpen(true);
  };

  const saveEntry = async (event) => {
    event.preventDefault();

    const title = form.title.trim();
    if (activeSection === 'users') {
      if (!editingId || !title) return;

      setUserFormSaving(true);
      setUserNotice(null);
      try {
        const response = await updateAdminUser(editingId, {
          name: title,
          email: form.email.trim(),
          mobile: form.mobile.trim(),
          city: form.city.trim() || null,
          profession: form.profession.trim() || null,
          age_range: form.age_range.trim() || null,
          preferred_language: form.preferred_language.trim() || null,
        });
        const updatedUser = mapAdminUser(response.data?.data);
        setUsers((current) =>
          current.map((user) => user.id === updatedUser.id ? updatedUser : user)
        );
        setUserNotice({
          type: 'success',
          message: response.data?.message || 'User details updated successfully.',
        });
        setEditorOpen(false);
        setUserRefresh((current) => current + 1);
      } catch (error) {
        if (error.response?.status === 401) {
          navigate('/admin/login', { replace: true });
          return;
        }
        setUserNotice({ type: 'error', message: getApiErrorMessage(error) });
      } finally {
        setUserFormSaving(false);
      }
      return;
    }

    if (activeSection === 'communities') {
      if (!title) return;

      setCommunityFormSaving(true);
      setCommunityNotice(null);
      setCommunityImageError('');
      try {
        const communityData = {
          name: title,
          category: form.category.trim() || null,
          description: form.description.trim() || null,
          icon: form.icon.trim() || null,
          state_id: form.state_id ? Number(form.state_id) : null,
          district_id: form.district_id ? Number(form.district_id) : null,
          image: form.image,
          featured: Boolean(form.featured),
        };
        const response = editingId
          ? await updateAdminCommunity(editingId, communityData)
          : await createAdminCommunity(communityData);

        setCommunityNotice({
          type: 'success',
          message: response.data?.message || 'Community saved successfully.',
        });
        setEditorOpen(false);
        setPage(1);
        setCommunityRefresh((current) => current + 1);
      } catch (error) {
        if (error.response?.status === 401) {
          navigate('/admin/login', { replace: true });
          return;
        }
        const message = getApiErrorMessage(error);
        setCommunityImageError(message);
        setCommunityNotice({ type: 'error', message });
      } finally {
        setCommunityFormSaving(false);
      }
      return;
    }

    if (activeSection === 'events') {
      if (!title || !form.starts_at) return;

      setEventFormSaving(true);
      setEventNotice(null);
      try {
        const eventData = {
          title,
          description: form.description.trim() || null,
          category: form.category.trim() || null,
          state_id: form.state_id ? Number(form.state_id) : null,
          district_id: form.district_id ? Number(form.district_id) : null,
          venue: form.venue.trim() || null,
          starts_at: new Date(form.starts_at).toISOString(),
          ends_at: form.ends_at ? new Date(form.ends_at).toISOString() : null,
          community_id: form.community_id ? Number(form.community_id) : null,
        };
        const uploadData = new FormData();
        Object.entries(eventData).forEach(([key, value]) => {
          if (value !== null && value !== undefined) uploadData.append(key, value);
        });
        if (eventImageFile) uploadData.append('image', eventImageFile);
        const response = editingId
          ? await updateAdminEvent(editingId, uploadData)
          : await createAdminEvent(uploadData);

        setEventNotice({
          type: 'success',
          message: response.data?.message || 'Event saved successfully.',
        });
        setEditorOpen(false);
        setPage(1);
        setEventRefresh((current) => current + 1);
      } catch (error) {
        if (error.response?.status === 401) {
          navigate('/admin/login', { replace: true });
          return;
        }
        setEventNotice({ type: 'error', message: getApiErrorMessage(error) });
      } finally {
        setEventFormSaving(false);
      }
      return;
    }

    if (activeSection === 'content') {
      if (!title) return;

      setContentFormSaving(true);
      setContentNotice(null);
      try {
        const contentData = {
          title,
          category: form.category.trim() || 'General',
          person_name: form.person_name.trim() || null,
          excerpt: form.excerpt.trim() || null,
          body: form.body.trim() || null,
          source_links: form.source_links.split(/\r?\n/).map((link) => link.trim()).filter(Boolean),
        };
        const response = editingId
          ? await updateAdminContent(editingId, contentData)
          : await createAdminContent(contentData);

        setContentNotice({
          type: 'success',
          message: response.data?.message || 'Article saved successfully.',
        });
        setEditorOpen(false);
        setPage(1);
        setContentRefresh((current) => current + 1);
      } catch (error) {
        if (error.response?.status === 401) {
          navigate('/admin/login', { replace: true });
          return;
        }
        setContentNotice({ type: 'error', message: getApiErrorMessage(error) });
      } finally {
        setContentFormSaving(false);
      }
      return;
    }

    return;
  };

  const updateUserStatus = async (user, status) => {
    setUserActionId(user.id);
    setUserNotice(null);
    try {
      const response = await updateAdminUserStatus(user.id, status.toLowerCase());
      setUserNotice({
        type: 'success',
        message: response.data?.message || 'User status updated successfully.',
      });
      setUserRefresh((current) => current + 1);
    } catch (error) {
      if (error.response?.status === 401) {
        navigate('/admin/login', { replace: true });
        return;
      }
      setUserNotice({ type: 'error', message: getApiErrorMessage(error) });
    } finally {
      setUserActionId(null);
    }
  };

  const updateCommunityStatus = async (community, status) => {
    setCommunityActionId(community.id);
    setCommunityNotice(null);
    try {
      const response = await updateAdminCommunityStatus(
        community.id,
        status.toLowerCase()
      );
      setCommunityNotice({
        type: 'success',
        message: response.data?.message || 'Community status updated successfully.',
      });
      setCommunityRefresh((current) => current + 1);
    } catch (error) {
      if (error.response?.status === 401) {
        navigate('/admin/login', { replace: true });
        return;
      }
      setCommunityNotice({ type: 'error', message: getApiErrorMessage(error) });
    } finally {
      setCommunityActionId(null);
    }
  };

  const updateIssueStatus = async (issue, status) => {
    setIssueActionId(issue.id);
    setIssueNotice(null);
    try {
      const response = await updateAdminIssueStatus(issue.id, status);
      setIssueNotice({
        type: 'success',
        message: response.data?.message || 'Issue status updated successfully.',
      });
      setIssueRefresh((current) => current + 1);
    } catch (error) {
      if (error.response?.status === 401) {
        navigate('/admin/login', { replace: true });
        return;
      }
      setIssueNotice({ type: 'error', message: getApiErrorMessage(error) });
    } finally {
      setIssueActionId(null);
    }
  };

  const deleteEvent = async (event) => {
    const confirmed = window.confirm(t('Delete event "{title}"?', { title: event.title }));
    if (!confirmed) return;
    setEventActionId(event.id);
    setEventNotice(null);
    try {
      const response = await deleteAdminEvent(event.id);
      setEventNotice({ type: 'success', message: t(response.data?.message || 'Event deleted successfully.') });
      setEventRefresh((current) => current + 1);
    } catch (error) {
      if (error.response?.status === 401) {
        navigate('/admin/login', { replace: true });
        return;
      }
      setEventNotice({ type: 'error', message: getApiErrorMessage(error) });
    } finally {
      setEventActionId(null);
    }
  };

  const updateEventStatus = async (event, status) => {
    setEventActionId(event.id);
    setEventNotice(null);
    try {
      const response = await updateAdminEventStatus(
        event.id,
        status === 'Published' ? 'published' : 'draft'
      );
      setEventNotice({
        type: 'success',
        message: response.data?.message || 'Event status updated successfully.',
      });
      setEventRefresh((current) => current + 1);
    } catch (error) {
      if (error.response?.status === 401) {
        navigate('/admin/login', { replace: true });
        return;
      }
      setEventNotice({ type: 'error', message: getApiErrorMessage(error) });
    } finally {
      setEventActionId(null);
    }
  };

  const updateContentStatus = async (article, status) => {
    setContentActionId(article.id);
    setContentNotice(null);
    try {
      const response = await updateAdminContentStatus(
        article.id,
        status === 'Unpublished' ? 'draft' : status.toLowerCase().replace(/\s+/g, '_')
      );
      setContentNotice({
        type: 'success',
        message: response.data?.message || 'Article status updated successfully.',
      });
      setContentRefresh((current) => current + 1);
    } catch (error) {
      if (error.response?.status === 401) {
        navigate('/admin/login', { replace: true });
        return;
      }
      setContentNotice({ type: 'error', message: getApiErrorMessage(error) });
    } finally {
      setContentActionId(null);
    }
  };

  const updateReportStatus = async (report, status) => {
    setReportActionId(report.id);
    setReportNotice(null);
    try {
      const response = await updateAdminReportStatus(
        report.id,
        status === 'Published' ? 'published' : 'draft'
      );
      setReportNotice({
        type: 'success',
        message: response.data?.message || 'Report status updated successfully.',
      });
      setReportRefresh((current) => current + 1);
    } catch (error) {
      if (error.response?.status === 401) {
        navigate('/admin/login', { replace: true });
        return;
      }
      setReportNotice({ type: 'error', message: getApiErrorMessage(error) });
    } finally {
      setReportActionId(null);
    }
  };

  const updateStatus = (id, value) => {
    if (activeSection === 'users') {
      const user = users.find((item) => item.id === id);
      if (user) void updateUserStatus(user, value);
      return;
    }
    if (activeSection === 'communities') {
      const community = adminCommunities.find((item) => item.id === id);
      if (community) void updateCommunityStatus(community, value);
      return;
    }
    if (activeSection === 'issues') {
      const issue = adminIssues.find((item) => item.id === id);
      if (issue) void updateIssueStatus(issue, value);
      return;
    }
    if (activeSection === 'events') {
      const event = adminEvents.find((item) => item.id === id);
      if (event) void updateEventStatus(event, value);
      return;
    }
    if (activeSection === 'content') {
      const article = adminContent.find((item) => item.id === id);
      if (article) void updateContentStatus(article, value);
      return;
    }
    if (activeSection === 'reports') {
      const report = adminReports.find((item) => item.id === id);
      if (report) void updateReportStatus(report, value);
    }
  };

  const updateVerified = async (user) => {
    setUserActionId(user.id);
    setUserNotice(null);
    try {
      const response = await updateAdminUserVerification(user.id, !user.verified);
      setUserNotice({
        type: 'success',
        message: response.data?.message || 'User verification updated.',
      });
      setUserRefresh((current) => current + 1);
    } catch (error) {
      if (error.response?.status === 401) {
        navigate('/admin/login', { replace: true });
        return;
      }
      setUserNotice({ type: 'error', message: getApiErrorMessage(error) });
    } finally {
      setUserActionId(null);
    }
  };

  const handleDeleteUser = async (record) => {
    const confirmed = window.confirm(
      t('Are you sure you want to delete {name}? This user will be moved to the deleted records (soft delete).', { name: record.name })
    );

    if (!confirmed) return;

    setUserActionId(record.id);
    setUserNotice(null);

    try {
      const response = await deleteAdminUser(record.id);

      setUserNotice({
        type: 'success',
        message: t(response.data?.message || 'User deleted successfully.'),
      });

      // Refresh the current users list after successful deletion.
      setUserRefresh((current) => current + 1);

      // Close the details popup if the deleted user was open.
      if (String(userDetails?.id) === String(record.id)) {
        setUserDetailsOpen(false);
        setUserDetails(null);
      }
    } catch (error) {
      if (error.response?.status === 401) {
        navigate('/admin/login', { replace: true });
        return;
      }

      setUserNotice({
        type: 'error',
        message: getApiErrorMessage(error),
      });
    } finally {
      setUserActionId(null);
    }
  };

  const openUserDetails = async (id) => {
    setUserDetailsOpen(true);
    setUserDetails(null);
    setUserDetailsError('');
    setUserDetailsLoading(true);
    try {
      const response = await getAdminUser(id);
      setUserDetails(response.data?.data || null);
    } catch (error) {
      if (error.response?.status === 401) {
        navigate('/admin/login', { replace: true });
        return;
      }
      setUserDetailsError(getApiErrorMessage(error));
    } finally {
      setUserDetailsLoading(false);
    }
  };

  const openCommunityDetails = async (id) => {
    setCommunityDetailsOpen(true);
    setCommunityDetails(null);
    setCommunityDetailsError('');
    setCommunityDetailsLoading(true);
    try {
      const response = await getAdminCommunity(id);
      setCommunityDetails(response.data?.community || null);
    } catch (error) {
      if (error.response?.status === 401) {
        navigate('/admin/login', { replace: true });
        return;
      }
      setCommunityDetailsError(getApiErrorMessage(error));
    } finally {
      setCommunityDetailsLoading(false);
    }
  };

  const openIssueDetails = async (id) => {
    setIssueDetailsOpen(true);
    setIssueDetailsId(id);
    setIssueDetails(null);
    setIssueDetailsError('');
    setIssueDetailsLoading(true);
    try {
      const response = await getAdminIssue(id);
      setIssueDetails(response.data?.issue || null);
    } catch (error) {
      if (error.response?.status === 401) {
        navigate('/admin/login', { replace: true });
        return;
      }
      setIssueDetailsError(getApiErrorMessage(error));
    } finally {
      setIssueDetailsLoading(false);
    }
  };

  const openEventDetails = async (id) => {
    setEventDetailsOpen(true);
    setEventDetailsId(id);
    setEventDetails(null);
    setEventDetailsError('');
    setEventDetailsLoading(true);
    try {
      const response = await getAdminEvent(id);
      setEventDetails(response.data?.event || null);
    } catch (error) {
      if (error.response?.status === 401) {
        navigate('/admin/login', { replace: true });
        return;
      }
      setEventDetailsError(getApiErrorMessage(error));
    } finally {
      setEventDetailsLoading(false);
    }
  };

  const openEventRegistrations = async () => {
    setEventRegistrationsOpen(true);
    setEventRegistrations([]);
    setEventRegistrationsError('');
    setEventRegistrationsLoading(true);
    try {
      const firstPage = await getAdminEvents({ page: 1, per_page: 100 });
      const meta = firstPage.data?.meta || {};
      const eventRows = [...(firstPage.data?.data || [])];
      for (let page = 2; page <= (meta.last_page || 1); page += 1) {
        const pageResponse = await getAdminEvents({ page, per_page: 100 });
        eventRows.push(...(pageResponse.data?.data || []));
      }
      const detailResponses = await Promise.all(
        eventRows.map((event) => getAdminEvent(event.id))
      );
      const rows = detailResponses.flatMap((response) => {
        const event = response.data?.event;
        return (event?.registrations || []).map((participant) => ({
          ...participant,
          event_id: event.id,
          event_title: event.title,
        }));
      });
      setEventRegistrations(rows);
    } catch (error) {
      if (error.response?.status === 401) {
        navigate('/admin/login', { replace: true });
        return;
      }
      setEventRegistrationsError(getApiErrorMessage(error));
    } finally {
      setEventRegistrationsLoading(false);
    }
  };

  const openContentDetails = async (id) => {
    setContentDetailsOpen(true);
    setContentDetailsId(id);
    setContentDetails(null);
    setContentDetailsError('');
    setContentDetailsLoading(true);
    try {
      const response = await getAdminContentItem(id);
      setContentDetails(response.data?.content || null);
    } catch (error) {
      if (error.response?.status === 401) {
        navigate('/admin/login', { replace: true });
        return;
      }
      setContentDetailsError(getApiErrorMessage(error));
    } finally {
      setContentDetailsLoading(false);
    }
  };

  const openReportDetails = async (id) => {
    setReportDetailsOpen(true);
    setReportDetailsId(id);
    setReportDetails(null);
    setReportDetailsError('');
    setReportDetailsLoading(true);
    try {
      const response = await getAdminReport(id);
      setReportDetails(response.data?.report || null);
    } catch (error) {
      if (error.response?.status === 401) {
        navigate('/admin/login', { replace: true });
        return;
      }
      setReportDetailsError(getApiErrorMessage(error));
    } finally {
      setReportDetailsLoading(false);
    }
  };

  const categoryCounts = useMemo(() => {
    const counts = issues.reduce((accumulator, issue) => {
      const category = issue.category || 'Other';
      accumulator[category] = (accumulator[category] || 0) + 1;
      return accumulator;
    }, {});

    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [issues]);

  const title =
    sections.find((section) => section.id === activeSection)?.label ||
    'Overview';

  const activeSectionData = sections.find(
    (section) => section.id === activeSection
  );
  const totalRecords = activeSection === 'users'
    ? usersSummary?.total
    : activeSection === 'communities'
      ? communitiesSummary?.total
      : activeSection === 'issues' ? issuesSummary?.total : records.length;
  const totalSectionRecords = activeSection === 'events'
    ? eventsSummary?.total
    : activeSection === 'content' ? contentSummary?.total
      : activeSection === 'reports' ? reportsSummary?.total
        : totalRecords;
  const activeRecords = activeSection === 'users'
    ? usersSummary?.active
    : activeSection === 'communities'
      ? communitiesSummary?.active
      : activeSection === 'issues'
        ? issuesSummary?.resolved
        : activeSection === 'events'
          ? eventsSummary?.published
          : activeSection === 'content' ? contentSummary?.published
            : activeSection === 'reports' ? reportsSummary?.published
          : records.filter((item) => ['Active', 'Published', 'Resolved'].includes(item.status)).length;
  const pendingRecords = activeSection === 'users'
    ? usersSummary?.inactive
    : activeSection === 'communities'
      ? communitiesSummary?.inactive
      : activeSection === 'issues'
        ? issuesSummary?.open
        : activeSection === 'events'
          ? eventsSummary?.draft
          : activeSection === 'content' ? (contentSummary?.submitted || 0) + (contentSummary?.under_review || 0)
            : activeSection === 'reports' ? reportsSummary?.draft
          : records.filter((item) => ['Pending', 'Under Review', 'In Progress'].includes(item.status)).length;
  const currentStatusOptions = activeSection === 'users' || activeSection === 'communities'
    ? ['Active', 'Inactive']
    : activeSection === 'issues' ? issueWorkflowStatuses
      : activeSection === 'events' ? eventWorkflowStatuses
        : activeSection === 'content' ? contentWorkflowStatuses
          : activeSection === 'reports' ? reportWorkflowStatuses : statusOptions;

  return (
    <div className="min-h-screen bg-[#f5f7fb] text-navy-900">

      {/* MOBILE SIDEBAR OVERLAY */}
      {sidebarOpen && (
        <button
          type="button"
          aria-label={t('Close navigation')}
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-navy-950/50 lg:hidden"
        />
      )}

      {/* SIDEBAR */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[260px] flex-col border-r border-navy-100 bg-white transition-transform duration-300 lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-[82px] items-center justify-between border-b border-navy-100 px-6">
          <BrandLogo variant="admin" />

          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-2 text-navy-500 hover:bg-navy-50 lg:hidden"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 pt-6 pb-2 space-y-6">
          {groupedSections.map((group) => (
            <div key={group.id}>
              <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[2px] text-navy-400">
                {t(group.label)}
              </p>

              <nav className="space-y-1.5" aria-label={t(group.label)}>
                {group.items.map(({ id, label, icon: Icon }) => {
                  const active = activeSection === id;

                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => navigateTo(id)}
                      aria-current={active ? 'page' : undefined}
                      className={`group flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition-all ${
                        active
                          ? 'bg-navy-900 text-white shadow-lg shadow-navy-900/15'
                          : 'text-navy-600 hover:bg-navy-50 hover:text-navy-900'
                      }`}
                    >
                      <Icon
                        size={19}
                        className={
                          active
                            ? 'text-saffron-400'
                            : 'text-navy-400 group-hover:text-saffron-600'
                        }
                      />
                      <span>{t(label)}</span>

                      {active && (
                        <ChevronRight size={16} className="ml-auto text-saffron-400" />
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>
          ))}
        </div>

        <div className="mt-auto p-5">
          <div className="rounded-2xl bg-gradient-to-br from-navy-900 to-[#263e67] p-4 text-white">
            <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-saffron-400">
              <Sparkles size={19} />
            </div>
            <p className="text-sm font-bold">{t('JODO Admin')}</p>
            <p className="mt-1 text-xs leading-relaxed text-white/60">
              {t('Manage your community platform from one workspace.')}
            </p>
            <div className="mt-4 inline-flex rounded-full bg-white/10 px-3 py-1 text-[10px] font-bold tracking-wide text-saffron-300">
              {t('DEMO WORKSPACE')}
            </div>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <div className="min-h-screen lg:ml-[260px]">

        {/* TOP HEADER */}

        <header className="sticky top-0 z-30 flex h-[82px] items-center justify-between border-b border-navy-100 bg-white/95 px-4 backdrop-blur-md sm:px-7 lg:px-9">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-xl border border-navy-100 p-2.5 text-navy-700 hover:bg-navy-50 lg:hidden"
            >
              <Menu size={20} />
            </button>

            <div>
              <p className="text-xs font-medium text-navy-400">
                {t('JODO / Admin')}
              </p>
              <h2 className="text-lg font-extrabold text-navy-900 sm:text-xl">
                {t(title)}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-5">
            <span className="hidden rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wide text-amber-700 sm:inline-flex">
              {['overview', 'users', 'communities', 'issues', 'events', 'content', 'reports'].includes(activeSection)
                ? t('Live Data')
                : t('Demo Mode')}
            </span>

            <div className="relative" ref={notificationPopoverRef}>
              <button
                type="button"
                aria-label={t('Notifications')}
                aria-expanded={notificationsOpen}
                onClick={handleToggleNotifications}
                className="relative rounded-xl border border-navy-100 p-2.5 text-navy-600 hover:bg-navy-50"
              >
                <Bell size={19} />
                {adminUnreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex min-w-[18px] items-center justify-center rounded-full bg-saffron-500 px-1 text-[10px] font-bold leading-[18px] text-white ring-2 ring-white">
                    {adminUnreadCount > 99 ? '99+' : adminUnreadCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 z-40 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-navy-100 bg-white shadow-xl sm:w-96">
                  <div className="flex items-center justify-between gap-2 border-b border-navy-100 bg-navy-50/50 px-4 py-3">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-navy-900">{t('Notifications')}</h3>
                      {adminUnreadCount > 0 && (
                        <span className="rounded-full bg-saffron-100 px-2 py-0.5 text-[11px] font-semibold text-saffron-700">
                          {t('{count} unread', { count: adminUnreadCount })}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => fetchAdminNotifications()}
                        disabled={notificationsLoading}
                        className="text-xs font-medium text-navy-600 hover:text-navy-900 disabled:opacity-50"
                      >
                        {notificationsLoading ? t('Refreshing...') : t('Refresh')}
                      </button>
                      {adminUnreadCount > 0 && (
                        <button
                          type="button"
                          onClick={handleMarkAllAdminNotificationsRead}
                          disabled={notificationActionId === 'all'}
                          className="text-xs font-semibold text-saffron-600 hover:text-saffron-700 disabled:opacity-50"
                        >
                          {notificationActionId === 'all' ? t('Marking...') : t('Mark all read')}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="max-h-96 divide-y divide-navy-100 overflow-y-auto">
                    {notificationsLoading && adminNotifications.length === 0 ? (
                      <div className="px-4 py-8 text-center text-xs text-gray-500">
                        {t('Loading notifications...')}
                      </div>
                    ) : notificationsError ? (
                      <div className="px-4 py-6 text-center">
                        <p className="text-xs text-rose-600">{notificationsError}</p>
                        <button
                          type="button"
                          onClick={() => fetchAdminNotifications()}
                          className="mt-2 rounded-lg border border-navy-200 px-3 py-1 text-xs font-medium text-navy-700 hover:bg-navy-50"
                        >
                          {t('Retry')}
                        </button>
                      </div>
                    ) : adminNotifications.length === 0 ? (
                      <div className="px-4 py-8 text-center text-xs text-gray-500">
                        {t('No notifications yet.')}
                      </div>
                    ) : (
                      adminNotifications.map((item) => {
                        const isUnread = !item.read_at;
                        return (
                          <div
                            key={item.id}
                            className={`px-4 py-3 transition-colors ${
                              isUnread ? 'bg-saffron-50/40' : 'bg-white'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-start gap-2">
                                {isUnread && (
                                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-saffron-500" />
                                )}
                                <div>
                                  <p className="text-xs font-semibold text-navy-900">
                                    {item.title}
                                  </p>
                                  <p className="mt-0.5 text-xs leading-relaxed text-gray-600">
                                    {item.message}
                                  </p>
                                  <p className="mt-1 text-[11px] text-gray-400">
                                    {formatAdminDate(item.created_at, true, intlLocale)}
                                  </p>
                                </div>
                              </div>
                              {isUnread && (
                                <button
                                  type="button"
                                  onClick={() => handleMarkAdminNotificationRead(item.id)}
                                  disabled={notificationActionId === item.id}
                                  className="shrink-0 rounded-md px-2 py-1 text-[11px] font-semibold text-navy-700 hover:bg-navy-100 disabled:opacity-50"
                                >
                                  {notificationActionId === item.id ? '...' : t('Mark read')}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
  <button
    type="button"
    onClick={handleAdminLogout}
    className="rounded-xl border border-red-100 px-3 py-2 text-xs font-bold text-red-600 transition hover:bg-red-50 sm:px-4 sm:py-2.5"
  >
    {t('Logout')}
  </button>

  <div className="flex items-center gap-2.5 border-l border-navy-100 pl-3 sm:pl-5">
    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-navy-900 text-sm font-bold text-white">
  {adminIdentity?.name?.slice(0, 1).toUpperCase() || 'A'}
    </div>
    <div className="hidden sm:block">
  <p className="text-sm font-bold text-navy-900">
    {adminIdentity?.name || t('Administrator')}
  </p>
  <p className="text-xs capitalize text-navy-400">
    {t(adminIdentity?.role_name || adminIdentity?.role?.replace(/-/g, ' ') || 'Admin Account')}
  </p>
  {adminIdentity && (() => {
    const headerScope = formatAdminScope(adminIdentity);
    return (
      <p
        className={`mt-0.5 text-[11px] font-semibold ${
          headerScope.assigned ? 'text-navy-600' : 'text-amber-700'
        }`}
      >
        {translateScopeLabel(headerScope.label, t)}
      </p>
    );
  })()}
    </div>
  </div>
</div>
          </div>
        </header>

        <main className="p-4 sm:p-7 lg:p-9">

          {adminProfileLoading && (
            <p className="mb-5 text-sm text-navy-500" role="status">
              {t('Checking admin permissions...')}
            </p>
          )}
          {adminProfileError && (
            <p className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
              {adminProfileError}
            </p>
          )}
          {accessDenied && (
            <p className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800" role="alert">
              {accessDenied}
            </p>
          )}

          {activeSection === 'overview' ? (
  (() => {
    const dashboardProps = { dashboard, adminIdentity, loading: dashboardLoading, error: dashboardError, onNavigate: navigateTo };
    switch (adminIdentity?.role) {
      case 'national-administrator': return <NationalAdminDashboard {...dashboardProps} />;
      case 'state-administrator': return <StateAdminDashboard {...dashboardProps} />;
      case 'district-administrator': return <DistrictAdminDashboard {...dashboardProps} />;
      case 'community-coordinator': return <CommunityCoordinatorDashboard {...dashboardProps} />;
      case 'content-moderator': return <ContentModeratorDashboard {...dashboardProps} />;
      default: return <SuperAdminDashboard {...dashboardProps} />;
    }
  })()
) : activeSection === 'admins' ? (
  <AdminAccountManagement currentAdmin={adminIdentity} />
) : activeSection === 'payments' ? (
  <AdminCommunityPayments />
) : activeSection === 'settings' ? (
  <AdminSettings />
) : activeSection === 'account-settings' ? (
  <AdminAccountSettings />
) : activeSection === 'website' ? (
  <AdminWebsiteManagement />
) : activeSection === 'operational-reports' || activeSection === 'moderation-reports' ? (
  <OperationalReports moderationOnly={activeSection === 'moderation-reports'} />
) : activeSection === 'analytics' ? (
  <Analytics
    categoryCounts={categoryCounts}
    issues={issues}
    events={events}
    communities={communities}
  />
          ) : activeSection === 'announcements' ? (
            <AdminAnnouncementManagement
              adminVerified={
                !adminProfileLoading &&
                Boolean(adminIdentity?.permissions?.includes('announcements.manage'))
              }
            />
          ) : (
            <section>

              {/* SECTION TITLE */}
              <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-saffron-700">
                    <span>{t('ADMINISTRATION')}</span>
                    <ChevronRight size={13} />
                    <span>{t(title).toUpperCase()}</span>
                  </div>

                  <h2 className="text-2xl font-extrabold tracking-tight text-navy-900 sm:text-3xl">
                    {t('{title} Management', { title: t(title) })}
                  </h2>

                  <p className="mt-2 text-sm text-navy-500">
                    {t('Manage and monitor your {title} records.', { title: t(title).toLowerCase() })}
                  </p>
                </div>

                {activeSection === 'users' ? (
                  <p className="text-xs text-navy-500">
                    {t('New accounts are created through the secure OTP registration flow.')}
                  </p>
                ) : activeSection === 'issues' ? (
                  <p className="text-xs text-navy-500">
                    {t('Issues are submitted by registered citizens and cannot be created from this section.')}
                  </p>

) : activeSection === 'events' ? (
  <div className="flex flex-wrap items-center gap-2">
    <button
      type="button"
      onClick={openEventRegistrations}
      className="inline-flex items-center justify-center gap-2 rounded-xl border border-navy-200 bg-white px-5 py-3 text-sm font-bold text-navy-900 transition hover:bg-navy-50"
    >
      <Users size={18} />
      {t('Event Registrations')}
    </button>
    <button
      type="button"
      onClick={openNewEntry}
      className="inline-flex items-center justify-center gap-2 rounded-xl bg-navy-900 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-navy-900/10 transition hover:-translate-y-0.5 hover:bg-navy-800"
    >
      <Plus size={18} />
      {t('Add Event')}
    </button>
  </div>
) : activeSection === 'reports' ? (
  <button
    type="button"
    onClick={() => {
      setReportNotice(null);
      setReportCreateOpen(true);
    }}
    className="inline-flex items-center justify-center gap-2 rounded-xl bg-navy-900 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-navy-900/10 transition hover:-translate-y-0.5 hover:bg-navy-800"
  >
    <Plus size={18} />
    {t('Add Report')}
  </button>
                ) : (
                  <button
                    type="button"
                    onClick={openNewEntry}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-navy-900 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-navy-900/10 transition hover:-translate-y-0.5 hover:bg-navy-800"
                  >
                    <Plus size={18} />
                    {activeSection === 'content'
                      ? t('Add Content')
                      : activeSection === 'communities'
                        ? t('Add Community')
                        : t('Add {item}', { item: activeSection.slice(0, -1) })}
                  </button>
                )}
              </div>

              {/* RECORD SUMMARY */}
              <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div className="rounded-2xl border border-navy-100 bg-white p-5 shadow-sm">
                  <p className="text-xs font-semibold uppercase tracking-wide text-navy-400">
                    {t(
                      activeSection === 'users'
                        ? 'Total Users'
                        : activeSection === 'communities'
                          ? 'Total Communities'
                          : activeSection === 'issues' ? 'Total Issues'
                            : activeSection === 'events' ? 'Total Events'
                              : activeSection === 'content' ? 'Total Articles'
                                : activeSection === 'reports' ? 'Total Reports' : 'Total Records'
                    )}
                  </p>
                  <p className="mt-2 text-3xl font-extrabold text-navy-900">
                    {totalSectionRecords ?? (usersLoading || communitiesLoading || issuesLoading || eventsLoading || contentLoading || reportsLoading ? '…' : '—')}
                  </p>
                  <p className="mt-1 text-xs text-navy-400">
                    {activeSection === 'users' || activeSection === 'communities' || activeSection === 'issues' || activeSection === 'events' || activeSection === 'content' || activeSection === 'reports'
                      ? t('Available database records')
                      : t('Available in this demo')}
                  </p>
                </div>

                <div className="rounded-2xl border border-navy-100 bg-white p-5 shadow-sm">
                  <p className="text-xs font-semibold uppercase tracking-wide text-navy-400">
                    {t(
                      activeSection === 'users'
                        ? 'Active Users'
                        : activeSection === 'communities'
                          ? 'Active Communities'
                          : activeSection === 'issues' ? 'Resolved Issues'
                            : activeSection === 'events' ? 'Published Events'
                              : activeSection === 'content' ? 'Published Articles'
                                : activeSection === 'reports' ? 'Published Reports' : 'Active / Published'
                    )}
                  </p>
                  <p className="mt-2 text-3xl font-extrabold text-emerald-600">
                    {activeRecords ?? (usersLoading || communitiesLoading || issuesLoading || eventsLoading || contentLoading || reportsLoading ? '…' : '—')}
                  </p>
                  <p className="mt-1 text-xs text-navy-400">
                    {t('Current record status')}
                  </p>
                </div>

                <div className="rounded-2xl border border-navy-100 bg-white p-5 shadow-sm sm:col-span-2 lg:col-span-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-navy-400">
                    {t(
                      activeSection === 'users'
                        ? 'Inactive Users'
                        : activeSection === 'communities'
                          ? 'Inactive Communities'
                          : activeSection === 'issues' ? 'Open / In Progress'
                            : activeSection === 'events' ? 'Draft Events'
                              : activeSection === 'content' ? 'Awaiting Review'
                                : activeSection === 'reports' ? 'Draft Reports' : 'Pending Review'
                    )}
                  </p>
                  <p className="mt-2 text-3xl font-extrabold text-amber-600">
                    {pendingRecords ?? (usersLoading || communitiesLoading || issuesLoading || eventsLoading || contentLoading || reportsLoading ? '…' : '—')}
                  </p>
                  <p className="mt-1 text-xs text-navy-400">
                    {t('Records needing attention')}
                  </p>
                </div>
              </div>

              {/* SEARCH AND FILTERS */}
              <div className="mb-5 rounded-2xl border border-navy-100 bg-white p-4 shadow-sm">
                <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-navy-500">
                  <Filter size={15} />
                  {t('Search & Filters')}
                </div>

                <div className={`grid gap-3 ${
                  activeSection === 'users'
                    ? 'md:grid-cols-2 xl:grid-cols-4'
                    : activeSection === 'issues'
                      ? 'md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_10rem_12rem_10rem_10rem]'
                      : activeSection === 'events'
                        ? 'md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_10rem_14rem_10rem_10rem]'
                        : activeSection === 'content'
                          ? 'md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_12rem]'
                      : 'md:grid-cols-[minmax(0,1fr)_12rem_12rem]'
                }`}>
                  <label className="relative block">
                    <span className="sr-only">{t('Search {title}', { title: t(title) })}</span>
                    <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-400" />
                    <input
                      type="search"
                      value={query}
                      onChange={(event) => {
                        setQuery(event.target.value);
                        setPage(1);
                      }}
                      placeholder={t('Search {title}...', { title: t(title).toLowerCase() })}
                      className="input-field !pl-10"
                    />
                  </label>

                  <label>
                    <span className="sr-only">{t('Filter by status')}</span>
                    <select
                      value={statusFilter}
                      onChange={(event) => {
                        setStatusFilter(event.target.value);
                        setPage(1);
                      }}
                      className="input-field"
                    >
                      <option value="All">{t('All statuses')}</option>
                      {currentStatusOptions.map((status) => (
                        <option key={status} value={status}>{t(status)}</option>
                      ))}
                    </select>
                  </label>

                  {activeSection !== 'content' && <label>
                    <span className="sr-only">
                      {t(
                        activeSection === 'users'
                          ? 'Filter by role'
                          : activeSection === 'events' ? 'Filter by community'
                            : activeSection === 'reports' ? 'Filter by scope' : 'Filter by category'
                      )}
                    </span>
                    <select
                      value={
                        activeSection === 'events'
                          ? eventCommunityFilter
                          : activeSection === 'reports' ? reportScopeFilter : categoryFilter
                      }
                      onChange={(event) => {
                        if (activeSection === 'events') {
                          setEventCommunityFilter(event.target.value);
                        } else if (activeSection === 'reports') {
                          setReportScopeFilter(event.target.value);
                        } else {
                          setCategoryFilter(event.target.value);
                        }
                        setPage(1);
                      }}
                      className="input-field"
                    >
                      {activeSection === 'events' ? (
                        <>
                          <option value="All">{t('All communities')}</option>
                          {eventCommunities.map((community) => (
                            <option key={community.id} value={community.id}>{community.name}</option>
                          ))}
                        </>
                      ) : activeSection === 'reports' ? (
                        <>
                          <option value="All">{t('All scopes')}</option>
                          {reportScopes.map((scope) => (
                            <option key={scope} value={scope}>{t(scope)}</option>
                          ))}
                        </>
                      ) : activeSection === 'users' ? (
                        <>
                          <option value="All">{t('All roles')}</option>
                          {userRoles.map((role) => (
                            <option key={role.id} value={role.slug}>{t(role.name)}</option>
                          ))}
                        </>
                      ) : (
                        <>
                          <option value="All">{t('All categories')}</option>
                          {(activeSection === 'communities'
                            ? communityCategories
                            : activeSection === 'issues' ? issueCategories : categories
                          ).map((category) => (
                            <option key={category} value={category}>{t(category)}</option>
                          ))}
                        </>
                      )}
                    </select>
                  </label>}

                  {activeSection === 'issues' && (
                    <>
                      <label>
                        <span className="sr-only">{t('Issues from date')}</span>
                        <input
                          type="date"
                          aria-label={t('Issues from date')}
                          value={issueDateFrom}
                          max={issueDateTo || undefined}
                          onChange={(event) => {
                            setIssueDateFrom(event.target.value);
                            setPage(1);
                          }}
                          className="input-field"
                        />
                      </label>
                      <label>
                        <span className="sr-only">{t('Issues to date')}</span>
                        <input
                          type="date"
                          aria-label={t('Issues to date')}
                          value={issueDateTo}
                          min={issueDateFrom || undefined}
                          onChange={(event) => {
                            setIssueDateTo(event.target.value);
                            setPage(1);
                          }}
                          className="input-field"
                        />
                      </label>
                    </>
                  )}

                  {activeSection === 'events' && (
                    <>
                      <label>
                        <span className="sr-only">{t('Events from date')}</span>
                        <input
                          type="date"
                          aria-label={t('Events from date')}
                          value={eventDateFrom}
                          max={eventDateTo || undefined}
                          onChange={(event) => {
                            setEventDateFrom(event.target.value);
                            setPage(1);
                          }}
                          className="input-field"
                        />
                      </label>
                      <label>
                        <span className="sr-only">{t('Events to date')}</span>
                        <input
                          type="date"
                          aria-label={t('Events to date')}
                          value={eventDateTo}
                          min={eventDateFrom || undefined}
                          onChange={(event) => {
                            setEventDateTo(event.target.value);
                            setPage(1);
                          }}
                          className="input-field"
                        />
                      </label>
                    </>
                  )}

                  {activeSection === 'users' && (
                    <label>
                      <span className="sr-only">{t('Filter by administrator verification')}</span>
                      <select
                        value={verificationFilter}
                        onChange={(event) => {
                          setVerificationFilter(event.target.value);
                          setPage(1);
                        }}
                        className="input-field"
                      >
                        <option value="All">{t('All verification')}</option>
                        <option value="Verified">{t('Admin verified')}</option>
                        <option value="Unverified">{t('Not admin verified')}</option>
                      </select>
                    </label>
                  )}
                </div>
              </div>

              {activeSection === 'users' && userNotice && (
                <p
                  role={userNotice.type === 'error' ? 'alert' : 'status'}
                  className={`mb-5 rounded-xl border px-4 py-3 text-sm ${
                    userNotice.type === 'error'
                      ? 'border-red-200 bg-red-50 text-red-700'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  }`}
                >
                  {userNotice.message}
                </p>
              )}
              {activeSection === 'communities' && communityNotice && (
                <p
                  role={communityNotice.type === 'error' ? 'alert' : 'status'}
                  className={`mb-5 rounded-xl border px-4 py-3 text-sm ${
                    communityNotice.type === 'error'
                      ? 'border-red-200 bg-red-50 text-red-700'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  }`}
                >
                  {communityNotice.message}
                </p>
              )}
              {activeSection === 'issues' && issueNotice && (
                <p
                  role={issueNotice.type === 'error' ? 'alert' : 'status'}
                  className={`mb-5 rounded-xl border px-4 py-3 text-sm ${
                    issueNotice.type === 'error'
                      ? 'border-red-200 bg-red-50 text-red-700'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  }`}
                >
                  {issueNotice.message}
                </p>
              )}
              {activeSection === 'events' && eventNotice && (
                <p
                  role={eventNotice.type === 'error' ? 'alert' : 'status'}
                  className={`mb-5 rounded-xl border px-4 py-3 text-sm ${
                    eventNotice.type === 'error'
                      ? 'border-red-200 bg-red-50 text-red-700'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  }`}
                >
                  {eventNotice.message}
                </p>
              )}
              {activeSection === 'content' && contentNotice && (
                <p
                  role={contentNotice.type === 'error' ? 'alert' : 'status'}
                  className={`mb-5 rounded-xl border px-4 py-3 text-sm ${
                    contentNotice.type === 'error'
                      ? 'border-red-200 bg-red-50 text-red-700'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  }`}
                >
                  {contentNotice.message}
                </p>
              )}
              {activeSection === 'reports' && reportNotice && (
                <p
                  role={reportNotice.type === 'error' ? 'alert' : 'status'}
                  className={`mb-5 rounded-xl border px-4 py-3 text-sm ${
                    reportNotice.type === 'error'
                      ? 'border-red-200 bg-red-50 text-red-700'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  }`}
                >
                  {reportNotice.message}
                </p>
              )}

              {activeSection === 'events' && <AdminEventApprovalsPanel />}

              {/* TABLE */}
              {activeSection === 'users' && usersLoading ? (
                <div role="status" className="rounded-2xl border border-navy-100 bg-white p-8 text-center text-sm text-navy-500">
                  {t('Loading users...')}
                </div>
              ) : activeSection === 'communities' && communitiesLoading ? (
                <div role="status" className="rounded-2xl border border-navy-100 bg-white p-8 text-center text-sm text-navy-500">
                  {t('Loading communities...')}
                </div>
              ) : activeSection === 'issues' && issuesLoading ? (
                <div role="status" className="rounded-2xl border border-navy-100 bg-white p-8 text-center text-sm text-navy-500">
                  {t('Loading issues...')}
                </div>
              ) : activeSection === 'events' && eventsLoading ? (
                <div role="status" className="rounded-2xl border border-navy-100 bg-white p-8 text-center text-sm text-navy-500">
                  {t('Loading events...')}
                </div>
              ) : activeSection === 'content' && contentLoading ? (
                <div role="status" className="rounded-2xl border border-navy-100 bg-white p-8 text-center text-sm text-navy-500">
                  {t('Loading articles...')}
                </div>
              ) : activeSection === 'reports' && reportsLoading ? (
                <div role="status" className="rounded-2xl border border-navy-100 bg-white p-8 text-center text-sm text-navy-500">
                  {t('Loading reports...')}
                </div>
              ) : activeSection === 'users' && usersError ? (
                <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center text-sm text-red-700">
                  <p>{usersError}</p>
                  <button
                    type="button"
                    onClick={() => setUserRefresh((current) => current + 1)}
                    className="mt-3 font-bold underline"
                  >
                    {t('Retry')}
                  </button>
                </div>
              ) : activeSection === 'issues' && issuesError ? (
                <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center text-sm text-red-700">
                  <p>{issuesError}</p>
                  <button
                    type="button"
                    onClick={() => setIssueRefresh((current) => current + 1)}
                    className="mt-3 font-bold underline"
                  >
                    {t('Retry')}
                  </button>
                </div>
              ) : activeSection === 'communities' && communitiesError ? (
                <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center text-sm text-red-700">
                  <p>{communitiesError}</p>
                  <button
                    type="button"
                    onClick={() => setCommunityRefresh((current) => current + 1)}
                    className="mt-3 font-bold underline"
                  >
                    {t('Retry')}
                  </button>
                </div>
              ) : activeSection === 'events' && eventsError ? (
                <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center text-sm text-red-700">
                  <p>{eventsError}</p>
                  <button
                    type="button"
                    onClick={() => setEventRefresh((current) => current + 1)}
                    className="mt-3 font-bold underline"
                  >
                    {t('Retry')}
                  </button>
                </div>
              ) : activeSection === 'content' && contentError ? (
                <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center text-sm text-red-700">
                  <p>{contentError}</p>
                  <button
                    type="button"
                    onClick={() => setContentRefresh((current) => current + 1)}
                    className="mt-3 font-bold underline"
                  >
                    {t('Retry')}
                  </button>
                </div>
              ) : activeSection === 'reports' && reportsError ? (
                <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center text-sm text-red-700">
                  <p>{reportsError}</p>
                  <button
                    type="button"
                    onClick={() => setReportRefresh((current) => current + 1)}
                    className="mt-3 font-bold underline"
                  >
                    {t('Retry')}
                  </button>
                </div>
              ) : visibleRecords.length === 0 ? (
                <div className="rounded-2xl border border-navy-100 bg-white p-8">
                  <EmptyState
                    icon="🔎"
                    title={t('No {title} found', { title: t(title).toLowerCase() })}
                    message={t('Try a different search or status filter.')}
                  />
                </div>
              ) : (
                <div className="overflow-hidden rounded-2xl border border-navy-100 bg-white shadow-sm">

                  <div className="flex flex-col gap-1 border-b border-navy-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <h3 className="font-bold text-navy-900">
                      {t('All {title}', { title: t(title) })}
                    </h3>
                    <p className="text-xs text-navy-400">
                      {t('Showing {visible} of {total} records', {
                        visible: visibleRecords.length,
                        total:
                          activeSection === 'users'
                            ? usersMeta.total
                            : activeSection === 'communities'
                              ? communitiesMeta.total
                            : activeSection === 'issues' ? issuesMeta.total
                              : activeSection === 'events' ? eventsMeta.total
                                : activeSection === 'content' ? contentMeta.total
                                  : activeSection === 'reports' ? reportsMeta.total : filteredRecords.length,
                      })}
                    </p>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[760px] text-left text-sm">
                      <thead className="bg-[#f7f8fc] text-[10px] font-bold uppercase tracking-[1px] text-navy-500">
                        <tr>
                          <th className="px-5 py-4">{t('Name / Title')}</th>
                          <th className="px-5 py-4">
                            {t(
                              activeSection === 'users'
                                ? 'Role / Location'
                                : activeSection === 'events' ? 'Community / Registrations'
                                  : activeSection === 'content' ? 'Author / Published'
                                    : activeSection === 'reports' ? 'Scope / Published' : 'Category / Location'
                            )}
                          </th>
                          <th className="px-5 py-4">{t('Status')}</th>
                          {activeSection === 'users' && (
                            <th className="px-5 py-4">{t('Verification')}</th>
                          )}
                          <th className="px-5 py-4 text-right">{t('Actions')}</th>
                        </tr>
                      </thead>

                      <tbody className="divide-y divide-navy-100">
                        {visibleRecords.map((record) => (
                          <tr
                            key={record.id}
                            className="transition-colors hover:bg-[#fafbfe]"
                          >
                            <td className="px-5 py-4">
                              <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy-50 font-bold text-navy-700">
                                  {getRecordTitle(record, activeSection)
                                    .charAt(0)
                                    .toUpperCase()}
                                </div>

                                <div>
                                  <p className="font-bold text-navy-900">
                                    {getRecordTitle(record, activeSection)}
                                  </p>
                                  {activeSection === 'issues' && (
                                    <p className="mt-1 text-xs text-navy-400">
                                      {record.tracking_id}
                                      {record.reporter?.name ? ` · ${record.reporter.name}` : ''}
                                    </p>
                                  )}
                                  {record.email && (
                                    <p className="mt-1 text-xs text-navy-400">
                                      {record.email}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </td>

                            <td className="px-5 py-4">
                              <p className="font-medium text-navy-700">
                                {activeSection === 'events'
                                  ? record.community?.name || t('No community')
                                  : activeSection === 'content'
                                    ? t(record.category)
                                    : activeSection === 'reports'
                                      ? t(record.scope)
                                      : t(record.category || record.type || 'General')}
                              </p>

                              {activeSection === 'content' ? (
                                <>
                                  <p className="mt-1 text-xs text-navy-400">
                                    {record.author?.name || t('No linked user author')}
                                  </p>
                                  <p className="mt-1 text-xs text-navy-400">
                                    {record.published_at
                                      ? formatAdminDate(record.published_at, false, intlLocale)
                                      : t('Created {date}', { date: formatAdminDate(record.created_at, false, intlLocale) })}
                                  </p>
                                </>
                              ) : activeSection === 'reports' ? (
                                <p className="mt-1 text-xs text-navy-400">
                                  {record.published_at
                                    ? formatAdminDate(record.published_at, false, intlLocale)
                                    : t('Created {date}', { date: formatAdminDate(record.created_at, false, intlLocale) })}
                                </p>
                              ) : activeSection === 'events' ? (
                                <>
                                  <p className="mt-1 text-xs text-navy-400">
                                    {formatAdminDate(record.starts_at, true, intlLocale)}
                                  </p>
                                  <p className="mt-1 text-xs text-navy-400">
                                    {t('{count} registrations', { count: record.registrations_count })}
                                  </p>
                                </>
                              ) : activeSection === 'communities' ? (
                                <p className="mt-1 text-xs text-navy-400">
                                  {t('{members} members · {coordinators} coordinators', {
                                    members: record.members_count || 0,
                                    coordinators: record.coordinators_count || 0,
                                  })}
                                </p>
                              ) : activeSection === 'issues' ? (
                                <>
                                  {record.location && (
                                    <p className="mt-1 flex items-center gap-1 text-xs text-navy-400">
                                      <MapPin size={12} />
                                      {record.location}
                                    </p>
                                  )}
                                  <p className="mt-1 text-xs text-navy-400">
                                    {formatAdminDate(record.created_at, false, intlLocale)}
                                  </p>
                                </>
                              ) : (record.location || record.state) && (
                                <p className="mt-1 flex items-center gap-1 text-xs text-navy-400">
                                  <MapPin size={12} />
                                  {record.location || record.state}
                                </p>
                              )}
                            </td>

                            <td className="px-5 py-4">
                              <select
                                aria-label={`Set status for ${getRecordTitle(record, activeSection)}`}
                                value={record.status || 'Active'}
                                disabled={
                                  (activeSection === 'users' && userActionId === record.id) ||
                                  (activeSection === 'communities' && communityActionId === record.id) ||
                                  (activeSection === 'issues' && issueActionId === record.id) ||
                                  (activeSection === 'events' && eventActionId === record.id) ||
                                  (activeSection === 'content' && contentActionId === record.id) ||
                                  (activeSection === 'reports' && reportActionId === record.id)
                                }
                                onChange={(event) =>
                                  updateStatus(record.id, event.target.value)
                                }
                                className={`max-w-[145px] rounded-full border px-3 py-1.5 text-xs font-bold outline-none ${getStatusStyle(record.status)}`}
                              >
                                {((activeSection === 'issues' || activeSection === 'events' || activeSection === 'content' || activeSection === 'reports') &&
                                  !currentStatusOptions.includes(record.status)
                                  ? [record.status, ...currentStatusOptions]
                                  : currentStatusOptions
                                ).map((status) => (
                                  <option key={status} value={status}>{t(status)}</option>
                                ))}
                              </select>
                            </td>

                            {activeSection === 'users' && (
                              <td className="px-5 py-4">
                                <button
                                  type="button"
                                  disabled={userActionId === record.id}
                                  onClick={() => updateVerified(record)}
                                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                                    record.verified
                                      ? getStatusStyle('Verified')
                                      : 'border-gray-200 bg-gray-50 text-gray-500 hover:border-emerald-200 hover:text-emerald-700'
                                  }`}
                                >
                                  <CheckCircle2 size={14} />
                                  {record.verified ? t('Admin Verified') : t('Verify')}
                                </button>
                              </td>
                            )}

                            <td className="px-5 py-4 text-right">
                              {(activeSection === 'users' ||
                                activeSection === 'communities' ||
                              activeSection === 'issues' ||
                              activeSection === 'events' ||
                              activeSection === 'content' ||
                              activeSection === 'reports') && (
                                <button
                                  type="button"
                                  onClick={() => activeSection === 'users'
                                    ? openUserDetails(record.id)
                                    : activeSection === 'communities'
                                      ? openCommunityDetails(record.id)
                                      : activeSection === 'issues'
                                        ? openIssueDetails(record.id)
                                        : activeSection === 'events'
                                          ? openEventDetails(record.id)
                                          : activeSection === 'content'
                                            ? openContentDetails(record.id)
                                            : openReportDetails(record.id)}
                                  className="mr-2 inline-flex items-center gap-1.5 rounded-lg border border-navy-100 px-3 py-2 text-xs font-bold text-navy-700 transition hover:border-saffron-300 hover:bg-saffron-50 hover:text-saffron-700"
                                >
                                  <Eye size={13} />
                                  {t('View')}
                                </button>
                              )}
                              {activeSection === 'events' && (
                                <button type="button" onClick={() => deleteEvent(record)} disabled={eventActionId === record.id} className="ml-2 inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-bold text-red-600 transition hover:border-red-300 hover:bg-red-50 disabled:opacity-50">
                                  {eventActionId === record.id ? t('Working...') : t('Delete')}
                                </button>
                              )}
                              {activeSection !== 'issues' && activeSection !== 'reports' && <button
                                type="button"
                                onClick={() => openEditEntry(record)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-navy-100 px-3 py-2 text-xs font-bold text-navy-700 transition hover:border-saffron-300 hover:bg-saffron-50 hover:text-saffron-700"
                              >
                                <Pencil size={13} />
                                {t('Edit')}
                              </button>}

                              {activeSection === 'users' && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteUser(record)}
                                  disabled={userActionId === record.id}
                                  className="ml-2 inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-bold text-red-600 transition hover:border-red-300 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  {userActionId === record.id ? t('Deleting...') : t('Delete')}
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* PAGINATION */}
                  <div className="flex flex-col gap-3 border-t border-navy-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <span className="text-xs font-medium text-navy-500">
                      {t('Page {page} of {count}', { page, count: pageCount })}
                    </span>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={page === 1}
                        onClick={() => setPage((current) => current - 1)}
                        className="rounded-lg border border-navy-200 px-4 py-2 text-xs font-bold text-navy-700 transition hover:bg-navy-50 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {t('Previous')}
                      </button>

                      <button
                        type="button"
                        disabled={page >= pageCount}
                        onClick={() => setPage((current) => current + 1)}
                        className="rounded-lg bg-navy-900 px-4 py-2 text-xs font-bold text-white transition hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {t('Next')}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </section>
          )}
        </main>

        <footer className="border-t border-navy-100 bg-white px-5 py-5 text-center text-xs text-navy-400 sm:px-9">
          {t('© {year} JODO Admin Console.', { year: new Date().getFullYear() })}
        </footer>
      </div>

      {/* ADD / EDIT MODAL */}
      <Modal
        isOpen={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={t(`${editingId ? 'Edit' : 'Add'} ${
          activeSection === 'users'
            ? 'User'
            : activeSection === 'content'
            ? 'Article'
              : activeSection === 'communities' ? 'Community' : activeSection.slice(0, -1)
        }`)}
      >
        <form onSubmit={saveEntry} className="space-y-5">

          <div className="rounded-xl bg-navy-50 p-4">
            <p className="text-sm font-bold text-navy-900">
              {t(
                activeSection === 'users'
                  ? 'Update user details'
                  : activeSection === 'communities'
                    ? editingId ? 'Update community details' : 'Create a community'
                    : activeSection === 'events'
                      ? editingId ? 'Update event details' : 'Create an event'
                        : activeSection === 'content'
                          ? editingId ? 'Update article details' : 'Create an article'
                      : editingId ? 'Update record details' : 'Create a new record'
              )}
            </p>
            <p className="mt-1 text-xs text-navy-500">
              {t(
                activeSection === 'users'
                  ? 'Changes are saved to the database. Updating an email address clears its previous email verification.'
                  : activeSection === 'communities'
                    ? 'Changes are saved to the database. Existing members and coordinators are retained.'
                    : activeSection === 'events'
                      ? 'Events are saved to the database. New events start as drafts; registrations are retained.'
                      : activeSection === 'content'
                        ? 'Article changes are saved to the database. New articles start as drafts.'
                      : 'Fill in the information below to manage this demo record.'
              )}
            </p>
          </div>

          <label className="block text-sm font-semibold text-navy-700">
            {t(
              activeSection === 'users'
                ? 'User Name'
                : activeSection === 'communities' ? 'Community Name' : 'Title'
            )}
            <input
              required
              value={form.title}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  title: event.target.value,
                }))
              }
              placeholder={t(
                activeSection === 'users'
                  ? 'Enter user name'
                  : activeSection === 'communities' ? 'Enter community name' : 'Enter name or title'
              )}
              className="input-field mt-2"
            />
          </label>

          {activeSection === 'users' ? (
            <>
              <label className="block text-sm font-semibold text-navy-700">
                {t('Email')}
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
                  className="input-field mt-2"
                />
              </label>
              <label className="block text-sm font-semibold text-navy-700">
                {t('Mobile')}
                <input
                  type="tel"
                  required
                  value={form.mobile}
                  onChange={(event) => setForm((current) => ({ ...current, mobile: event.target.value }))}
                  className="input-field mt-2"
                />
              </label>
              <label className="block text-sm font-semibold text-navy-700">
                {t('Role')}
                <input value={form.category} readOnly className="input-field mt-2 bg-gray-50" />
              </label>
              <label className="block text-sm font-semibold text-navy-700">
                {t('City')}
                <input
                  value={form.city}
                  onChange={(event) => setForm((current) => ({ ...current, city: event.target.value }))}
                  className="input-field mt-2"
                />
              </label>
              <label className="block text-sm font-semibold text-navy-700">
                {t('Profession')}
                <input
                  value={form.profession}
                  onChange={(event) => setForm((current) => ({ ...current, profession: event.target.value }))}
                  className="input-field mt-2"
                />
              </label>
              <label className="block text-sm font-semibold text-navy-700">
                {t('Age Range')}
                <input
                  value={form.age_range}
                  onChange={(event) => setForm((current) => ({ ...current, age_range: event.target.value }))}
                  className="input-field mt-2"
                />
              </label>
              <label className="block text-sm font-semibold text-navy-700">
                {t('Preferred Language')}
                <input
                  value={form.preferred_language}
                  onChange={(event) => setForm((current) => ({ ...current, preferred_language: event.target.value }))}
                  className="input-field mt-2"
                />
              </label>
            </>
          ) : activeSection === 'communities' ? (
            <>
              <label className="block text-sm font-semibold text-navy-700">
                {t('Category')}
                <input
                  maxLength={255}
                  value={form.category}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      category: event.target.value,
                    }))
                  }
                  placeholder={t('Enter category')}
                  className="input-field mt-2"
                />
              </label>
              <label className="block text-sm font-semibold text-navy-700">
                {t('Icon')}
                <input
                  maxLength={20}
                  value={form.icon}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      icon: event.target.value,
                    }))
                  }
                  placeholder={t('Optional icon or emoji')}
                  className="input-field mt-2"
                />
              </label>
              <label className="block text-sm font-semibold text-navy-700">
                {t('State')}
                <select
                  value={form.state_id}
                  onChange={(event) => setForm((current) => ({
                    ...current,
                    state_id: event.target.value,
                    district_id: '',
                  }))}
                  className="input-field mt-2"
                >
                  <option value="">{t('Select state')}</option>
                 {eventStates.map((state) => (
  <option key={state.id} value={state.id}>{state.name}</option>
))}
                </select>
              </label>
              <label className="block text-sm font-semibold text-navy-700">
                {t('District')}
                <select
                  value={form.district_id}
                  onChange={(event) => setForm((current) => ({
                    ...current,
                    district_id: event.target.value,
                  }))}
                  disabled={!form.state_id}
                  className="input-field mt-2"
                >
                  <option value="">{t('Select district')}</option>
                 {eventDistricts.map((district) => (
  <option key={district.id} value={district.id}>{district.name}</option>
))}
                </select>
              </label>
              <label className="block text-sm font-semibold text-navy-700">
                {t('Community Image')}
                <input
                  key={editingId ? `community-image-${editingId}` : 'community-image-new'}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(event) => {
                    const file = event.target.files?.[0] || null;
                    if (!file) {
                      setCommunityImageError('');
                      setForm((current) => ({ ...current, image: null }));
                      return;
                    }
                    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
                    const hasValidType = allowedTypes.includes(file.type);
                    const hasValidExt = /\.(jpe?g|png|webp)$/i.test(file.name || '');
                    if (!hasValidType && !(file.type === '' && hasValidExt)) {
                      event.target.value = '';
                      const message = t('Please select a JPG, PNG, or WEBP image.');
                      setCommunityImageError(message);
                      setCommunityNotice({ type: 'error', message });
                      return;
                    }
                    if (file.size > 5 * 1024 * 1024) {
                      event.target.value = '';
                      const message = t('Image size must be 5 MB or less.');
                      setCommunityImageError(message);
                      setCommunityNotice({ type: 'error', message });
                      return;
                    }
                    setCommunityImageError('');
                    setCommunityNotice(null);
                    setForm((current) => ({ ...current, image: file }));
                  }}
                  className="input-field mt-2"
                />
                <span className="mt-1 block text-xs font-normal text-slate-500">
                  {t('JPG, PNG, or WEBP. Maximum file size: 5 MB.')}
                </span>
                {communityImageError && (
                  <span role="alert" className="mt-1.5 block text-xs font-semibold text-red-600">
                    {communityImageError}
                  </span>
                )}
              </label>
              {communityImagePreview && (
                <div className="space-y-2">
                  <p className="text-sm font-semibold text-navy-700">{t('Image Preview')}</p>
                  <img
                    src={communityImagePreview}
                    alt={t('Community preview')}
                    className="h-32 w-32 rounded-xl border border-gray-200 object-cover"
                  />
                </div>
              )}
              <label className="flex items-center gap-3 text-sm font-semibold text-navy-700">
                <input
                  type="checkbox"
                  checked={form.featured}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      featured: event.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded border-navy-300 text-navy-900 focus:ring-navy-700"
                />
                {t('Featured community')}
              </label>
            </>
          ) : activeSection === 'content' ? (
            <>
              <label className="block text-sm font-semibold text-navy-700">
                {t('Category')}
                <input
                  required
                  maxLength={100}
                  value={form.category}
                  onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))}
                  className="input-field mt-2"
                />
              </label>
              <label className="block text-sm font-semibold text-navy-700">
                {t('Public figure or person (optional)')}
                <input
                  value={form.person_name}
                  onChange={(event) => setForm((current) => ({ ...current, person_name: event.target.value }))}
                  className="input-field mt-2"
                />
              </label>
              <label className="block text-sm font-semibold text-navy-700">
                {t('Excerpt')}
                <textarea
                  rows={3}
                  maxLength={65535}
                  value={form.excerpt}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      excerpt: event.target.value,
                    }))
                  }
                  className="input-field mt-2 resize-y"
                />
              </label>
              <label className="block text-sm font-semibold text-navy-700">
                {t('Article body')}
                <textarea
                  rows={8}
                  value={form.body}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      body: event.target.value,
                    }))
                  }
                  className="input-field mt-2 resize-y"
                />
              </label>
              <label className="block text-sm font-semibold text-navy-700">
                {t('Source / reference links (one URL per line)')}
                <textarea
                  rows={3}
                  value={form.source_links}
                  onChange={(event) => setForm((current) => ({ ...current, source_links: event.target.value }))}
                  className="input-field mt-2 resize-y"
                />
              </label>
            </>
          ) : activeSection === 'events' ? (
            <>
              <label className="block text-sm font-semibold text-navy-700">
                {t('Category')}
                <select value={form.category} onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))} className="input-field mt-2">
                  <option value="">{t('Select category')}</option>
                  {['Community', 'Education', 'Health', 'Environment', 'Social', 'Cultural', 'Political Awareness', 'Other'].map((category) => <option key={category} value={category}>{t(category)}</option>)}
                </select>
              </label>
              <label className="block text-sm font-semibold text-navy-700">
                {t('State (Optional)')}
                <select
                  value={form.state_id}
                  onChange={(event) => setForm((current) => ({
                    ...current,
                    state_id: event.target.value,
                    district_id: '',
                  }))}
                  className="input-field mt-2"
                >
                  <option value="">{t('All India / No specific state')}</option>
                  {eventStates.map((state) => (
                    <option key={state.id} value={state.id}>
                      {state.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-semibold text-navy-700">
                {t('District (Optional)')}
                <select
                  value={form.district_id}
                  onChange={(event) => setForm((current) => ({ ...current, district_id: event.target.value }))}
                  className="input-field mt-2"
                  disabled={!form.state_id}
                >
                  <option value="">{t('All districts / No specific district')}</option>
                  {eventDistricts.map((district) => (
                    <option key={district.id} value={district.id}>
                      {district.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-semibold text-navy-700">
                {t('Venue')}
                <input value={form.venue} onChange={(event) => setForm((current) => ({ ...current, venue: event.target.value }))} className="input-field mt-2" placeholder={t('Enter venue')} />
              </label>
              <label className="block text-sm font-semibold text-navy-700">
                {t('Event Image (Optional)')}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="input-field mt-2"
                  onChange={(event) => {
                    const file = event.target.files?.[0] || null;
                    if (!file) return;
                    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
                      setEventNotice({ type: 'error', message: t('Please choose a JPG, PNG, or WEBP image.') });
                      event.target.value = '';
                      return;
                    }
                    if (file.size > 5 * 1024 * 1024) {
                      setEventNotice({ type: 'error', message: t('Image size must be 5 MB or less.') });
                      event.target.value = '';
                      return;
                    }
                    setEventImageFile(file);
                    setEventImagePreview(URL.createObjectURL(file));
                    setEventNotice(null);
                  }}
                />
                <span className="mt-1 block text-xs font-normal text-slate-500">{t('JPG, PNG or WEBP · Maximum 5 MB')}</span>
                {eventImagePreview && (
                  <img src={eventImagePreview} alt={t('Event preview')} className="mt-3 h-36 w-full rounded-xl object-cover" />
                )}
              </label>
              <label className="block text-sm font-semibold text-navy-700">
                {t('Community')}
                <select
                  value={form.community_id}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      community_id: event.target.value,
                    }))
                  }
                  className="input-field mt-2"
                >
                  <option value="">{t('No community')}</option>
                  {eventCommunities.map((community) => (
                    <option key={community.id} value={community.id}>{community.name}</option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-semibold text-navy-700">
                {t('Starts at')}
                <input
                  type="datetime-local"
                  required
                  value={form.starts_at}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      starts_at: event.target.value,
                    }))
                  }
                  className="input-field mt-2"
                />
              </label>
              <label className="block text-sm font-semibold text-navy-700">
                {t('Ends at')}
                <input
                  type="datetime-local"
                  min={form.starts_at || undefined}
                  value={form.ends_at}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      ends_at: event.target.value,
                    }))
                  }
                  className="input-field mt-2"
                />
              </label>
            </>
          ) : (
            <>
              <label className="block text-sm font-semibold text-navy-700">
                {t('Category')}
                <input
                  value={form.category}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      category: event.target.value,
                    }))
                  }
                  placeholder={t('Enter category')}
                  className="input-field mt-2"
                />
              </label>
              <label className="block text-sm font-semibold text-navy-700">
                {t('Location / State')}
                <input
                  value={form.location}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      location: event.target.value,
                    }))
                  }
                  placeholder={t('Enter location')}
                  className="input-field mt-2"
                />
              </label>
            </>
          )}

          {activeSection !== 'users' &&
            activeSection !== 'content' &&
            activeSection !== 'reports' && (
            <label className="block text-sm font-semibold text-navy-700">
              {t(activeSection === 'communities' || activeSection === 'events'
                ? 'Description'
                : 'Description / Summary')}
              <textarea
                rows={4}
                value={form.description}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    description: event.target.value,
                  }))
                }
                placeholder={t('Write a short description...')}
                className="input-field mt-2 resize-y"
              />
            </label>
          )}

          {activeSection !== 'users' &&
            activeSection !== 'communities' &&
            activeSection !== 'events' &&
            activeSection !== 'content' &&
            activeSection !== 'reports' && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
            <p className="text-xs leading-relaxed text-amber-800">
              {t('Demo entry only. This information is not saved to a server and will reset when the page reloads.')}
            </p>
            </div>
          )}

          <div className="flex flex-col-reverse gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => setEditorOpen(false)}
              className="flex-1 rounded-xl border border-navy-200 px-4 py-3 text-sm font-bold text-navy-700 transition hover:bg-navy-50"
            >
              {t('Cancel')}
            </button>

            <button
              type="submit"
              disabled={
                (activeSection === 'users' && userFormSaving) ||
                (activeSection === 'communities' && communityFormSaving) ||
                (activeSection === 'events' && eventFormSaving) ||
                (activeSection === 'content' && contentFormSaving)
              }
              className="flex-1 rounded-xl bg-navy-900 px-4 py-3 text-sm font-bold text-white transition hover:bg-navy-800"
            >
              {t(
                activeSection === 'users' && userFormSaving ||
                  activeSection === 'communities' && communityFormSaving ||
                  activeSection === 'events' && eventFormSaving ||
                  activeSection === 'content' && contentFormSaving
                  ? 'Saving...'
                  : activeSection === 'users'
                    ? 'Save Changes'
                    : activeSection === 'communities'
                      ? editingId ? 'Save Changes' : 'Create Community'
                      : activeSection === 'events'
                        ? editingId ? 'Save Changes' : 'Create Event'
                        : activeSection === 'content'
                          ? editingId ? 'Save Changes' : 'Create Article'
                      : editingId ? 'Update Entry' : 'Save Entry'
              )}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={contentDetailsOpen}
        onClose={() => setContentDetailsOpen(false)}
        title={t('Article Details')}
      >
        {contentDetailsLoading ? (
          <p role="status" className="py-8 text-center text-sm text-navy-500">
            {t('Loading article details...')}
          </p>
        ) : contentDetailsError ? (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <p>{contentDetailsError}</p>
            <button
              type="button"
              onClick={() => openContentDetails(contentDetailsId)}
              className="mt-3 font-bold underline"
            >
              {t('Retry')}
            </button>
          </div>
        ) : contentDetails ? (
          <div className="space-y-5 text-sm">
            <div>
              <p className="font-bold text-navy-900">{contentDetails.title}</p>
              <p className="mt-1 text-xs text-navy-500">Slug: {contentDetails.slug}</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <p><span className="font-semibold">{t('Status')}:</span> {t(formatContentStatus(contentDetails.status))}</p>
              <p><span className="font-semibold">{t('Category')}:</span> {t(contentDetails.category || 'General')}</p>
              <p><span className="font-semibold">{t('Public figure or person (optional)').replace(/\s*\(optional\)/i, '')}:</span> {contentDetails.person_name || t('Not provided')}</p>
              <p><span className="font-semibold">{t('Author / Published').split(' / ')[0]}:</span> {contentDetails.author?.name || t('No linked user author')}</p>
              <p><span className="font-semibold">{t('Published')}:</span> {formatAdminDate(contentDetails.published_at, true, intlLocale)}</p>
              <p><span className="font-semibold">{t('Verified')}:</span> {formatAdminDate(contentDetails.reviewed_at, true, intlLocale)}</p>
              <p><span className="font-semibold">{t('Submitted At')}:</span> {formatAdminDate(contentDetails.created_at, true, intlLocale)}</p>
            </div>
            {contentDetails.image_url && <img src={contentDetails.image_url} alt="" className="max-h-72 w-full rounded-xl object-cover" />}
            <div>
              <h3 className="font-bold text-navy-900">{t('Excerpt')}</h3>
              <p className="mt-2 whitespace-pre-wrap rounded-xl bg-navy-50 p-4 text-navy-700">
                {contentDetails.excerpt || t('No excerpt provided.')}
              </p>
            </div>
            <div>
              <h3 className="font-bold text-navy-900">{t('Article body')}</h3>
              <p className="mt-2 whitespace-pre-wrap rounded-xl bg-navy-50 p-4 text-navy-700">
                {contentDetails.body || t('No article body provided.')}
              </p>
            </div>
            {contentDetails.source_links?.length > 0 && (
              <div>
                <h3 className="font-bold text-navy-900">{t('Sources and references')}</h3>
                <ul className="mt-2 list-inside list-disc space-y-1">
                  {contentDetails.source_links.map((source) => (
                    <li key={source}><a href={source} target="_blank" rel="noreferrer" className="break-all text-saffron-700 underline">{source}</a></li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : null}
      </Modal>

      <AdminReportForm
        isOpen={reportCreateOpen}
        onClose={() => setReportCreateOpen(false)}
        onSaved={() => {
          setReportRefresh((current) => current + 1);
          setPage(1);
          setReportNotice({
            type: 'success',
            message: t('Report created successfully.'),
          });
        }}
      />

      <Modal
        isOpen={reportDetailsOpen}
        onClose={() => setReportDetailsOpen(false)}
        title={t('Report Details')}
      ></Modal>

      <Modal
        isOpen={reportDetailsOpen}
        onClose={() => setReportDetailsOpen(false)}
        title={t('Report Details')}
      >
        {reportDetailsLoading ? (
          <p role="status" className="py-8 text-center text-sm text-navy-500">
            {t('Loading report details...')}
          </p>
        ) : reportDetailsError ? (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <p>{reportDetailsError}</p>
            <button
              type="button"
              onClick={() => openReportDetails(reportDetailsId)}
              className="mt-3 font-bold underline"
            >
              {t('Retry')}
            </button>
          </div>
        ) : reportDetails ? (
          <div className="space-y-5 text-sm">
            <div>
              <p className="font-bold text-navy-900">{reportDetails.title}</p>
              <p className="mt-1 text-navy-500">{reportDetails.description || t('No description provided.')}</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <p><span className="font-semibold">{t('Scope')}:</span> {t(reportDetails.scope)}</p>
              <p><span className="font-semibold">{t('Status')}:</span> {t(mapAdminPublishedRecord(reportDetails).status)}</p>
              <p><span className="font-semibold">{t('Published')}:</span> {formatAdminDate(reportDetails.published_at, true, intlLocale)}</p>
              <p><span className="font-semibold">{t('File attached:')}</span> {reportDetails.has_file ? t('Yes') : t('No')}</p>
            </div>
            <div>
              <h3 className="font-bold text-navy-900">{t('Methodology')}</h3>
              <p className="mt-2 whitespace-pre-wrap rounded-xl bg-navy-50 p-4 text-navy-700">
                {reportDetails.methodology || t('No methodology provided.')}
              </p>
            </div>
            <div>
              <h3 className="font-bold text-navy-900">{t('Data Sources')}</h3>
              <p className="mt-2 whitespace-pre-wrap rounded-xl bg-navy-50 p-4 text-navy-700">
                {reportDetails.data_sources || t('No data sources provided.')}
              </p>
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal
        isOpen={communityDetailsOpen}
        onClose={() => setCommunityDetailsOpen(false)}
        title={t('Community Details')}
      >
        {communityDetailsLoading ? (
          <p role="status" className="py-8 text-center text-sm text-navy-500">
            {t('Loading community details...')}
          </p>
        ) : communityDetailsError ? (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {communityDetailsError}
          </p>
        ) : communityDetails ? (
          <div className="space-y-5 text-sm">
            {(communityDetails.image_url || communityDetails.image) && (
              <img
                src={resolveMediaUrl(
                  /^(?:https?:\/\/|\/|data:|blob:)/i.test(
                    String(communityDetails.image_url || communityDetails.image)
                  )
                    ? (communityDetails.image_url || communityDetails.image)
                    : `/storage/${String(communityDetails.image).replace(/^\/+/, '')}`
                )}
                alt={communityDetails.name}
                className="h-44 w-full rounded-2xl border border-navy-100 object-cover"
              />
            )}
            <div>
              <p className="font-bold text-navy-900">{communityDetails.name}</p>
              <p className="mt-1 text-navy-500">{communityDetails.description || t('No description provided.')}</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <p><span className="font-semibold">{t('Category')}:</span> {t(communityDetails.category || 'General')}</p>
              <p><span className="font-semibold">{t('Status')}:</span> {t(communityDetails.status)}</p>
              <p><span className="font-semibold">{t('Members')}:</span> {communityDetails.members_count}</p>
              <p><span className="font-semibold">{t('Coordinators')}:</span> {communityDetails.coordinators_count}</p>
              <p><span className="font-semibold">{t('Featured')}:</span> {communityDetails.featured ? t('Yes') : t('No')}</p>
              <p><span className="font-semibold">Slug:</span> {communityDetails.slug}</p>
            </div>
            <div>
              <h3 className="font-bold text-navy-900">{t('Coordinators')}</h3>
              {communityDetails.coordinators?.length ? (
                <ul className="mt-2 divide-y divide-navy-100 rounded-xl border border-navy-100">
                  {communityDetails.coordinators.map((coordinator) => (
                    <li
                      key={coordinator.id}
                      className="flex items-center justify-between gap-3 px-4 py-3"
                    >
                      <div>
                        <p className="font-semibold text-navy-800">{coordinator.name || t('User unavailable')}</p>
                        {coordinator.email && <p className="mt-1 text-xs text-navy-500">{coordinator.email}</p>}
                      </div>
                      <span className={`rounded-full border px-2.5 py-1 text-[10px] font-bold ${coordinator.is_active ? getStatusStyle('Active') : getStatusStyle('Closed')}`}>
                        {coordinator.is_active ? t('Active') : t('Inactive')}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs text-navy-500">{t('No coordinators assigned.')}</p>
              )}
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal
        isOpen={issueDetailsOpen}
        onClose={() => setIssueDetailsOpen(false)}
        title={t('Issue Details')}
      >
        {issueDetailsLoading ? (
          <p role="status" className="py-8 text-center text-sm text-navy-500">
            {t('Loading issue details...')}
          </p>
        ) : issueDetailsError ? (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <p>{issueDetailsError}</p>
            <button
              type="button"
              onClick={() => openIssueDetails(issueDetailsId)}
              className="mt-3 font-bold underline"
            >
              {t('Retry')}
            </button>
          </div>
        ) : issueDetails ? (
          <div className="space-y-5 text-sm">
            <div>
              <p className="font-bold text-navy-900">{issueDetails.title}</p>
              <p className="mt-1 text-xs text-navy-500">
                {t('Tracking ID')}: {issueDetails.tracking_id}
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <p><span className="font-semibold">{t('Category')}:</span> {t(issueDetails.category)}</p>
              <p><span className="font-semibold">{t('Status')}:</span> {t(issueDetails.status)}</p>
              <p><span className="font-semibold">{t('Visibility')}:</span> {t(issueDetails.visibility)}</p>
              <p><span className="font-semibold">{t('Location:')}</span> {
                [issueDetails.district?.name, issueDetails.state?.name].filter(Boolean).join(', ') || t('Not provided')
              }</p>
              <p><span className="font-semibold">{t('Reported:')}</span> {
                formatAdminDate(issueDetails.created_at, true, intlLocale)
              }</p>
              <p><span className="font-semibold">{t('Suggestions:')}</span> {issueDetails.suggestions_count}</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <h3 className="font-bold text-navy-900">{t('Reporter')}</h3>
                <p className="mt-1 text-navy-600">{issueDetails.reporter?.name || t('Reporter unavailable')}</p>
                {issueDetails.reporter?.email && (
                  <p className="mt-1 text-xs text-navy-500">{issueDetails.reporter.email}</p>
                )}
              </div>
              <div>
                <h3 className="font-bold text-navy-900">{t('Reviewer')}</h3>
                <p className="mt-1 text-navy-600">{issueDetails.reviewer?.name || t('Not assigned')}</p>
                {issueDetails.reviewer?.email && (
                  <p className="mt-1 text-xs text-navy-500">{issueDetails.reviewer.email}</p>
                )}
              </div>
            </div>
            <div>
              <h3 className="font-bold text-navy-900">{t('Original description')}</h3>
              <p className="mt-2 whitespace-pre-wrap rounded-xl bg-navy-50 p-4 text-navy-700">
                {issueDetails.description}
              </p>
            </div>
            <div>
              <h3 className="font-bold text-navy-900">{t('Status history')}</h3>
              {issueDetails.updates?.length ? (
                <ol className="mt-2 space-y-3">
                  {issueDetails.updates.map((update) => (
                    <li key={update.id} className="rounded-xl border border-navy-100 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className={`rounded-full border px-2.5 py-1 text-[10px] font-bold ${getStatusStyle(update.status)}`}>
                          {t(update.status)}
                        </span>
                        <span className="text-xs text-navy-400">
                          {formatAdminDate(update.created_at, true, intlLocale)}
                        </span>
                      </div>
                      {update.note && <p className="mt-2 text-navy-700">{update.note}</p>}
                      {update.user?.name && (
                        <p className="mt-2 text-xs text-navy-500">{t('By {name}', { name: update.user.name })}</p>
                      )}
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-2 text-xs text-navy-500">{t('No status history recorded.')}</p>
              )}
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal
        isOpen={eventRegistrationsOpen}
        onClose={() => setEventRegistrationsOpen(false)}
        title={t('Event Registrations')}
      >
        <div className="space-y-4">
          <p className="text-sm text-navy-500">
            {t('Registered citizens across events within your assigned administration scope.')}
          </p>
          {eventRegistrationsLoading ? (
            <p role="status" className="py-8 text-center text-sm text-navy-500">{t('Loading registrations...')}</p>
          ) : eventRegistrationsError ? (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <p>{eventRegistrationsError}</p>
              <button type="button" onClick={openEventRegistrations} className="mt-3 font-bold underline">{t('Retry')}</button>
            </div>
          ) : eventRegistrations.length ? (
            <div className="max-h-[65vh] space-y-3 overflow-y-auto pr-1">
              {eventRegistrations.map((participant) => (
                <article key={`${participant.event_id}-${participant.id}`} className="rounded-xl border border-navy-100 p-4">
                  <p className="mb-2 text-sm font-bold text-navy-900">{participant.event_title}</p>
                  <div className="grid gap-1 text-xs text-navy-600 sm:grid-cols-2">
                    <p><span className="font-semibold">{t('Name')}:</span> {participant.full_name || t('Name unavailable')}</p>
                    <p><span className="font-semibold">{t('Email')}:</span> {participant.email || t('Email unavailable')}</p>
                    <p><span className="font-semibold">{t('Mobile')}:</span> {participant.mobile || t('Mobile unavailable')}</p>
                    <p><span className="font-semibold">{t('City')}:</span> {participant.city || '—'}</p>
                    {participant.notes && <p className="whitespace-pre-wrap sm:col-span-2"><span className="font-semibold">{t('Notes')}:</span> {participant.notes}</p>}
                    <p className="text-navy-400 sm:col-span-2">{participant.registered_at ? formatAdminDate(participant.registered_at, true, intlLocale) : ''}</p>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-navy-200 px-4 py-8 text-center text-sm text-navy-500">{t('No registrations found.')}</p>
          )}
        </div>
      </Modal>

      <Modal
        isOpen={eventDetailsOpen}
        onClose={() => setEventDetailsOpen(false)}
        title={t('Event Details')}
      >
        {eventDetailsLoading ? (
          <p role="status" className="py-8 text-center text-sm text-navy-500">
            {t('Loading event details...')}
          </p>
        ) : eventDetailsError ? (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <p>{eventDetailsError}</p>
            <button
              type="button"
              onClick={() => openEventDetails(eventDetailsId)}
              className="mt-3 font-bold underline"
            >
              {t('Retry')}
            </button>
          </div>
        ) : eventDetails ? (
          <div className="space-y-5 text-sm">
            <div>
              <p className="font-bold text-navy-900">{eventDetails.title}</p>
              <p className="mt-1 text-navy-500">{eventDetails.description || t('No description provided.')}</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <p><span className="font-semibold">{t('Status')}:</span> {t(mapAdminEvent(eventDetails).status)}</p>
              <p><span className="font-semibold">{t('Community')}:</span> {eventDetails.community?.name || t('Not associated')}</p>
              <p><span className="font-semibold">{t('Starts:')}</span> {formatAdminDate(eventDetails.starts_at, true, intlLocale)}</p>
              <p><span className="font-semibold">{t('Ends:')}</span> {formatAdminDate(eventDetails.ends_at, true, intlLocale)}</p>
              <p><span className="font-semibold">{t('Registrations:')}</span> {eventDetails.registrations_count}</p>
              <p><span className="font-semibold">{t('Created by:')}</span> {eventDetails.creator?.name || t('No linked user account')}</p>
            </div>
            {eventDetails.approval_status && eventDetails.approval_status !== 'not_required' && (
              <div className="rounded-xl border border-saffron-100 bg-saffron-50/60 p-4">
                <p className="font-semibold text-navy-900">
                  {t('Proposal review')}: {t(eventDetails.approval_status)}
                </p>
                {eventDetails.approval_feedback && (
                  <p className="mt-2 whitespace-pre-wrap text-sm text-navy-700">
                    {eventDetails.approval_feedback}
                  </p>
                )}
                {eventDetails.reviewer?.name && (
                  <p className="mt-2 text-xs text-navy-500">
                    {t('Reviewed by')} {eventDetails.reviewer.name}
                  </p>
                )}
              </div>
            )}
          </div>
        ) : null}
      </Modal>

      <Modal
        isOpen={userDetailsOpen}
        onClose={() => setUserDetailsOpen(false)}
        title={t('User Details')}
      >
        {userDetailsLoading ? (
          <p role="status" className="py-8 text-center text-sm text-navy-500">{t('Loading user details...')}</p>
        ) : userDetailsError ? (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {userDetailsError}
          </p>
        ) : userDetails ? (
          <div className="space-y-4 text-sm">
            <div>
              <p className="font-bold text-navy-900">{userDetails.name}</p>
              <p className="mt-1 text-navy-500">{userDetails.email}</p>
              <p className="mt-1 text-navy-500">{userDetails.mobile}</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <p><span className="font-semibold">{t('Role')}:</span> {t(userDetails.role?.name || 'No role')}</p>
              <p><span className="font-semibold">{t('Status')}:</span> {t(userDetails.account_status)}</p>
              <p><span className="font-semibold">{t('Location:')}</span> {
                [userDetails.profile?.city, userDetails.profile?.district, userDetails.profile?.state]
                  .filter(Boolean)
                  .join(', ') || t('Not provided')
              }</p>
              <p><span className="font-semibold">{t('Profession')}:</span> {userDetails.profile?.profession || t('Not provided')}</p>
              <p><span className="font-semibold">{t('Email verified:')}</span> {userDetails.email_verified_at || t('No')}</p>
              <p><span className="font-semibold">{t('Mobile verified:')}</span> {userDetails.mobile_verified_at || t('No')}</p>
              <p><span className="font-semibold">{t('Admin verified:')}</span> {userDetails.admin_verified_at || t('No')}</p>
              <p><span className="font-semibold">{t('Registered:')}</span> {userDetails.created_at || t('Unknown')}</p>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

function AdminAnnouncementManagement({ adminVerified }) {
  const { t } = useLanguage();
  const [communities, setCommunities] = useState([]);
  const [communityId, setCommunityId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!adminVerified) return undefined;

    let cancelled = false;
    getAdminCommunities({ per_page: 100 })
      .then((response) => {
        if (cancelled) return;
        const availableCommunities = response.data?.data || [];
        setCommunities(availableCommunities);
        setCommunityId((current) =>
          current && availableCommunities.some((community) => String(community.id) === current)
            ? current
            : String(availableCommunities[0]?.id || '')
        );
      })
      .catch((requestError) => {
        if (!cancelled) {
          setError(getApiErrorMessage(requestError, t));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [adminVerified]);

  if (!adminVerified) return null;

  return (
    <section>
      <div className="mb-7">
        <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-saffron-700">
          <span>{t('ADMINISTRATION')}</span>
          <ChevronRight size={13} />
          <span>{t('ANNOUNCEMENTS')}</span>
        </div>
        <h2 className="text-2xl font-extrabold tracking-tight text-navy-900 sm:text-3xl">
          {t('Announcement Management')}
        </h2>
        <p className="mt-2 text-sm text-navy-500">
          {t('Create and manage community announcements within your assigned scope.')}
        </p>
      </div>

      {loading ? (
        <p role="status" className="rounded-2xl border border-navy-100 bg-white p-8 text-center text-sm text-navy-500">
          {t('Loading your communities...')}
        </p>
      ) : error ? (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </p>
      ) : communities.length === 0 ? (
        <p className="rounded-2xl border border-navy-100 bg-white p-8 text-center text-sm text-navy-500">
          {t('No communities are available within your assigned scope.')}
        </p>
      ) : (
        <>
          <label className="mb-6 block max-w-xl">
            <span className="mb-2 block text-sm font-semibold text-navy-700">
              {t('Community')}
            </span>
            <select
              value={communityId}
              onChange={(event) => setCommunityId(event.target.value)}
              className="input-field"
            >
              {communities.map((community) => (
                <option key={community.id} value={community.id}>
                  {community.name}
                </option>
              ))}
            </select>
          </label>
          {communityId && (
            <CommunityAnnouncementManager
              key={communityId}
              communityId={communityId}
            />
          )}
        </>
      )}
    </section>
  );
}

function AdminAccountManagement({ currentAdmin }) {
  const { t } = useLanguage();
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [editing, setEditing] = useState(null);

  const [states, setStates] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [communities, setCommunities] = useState([]);

  const emptyForm = {
    name: '',
    mobile_number: '',
    email: '',
    username: '',
    role_id: '',
    state_id: '',
    district_id: '',
    community_id: '',
    password: '',
    password_confirmation: '',
  };

  const [form, setForm] = useState(emptyForm);
  const [roles, setRoles] = useState([]);

  const load = async () => {
    setLoading(true);
    setError('');

    try {
      const response = await getAdminAccounts({
        search: search.trim() || undefined,
        role_id: roleFilter || undefined,
        status: statusFilter || undefined,
      });

      setAccounts(response.data?.data || []);
      setRoles(response.data?.roles || []);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [search, roleFilter, statusFilter]);

  useEffect(() => {
    getStates()
      .then((response) =>
        setStates(response.data?.data || response.data || [])
      )
      .catch(() => {});

    getAdminCommunities({ per_page: 100 })
      .then((response) =>
        setCommunities(response.data?.data || [])
      )
      .catch(() => setCommunities([]));
  }, []);

  useEffect(() => {
    if (!form.state_id) {
      setDistricts([]);
      return;
    }

    getDistricts(form.state_id)
      .then((response) =>
        setDistricts(
          response.data?.districts || response.data?.data || []
        )
      )
      .catch(() => setDistricts([]));
  }, [form.state_id]);

  const selectedRole = roles.find(
    (role) => String(role.id) === String(form.role_id)
  );

  const requiresState = [
    'state-administrator',
    'district-administrator',
    'community-coordinator',
  ].includes(selectedRole?.slug);

  const requiresDistrict = [
    'district-administrator',
    'community-coordinator',
  ].includes(selectedRole?.slug);

  const requiresCommunity =
    selectedRole?.slug === 'community-coordinator';

  const submit = async (event) => {
    event.preventDefault();

    setSaving(true);
    setError('');
    setNotice('');

    try {
      const payload = {
        name: form.name.trim(),
        username: form.username.trim(),
        mobile_number: form.mobile_number.trim(),
        email: form.email.trim(),
        role_id: Number(form.role_id),
        state_id:
          requiresState && form.state_id
            ? Number(form.state_id)
            : null,
        district_id:
          requiresDistrict && form.district_id
            ? Number(form.district_id)
            : null,
        community_id:
          requiresCommunity && form.community_id
            ? Number(form.community_id)
            : null,
      };

      if (!editing) {
        payload.password = form.password;
        payload.password_confirmation = form.password_confirmation;
      }

      const response = editing
        ? await updateAdminAccount(editing.id, payload)
        : await createAdminAccount(payload);

      setNotice(
        t(response.data?.message ||
        (editing
          ? 'Administrator updated.'
          : 'Administrator created successfully.'))
      );

      setEditing(null);
      setForm(emptyForm);

      await load();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, t));
    } finally {
      setSaving(false);
    }
  };

  const edit = (account) => {
    if (String(account.id) === String(currentAdmin?.id)) {
      setError(t('You cannot edit your own administrator account here.'));
      return;
    }

    setEditing(account);

   setForm({
  ...emptyForm,
  name: account.name || '',
  username: account.username || '',
  mobile_number: account.mobile_number || '',
  email: account.email || '',
  role_id: account.role_id
    ? String(account.role_id)
    : '',
  state_id: account.state_id
    ? String(account.state_id)
    : '',
  district_id: account.district_id
    ? String(account.district_id)
    : '',
  community_id: account.community_id
    ? String(account.community_id)
    : '',
});
  };

  const changeStatus = async (account) => {
    setSaving(true);
    setError('');

    try {
      await updateAdminAccountStatus(
        account.id,
        account.status === 'active' ? 'inactive' : 'active'
      );

      setNotice(t('Administrator status updated.'));
      await load();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, t));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (account) => {
    if (String(account.id) === String(currentAdmin?.id)) {
      setError(t('You cannot delete your own administrator account.'));
      return;
    }

    if (account.role?.slug === 'super-admin') {
      setError(t('The primary Super Admin account cannot be deleted.'));
      return;
    }

    const confirmed = window.confirm(
      t('Are you sure you want to delete administrator "{name}" ({role})? Audit logs and platform records will be preserved.', {
        name: account.name,
        role: t(account.role?.name || account.role?.slug || 'Admin'),
      })
    );
    if (!confirmed) return;

    setSaving(true);
    setError('');
    setNotice('');

    try {
      const response = await deleteAdminAccount(account.id);
      if (editing && String(editing.id) === String(account.id)) {
        setEditing(null);
        setForm(emptyForm);
      }
      setNotice(t(response.data?.message || 'Administrator deleted successfully.'));
      await load();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, t));
    } finally {
      setSaving(false);
    }
  };

  const manageableRoleSlugs = new Set(roles.map((role) => role.slug));
  const visibleAccounts = accounts.filter(
    (account) => String(account.id) !== String(currentAdmin?.id)
  );

  return (
    <section>
      <div className="mb-6">
        <h2 className="text-2xl font-extrabold text-navy-900">
          {t('Administrator Management')}
        </h2>
        <p className="mt-2 text-sm text-navy-500">
          {t('Create and manage administrator accounts.')}
        </p>
      </div>

      {error && (
        <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {notice && (
        <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
          {notice}
        </p>
      )}

      <form
        onSubmit={submit}
        className="mb-6 grid gap-3 rounded-2xl border border-navy-100 bg-white p-5 md:grid-cols-2 xl:grid-cols-4"
      >
        <input
          required
          value={form.name}
          onChange={(e) =>
            setForm({ ...form, name: e.target.value })
          }
          placeholder={t('Full Name')}
          className="input-field"
        />

        <input
  required
  type="text"
  maxLength={100}
  autoComplete="username"
  value={form.username}
  onChange={(e) =>
    setForm({ ...form, username: e.target.value })
  }
  placeholder={t('Username')}
  className="input-field"
/>


        <input
          required
          type="tel"
          maxLength={20}
          value={form.mobile_number}
          onChange={(e) =>
            setForm({ ...form, mobile_number: e.target.value })
          }
          placeholder={t('Mobile Number')}
          className="input-field"
        />

        <input
          required
          type="email"
          value={form.email}
          onChange={(e) =>
            setForm({ ...form, email: e.target.value })
          }
          placeholder={t('Email')}
          className="input-field"
        />

        <select
          required
          value={form.role_id}
          onChange={(e) =>
            setForm({
              ...form,
              role_id: e.target.value,
              state_id: '',
              district_id: '',
              community_id: '',
            })
          }
          className="input-field"
        >
          <option value="">{t('Select Role')}</option>
          {roles.map((role) => (
            <option key={role.id} value={role.id}>
              {t(role.name)}
            </option>
          ))}
        </select>

        {!editing && (
          <>
            <input
              required
              type="password"
              minLength={8}
              autoComplete="new-password"
              value={form.password}
              onChange={(e) =>
                setForm({ ...form, password: e.target.value })
              }
              placeholder={t('Password (minimum 8 characters)')}
              className="input-field"
            />

            <input
              required
              type="password"
              minLength={8}
              autoComplete="new-password"
              value={form.password_confirmation}
              onChange={(e) =>
                setForm({
                  ...form,
                  password_confirmation: e.target.value,
                })
              }
              placeholder={t('Confirm Password')}
              className="input-field"
            />
          </>
        )}

        {requiresState && (
          <select
            required
            value={form.state_id}
            onChange={(e) =>
              setForm({
                ...form,
                state_id: e.target.value,
                district_id: '',
                community_id: '',
              })
            }
            className="input-field"
          >
            <option value="">{t('Select State')}</option>
            {states.map((state) => (
              <option key={state.id} value={state.id}>
                {state.name}
              </option>
            ))}
          </select>
        )}

        {requiresDistrict && (
          <select
            required
            value={form.district_id}
            onChange={(e) =>
              setForm({
                ...form,
                district_id: e.target.value,
                community_id: '',
              })
            }
            className="input-field"
          >
            <option value="">{t('Select District')}</option>
            {districts.map((district) => (
              <option key={district.id} value={district.id}>
                {district.name}
              </option>
            ))}
          </select>
        )}

        {requiresCommunity && (
          <select
            required
            value={form.community_id}
            onChange={(e) =>
              setForm({
                ...form,
                community_id: e.target.value,
              })
            }
            className="input-field"
          >
            <option value="">{t('Select Community')}</option>
            {communities.map((community) => (
              <option key={community.id} value={community.id}>
                {community.name}
              </option>
            ))}
          </select>
        )}

        <div className="flex gap-2">
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-navy-900 px-4 py-3 text-sm font-bold text-white disabled:opacity-60"
          >
            {saving
              ? t('Saving...')
              : editing
                ? t('Save Changes')
                : t('Create Administrator')}
          </button>

          {editing && (
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setForm(emptyForm);
                setError('');
                setNotice('');
              }}
              className="rounded-xl border border-navy-200 px-4 py-3 text-sm font-bold"
            >
              {t('Cancel')}
            </button>
          )}
        </div>
      </form>

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('Search administrators')}
          className="input-field"
        />

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="input-field"
        >
          <option value="">{t('All Roles')}</option>
          {roles.map((role) => (
            <option key={role.id} value={role.id}>
              {t(role.name)}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="input-field"
        >
          <option value="">{t('All Statuses')}</option>
          <option value="active">{t('Active')}</option>
          <option value="inactive">{t('Inactive')}</option>
        </select>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-navy-100 bg-white">
        {loading ? (
          <p className="p-6 text-sm text-navy-500">
            {t('Loading administrators...')}
          </p>
        ) : visibleAccounts.length === 0 ? (
          <p className="p-6 text-sm text-navy-400">
            {t('No administrators found.')}
          </p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-navy-100 bg-navy-50 text-xs uppercase text-navy-500">
              <tr>
                <th className="p-4">{t('Name / Contact')}</th>
                <th className="p-4">{t('Role')}</th>
                <th className="p-4">{t('Scope')}</th>
                <th className="p-4">{t('Status')}</th>
                <th className="p-4">{t('Actions')}</th>
              </tr>
            </thead>

            <tbody>
              {visibleAccounts.map((account) => {
                const canManageAccount =
                  account.role?.slug !== 'super-admin' &&
                  manageableRoleSlugs.has(account.role?.slug);

                return (
                <tr key={account.id} className="border-b border-navy-50">
                  <td className="p-4">
                    <p className="font-bold">{account.name}</p>
                    <p className="text-xs text-navy-500">
                      {account.email}
                    </p>
                    <p className="text-xs text-navy-400">
                      {account.mobile_number || t('No mobile number')}
                    </p>
                  </td>

                  <td className="p-4">
                    {t(account.role?.name || account.role?.slug)}
                  </td>

                  <td className="p-4">
                    {(() => {
                      const accountScope = formatAdminScope(account);
                      return (
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                            accountScope.assigned
                              ? 'bg-navy-50 text-navy-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {translateScopeLabel(accountScope.label, t)}
                        </span>
                      );
                    })()}
                  </td>

                  <td className="p-4">{t(account.status === 'active' ? 'Active' : account.status === 'inactive' ? 'Inactive' : account.status)}</td>

                  <td className="p-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        disabled={saving || !canManageAccount}
                        onClick={() => edit(account)}
                        className="text-xs font-bold text-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {t('Edit')}
                      </button>

                      <button
                        type="button"
                        disabled={saving || !canManageAccount}
                        onClick={() => changeStatus(account)}
                        className="text-xs font-bold text-amber-700 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {account.status === 'active'
                          ? t('Deactivate')
                          : t('Activate')}
                      </button>

                      {canManageAccount && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => remove(account)}
                          className="text-xs font-bold text-rose-700 hover:text-rose-800 disabled:opacity-40"
                        >
                          {t('Delete')}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}

function Overview({ dashboard, loading, error, onNavigate, adminIdentity }) {
  const statistics = dashboard?.statistics;
  const recentRegistrations = dashboard?.recent_registrations || [];
  const recentActivities = dashboard?.recent_activities || [];
  const inactiveUsers = statistics?.inactive_users;
  const resolvedIssues = statistics?.resolved_issues;

  const stats = [
    {
      label: 'Total Users',
      value: statistics?.total_users,
      icon: Users,
      color: 'bg-blue-50 text-blue-600',
      detail: 'Registered users',
    },
    {
      label: 'Active Users',
      value: statistics?.active_users,
      icon: Users,
      color: 'bg-emerald-50 text-emerald-600',
      detail: 'Currently active accounts',
    },
    {
      label: 'Inactive Users',
      value: statistics?.inactive_users,
      icon: Users,
      color: 'bg-amber-50 text-amber-600',
      detail: 'Inactive accounts',
    },
    {
      label: 'Verified Users',
      value: statistics?.verified_users,
      icon: CheckCircle2,
      color: 'bg-indigo-50 text-indigo-600',
      detail: 'Email verified',
    },
    {
      label: 'Communities',
      value: statistics?.total_communities,
      icon: LayoutDashboard,
      color: 'bg-violet-50 text-violet-600',
      detail: 'Total communities',
    },
    {
      label: 'Reported Issues',
      value: statistics?.total_issues,
      icon: ShieldCheck,
      color: 'bg-amber-50 text-amber-600',
      detail: 'Total issues reported',
    },
    {
      label: 'Resolved Issues',
      value: resolvedIssues,
      icon: CheckCircle2,
      color: 'bg-emerald-50 text-emerald-600',
      detail: 'Issues marked resolved',
    },
    {
      label: 'Total Events',
      value: statistics?.total_events,
      icon: CalendarDays,
      color: 'bg-rose-50 text-rose-600',
      detail: 'Total events',
    },
  ];

  const quickActions = [
    {
      title: 'Manage Users',
      description: 'Review members and verify accounts.',
      icon: Users,
      section: 'users',
      color: 'bg-blue-50 text-blue-600',
    },
    {
      title: 'Review Issues',
      description: 'Monitor and update reported issues.',
      icon: ShieldCheck,
      section: 'issues',
      color: 'bg-amber-50 text-amber-600',
    },
    {
      title: 'Manage Communities',
      description: 'Organize community records.',
      icon: LayoutDashboard,
      section: 'communities',
      color: 'bg-violet-50 text-violet-600',
    },
    {
      title: 'Manage Events',
      description: 'Manage upcoming community events.',
      icon: CalendarDays,
      section: 'events',
      color: 'bg-rose-50 text-rose-600',
    },
    {
      title: 'Manage Content',
      description: 'Review reports and leadership content.',
      icon: FileText,
      section: 'content',
      color: 'bg-emerald-50 text-emerald-600',
    },
    {
      title: 'View Analytics',
      description: 'Explore platform sample statistics.',
      icon: BarChart3,
      section: 'analytics',
      color: 'bg-indigo-50 text-indigo-600',
    },
  ];

  return (
    <section>
      {/* WELCOME HERO */}
      <div className="relative mb-7 overflow-hidden rounded-3xl bg-gradient-to-r from-[#101e3b] via-[#1d3157] to-[#304b73] p-6 text-white shadow-xl sm:p-9">
        <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full border-[35px] border-white/5" />
        <div className="pointer-events-none absolute -bottom-32 right-40 h-64 w-64 rounded-full bg-saffron-500/10 blur-3xl" />

        <div className="relative z-10 max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[2px] text-saffron-300">
            <Sparkles size={13} />
            Admin Dashboard
          </span>

          <h2 className="mt-5 text-2xl font-extrabold leading-tight sm:text-4xl">
            Welcome to JODO Admin
          </h2>

          <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/70 sm:text-base">
            Manage your communities, members, reported issues and events
            from one central workspace.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate('users')}
              className="inline-flex items-center gap-2 rounded-xl bg-saffron-500 px-5 py-3 text-sm font-bold text-navy-950 transition hover:bg-saffron-400"
            >
              Manage Users
              <ArrowUpRight size={16} />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="rounded-xl border border-white/20 bg-white/10 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/20"
            >
              View Analytics
            </button>
          </div>
        </div>
      </div>

      {/* STATISTICS */}
      <div className="mb-8">
        <div className="mb-5 flex items-end justify-between">
          <div>
            <h3 className="text-lg font-extrabold text-navy-900">
              Platform Overview
            </h3>
            <p className="mt-1 text-xs text-navy-400">
              Key statistics from the JODO database
            </p>
          </div>

          <span className="rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-emerald-700">
            Live Data
          </span>
        </div>

        {loading && (
          <p role="status" className="mb-4 text-sm text-navy-500">
            Loading dashboard data...
          </p>
        )}
        {error && (
          <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {stats.map(({ label, value, icon: Icon, color, detail }) => (
            <div
              key={label}
              className="group rounded-2xl border border-navy-100 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-lg"
            >
              <div className="flex items-center justify-between">
                <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${color}`}>
                  <Icon size={21} />
                </div>
                <ArrowUpRight
                  size={17}
                  className="text-navy-300 transition group-hover:text-saffron-600"
                />
              </div>

              <p className="mt-5 text-3xl font-extrabold text-navy-900">
                {value === undefined
                  ? loading ? '…' : '—'
                  : value.toLocaleString('en-IN')}
              </p>

              <p className="mt-1 text-sm font-bold text-navy-700">
                {label}
              </p>

              <p className="mt-1 text-[11px] text-navy-400">
                {detail}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* QUICK ACTIONS + ATTENTION */}
      <div className="grid gap-6 xl:grid-cols-[1.5fr_0.8fr]">

        <div>
          <div className="mb-5">
            <h3 className="text-lg font-extrabold text-navy-900">
              Quick Management
            </h3>
            <p className="mt-1 text-xs text-navy-400">
              Navigate to the sections you manage frequently.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {quickActions.map(
              ({ title, description, icon: Icon, section, color }) => (
                <button
                  key={section}
                  type="button"
                  onClick={() => onNavigate(section)}
                  className="group flex items-start gap-4 rounded-2xl border border-navy-100 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-saffron-200 hover:shadow-md"
                >
                  <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${color}`}>
                    <Icon size={21} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-navy-900">
                      {title}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-navy-400">
                      {description}
                    </p>
                  </div>

                  <ChevronRight
                    size={17}
                    className="mt-1 shrink-0 text-navy-300 transition group-hover:translate-x-1 group-hover:text-saffron-600"
                  />
                </button>
              )
            )}
          </div>
        </div>

        <div>
          <div className="mb-5">
            <h3 className="text-lg font-extrabold text-navy-900">
              Attention Required
            </h3>
            <p className="mt-1 text-xs text-navy-400">
              Records that may need attention.
            </p>
          </div>

          <div className="space-y-3 rounded-2xl border border-navy-100 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-3 rounded-xl bg-amber-50 p-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                <Users size={19} />
              </div>
              <div className="flex-1">
                <p className="text-sm font-bold text-navy-900">
                  Inactive Users
                </p>
                <p className="text-xs text-navy-500">
                  {inactiveUsers === undefined
                    ? loading ? 'Loading...' : 'Unavailable'
                    : `${inactiveUsers} inactive accounts`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('users')}
                className="text-xs font-bold text-amber-700"
              >
                View
              </button>
            </div>

            <div className="flex items-center gap-3 rounded-xl bg-emerald-50 p-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                <CheckCircle2 size={19} />
              </div>
              <div className="flex-1">
                <p className="text-sm font-bold text-navy-900">
                  Resolved Issues
                </p>
                <p className="text-xs text-navy-500">
                  {resolvedIssues === undefined
                    ? loading ? 'Loading...' : 'Unavailable'
                    : `${resolvedIssues} issues marked resolved`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('issues')}
                className="text-xs font-bold text-emerald-700"
              >
                View
              </button>
            </div>

            <div className="rounded-xl bg-navy-50 p-4">
              <div className="flex items-center gap-2 text-navy-700">
                <Activity size={17} />
                <p className="text-sm font-bold">Platform Activity</p>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-navy-500">
                {recentActivities.length} recorded activities are available.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <div className="rounded-2xl border border-navy-100 bg-white p-5 shadow-sm">
          <h3 className="font-extrabold text-navy-900">Recent Registrations</h3>
          <p className="mt-1 text-xs text-navy-400">Latest user accounts</p>
          {recentRegistrations.length === 0 ? (
            <p className="py-8 text-center text-sm text-navy-400">
              {loading ? 'Loading registrations...' : 'No registrations found.'}
            </p>
          ) : (
            <div className="mt-4 divide-y divide-navy-100">
              {recentRegistrations.map((user) => (
                <div key={user.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-navy-900">{user.name}</p>
                    <p className="truncate text-xs text-navy-400">
                      {user.email}{user.city ? ` · ${user.city}` : ''}
                    </p>
                  </div>
                  <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-bold ${getStatusStyle(user.status === 'active' ? 'Active' : 'Closed')}`}>
                    {user.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-navy-100 bg-white p-5 shadow-sm">
          <h3 className="font-extrabold text-navy-900">Recent Activities</h3>
          <p className="mt-1 text-xs text-navy-400">Latest recorded platform activity</p>
          {recentActivities.length === 0 ? (
            <p className="py-8 text-center text-sm text-navy-400">
              {loading ? 'Loading activity...' : 'No activity has been recorded yet.'}
            </p>
          ) : (
            <div className="mt-4 divide-y divide-navy-100">
              {recentActivities.map((activity) => (
                <div key={activity.id} className="py-3">
                  <p className="text-sm font-bold text-navy-900">{activity.action}</p>
                  <p className="mt-1 text-xs text-navy-400">
                    {[activity.actor_name, activity.entity_type, activity.created_at]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function Analytics() {
  const { t, intlLocale } = useLanguage();
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [group, setGroup] = useState('monthly');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    getAdminAnalytics({
      date_from: dateFrom || undefined,
      date_to: dateTo || undefined,
      group,
    }).then((response) => {
      if (!cancelled) setAnalytics(response.data?.data || null);
    }).catch((requestError) => {
      if (!cancelled) setError(getApiErrorMessage(requestError, t));
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => { cancelled = true; };
  }, [dateFrom, dateTo, group]);

  const statistics = analytics?.statistics || {};
  const trend = analytics?.trend || [];
  const trendMaximum = Math.max(1, ...trend.map((item) => item.count));
  const breakdownEntries = Object.entries(analytics?.breakdowns || {});

  return (
    <section>
      <div className="mb-7 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-bold text-saffron-700"><BarChart3 size={15} />{t('DATABASE ANALYTICS')}</div>
          <h2 className="text-2xl font-extrabold text-navy-900 sm:text-3xl">{t('Analytics & Reports')}</h2>
          <p className="mt-2 text-sm text-navy-500">{t('Role-scoped statistics calculated from live database records.')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} className="input-field" aria-label={t('Analytics start date')} />
          <input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} className="input-field" aria-label={t('Analytics end date')} />
          <select value={group} onChange={(event) => setGroup(event.target.value)} className="input-field" aria-label={t('Trend grouping')}>
            <option value="monthly">{t('Monthly')}</option>
            <option value="yearly">{t('Yearly')}</option>
          </select>
        </div>
      </div>

      {loading && <p role="status" className="mb-5 text-sm text-navy-500">{t('Loading analytics...')}</p>}
      {error && <p role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}

      {!loading && Object.keys(statistics).length === 0 && (
        <p className="mb-6 rounded-2xl border border-navy-100 bg-white p-6 text-center text-sm text-navy-400">{t('No analytics data available for this scope.')}</p>
      )}

      <div className="mb-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Object.entries(statistics).map(([key, value]) => (
          <div key={key} className="rounded-2xl border border-navy-100 bg-white p-5 shadow-sm">
            <p className="text-3xl font-extrabold text-navy-900">{Number(value).toLocaleString(intlLocale)}</p>
            <p className="mt-2 text-sm font-bold text-navy-600">{t(key.replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()))}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <div className="rounded-2xl border border-navy-100 bg-white p-6 shadow-sm">
          <h3 className="font-extrabold text-navy-900">{t(group === 'yearly' ? 'Yearly Trend' : 'Monthly Trend')}</h3>
          {trend.length === 0 ? <p className="py-8 text-center text-sm text-navy-400">{t('No trend records in the selected period.')}</p> : (
            <div className="mt-5 space-y-4">
              {trend.map((item) => (
                <div key={item.label}>
                  <div className="mb-2 flex justify-between text-sm"><span className="font-semibold text-navy-700">{item.label}</span><span className="font-bold">{item.count}</span></div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-navy-100"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${(item.count / trendMaximum) * 100}%` }} /></div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-navy-100 bg-white p-6 shadow-sm">
          <h3 className="font-extrabold text-navy-900">{t('Scope Breakdown')}</h3>
          {breakdownEntries.length === 0 ? <p className="py-8 text-center text-sm text-navy-400">{t('No scope breakdowns available.')}</p> : breakdownEntries.map(([name, rows]) => (
            <div key={name} className="mt-5">
              <p className="mb-3 text-xs font-bold uppercase tracking-wide text-navy-400">{t(name)}</p>
              {rows.length === 0 ? <p className="text-sm text-navy-400">{t('No records.')}</p> : rows.map((row) => (
                <div key={row.label} className="flex justify-between border-b border-navy-50 py-2 text-sm"><span className="font-semibold text-navy-700">{t(row.label)}</span><span className="text-navy-500">{Object.entries(row).filter(([key]) => key !== 'label').map(([key, value]) => `${key}: ${value}`).join(' | ')}</span></div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}


function AdminSettings() {
  const { t } = useLanguage();
  const { updateBranding } = useBranding();
  const logoInputRef = useRef(null);
  const [platformName, setPlatformName] = useState('JODO');
  const [platformDescription, setPlatformDescription] = useState('');
  const [adminEmail, setAdminEmail] = useState('admin@jodo.in');
  const [supportEmail, setSupportEmail] = useState('');
  const [supportContact, setSupportContact] = useState('');
  const [logoUrl, setLogoUrl] = useState(null);
  const [logoUploading, setLogoUploading] = useState(false);
  const [logoMessage, setLogoMessage] = useState('');
  const [logoError, setLogoError] = useState('');
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [userNotifications, setUserNotifications] = useState(true);
  const [newUserNotifications, setNewUserNotifications] = useState(true);
  const [issueNotifications, setIssueNotifications] = useState(true);
  const [eventNotifications, setEventNotifications] = useState(true);
  const [announcementNotifications, setAnnouncementNotifications] = useState(true);
  const [adminActivityNotifications, setAdminActivityNotifications] = useState(true);
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [allowCitizenRegistration, setAllowCitizenRegistration] = useState(true);
  const [allowCommunityCreation, setAllowCommunityCreation] = useState(true);
  const [allowEventCreation, setAllowEventCreation] = useState(true);
  const [paidCommunityJoiningEnabled, setPaidCommunityJoiningEnabled] = useState(true);
  const [otpExpiry, setOtpExpiry] = useState(5);
  const [otpResendLimit, setOtpResendLimit] = useState(5);
  const [loginAttemptLimit, setLoginAttemptLimit] = useState(5);
  const [approverRoles, setApproverRoles] = useState(['super-admin']);
  const [approverRoleOptions, setApproverRoleOptions] = useState([]);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    getSystemSettings()
      .then((response) => {
        if (cancelled) return;
        const settings = response.data?.settings;
        setApproverRoleOptions(response.data?.approver_role_options || []);
        if (settings) {
          setPlatformName(settings.platform_name || 'JODO');
          setPlatformDescription(settings.platform_description || '');
          setAdminEmail(settings.administrator_email || '');
          setSupportEmail(settings.support_email || '');
          setSupportContact(settings.support_contact || '');
          setLogoUrl(settings.logo_url || null);
          setEmailNotifications(Boolean(settings.email_notifications));
          setUserNotifications(Boolean(settings.user_notifications));
          setNewUserNotifications(Boolean(settings.new_user_registration_notifications));
          setIssueNotifications(Boolean(settings.issue_update_notifications));
          setEventNotifications(Boolean(settings.event_notifications));
          setAnnouncementNotifications(Boolean(settings.community_announcements_notifications));
          setAdminActivityNotifications(Boolean(settings.admin_activity_notifications));
          setMaintenanceMode(Boolean(settings.maintenance_mode));
          setAllowCitizenRegistration(Boolean(settings.allow_citizen_registration));
          setAllowCommunityCreation(Boolean(settings.allow_community_creation));
          setAllowEventCreation(Boolean(settings.allow_event_creation));
          setPaidCommunityJoiningEnabled(Boolean(settings.paid_community_joining_enabled));
          setOtpExpiry(settings.otp_expiry_minutes || 5);
          setOtpResendLimit(settings.otp_resend_limit || 5);
          setLoginAttemptLimit(settings.login_attempt_limit || 5);
          setApproverRoles(settings.content_approver_role_slugs || ['super-admin']);
        }
      })
      .catch((requestError) => {
        if (!cancelled) setError(getApiErrorMessage(requestError));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  const updateSetting = (setter, value) => {
    setter(value);
    setSaved(false);
  };

  const handleSave = async (event) => {
    event.preventDefault();

        const contactDigits = supportContact.replace(/\D/g, '');

    if (supportContact && !/^\d{10}$/.test(contactDigits)) {
      setError('Please enter a valid 10-digit contact number.');
      return;
    }
    setError('');
    try {
      await updateSystemSettings({
        platform_name: platformName,
        platform_description: platformDescription || null,
        administrator_email: adminEmail || null,
        support_email: supportEmail || null,
        support_contact: supportContact || null,
        email_notifications: emailNotifications,
        user_notifications: userNotifications,
        new_user_registration_notifications: newUserNotifications,
        issue_update_notifications: issueNotifications,
        event_notifications: eventNotifications,
        community_announcements_notifications: announcementNotifications,
        admin_activity_notifications: adminActivityNotifications,
        maintenance_mode: maintenanceMode,
        allow_citizen_registration: allowCitizenRegistration,
        allow_community_creation: allowCommunityCreation,
        allow_event_creation: allowEventCreation,
        paid_community_joining_enabled: paidCommunityJoiningEnabled,
        otp_expiry_minutes: Number(otpExpiry),
        otp_resend_limit: Number(otpResendLimit),
        login_attempt_limit: Number(loginAttemptLimit),
        content_approver_role_slugs: approverRoles,
      });
      const brandingDetail = { platform_name: platformName || 'JODO', logo_url: logoUrl };
      updateBranding(brandingDetail);
      window.dispatchEvent(new CustomEvent('jodo:branding-updated', { detail: brandingDetail }));
      setSaved(true);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    }
  };

  const handleLogoFileChange = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setLogoError('');
    setLogoMessage('');

    const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    const allowedExt = /\.(png|jpe?g|webp)$/i.test(file.name || '');
    if ((!allowedTypes.includes(file.type) && !allowedExt) || file.size > 5 * 1024 * 1024) {
      setLogoError(t('Logo file must be PNG, JPG, JPEG, or WEBP under 5 MB.'));
      if (logoInputRef.current) logoInputRef.current.value = '';
      return;
    }

    setLogoUploading(true);
    try {
      const response = await uploadAdminLogo(file);
      const nextUrl = response.data?.settings?.logo_url ?? response.data?.logo_url ?? null;
      const nextPlatformName = response.data?.settings?.platform_name || platformName || 'JODO';
      setLogoUrl(nextUrl);
      const detail = { platform_name: nextPlatformName, logo_url: nextUrl };
      updateBranding(detail);
      window.dispatchEvent(new CustomEvent('jodo:branding-updated', { detail }));
      setLogoMessage(t('Website logo updated successfully.'));
    } catch (requestError) {
      setLogoError(getApiErrorMessage(requestError));
    } finally {
      setLogoUploading(false);
      if (logoInputRef.current) logoInputRef.current.value = '';
    }
  };

  const handleResetLogo = async () => {
    setLogoError('');
    setLogoMessage('');
    setLogoUploading(true);
    try {
      const response = await resetAdminLogo();
      const nextPlatformName = response.data?.settings?.platform_name || platformName || 'JODO';
      setLogoUrl(null);
      const detail = { platform_name: nextPlatformName, logo_url: null };
      updateBranding(detail);
      window.dispatchEvent(new CustomEvent('jodo:branding-updated', { detail }));
      setLogoMessage(t('Default website logo restored.'));
    } catch (requestError) {
      setLogoError(getApiErrorMessage(requestError));
    } finally {
      setLogoUploading(false);
    }
  };

  return (
    <section>
      <div className="mb-7">
        <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-saffron-700">
          <span>ADMINISTRATION</span>
          <ChevronRight size={13} />
          <span>SETTINGS</span>
        </div>
        <h2 className="text-2xl font-extrabold tracking-tight text-navy-900 sm:text-3xl">
          Platform Settings
        </h2>
        <p className="mt-2 text-sm text-navy-500">
          Manage platform information, notifications and administrative preferences.
        </p>
      </div>

      {saved && (
        <div role="status" className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
          Settings saved successfully.
        </div>
      )}
      {error && (
        <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        <div className="rounded-2xl border border-navy-100 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-6 flex items-center gap-3">
            <div className="rounded-xl bg-blue-50 p-3 text-blue-600"><LayoutDashboard size={21} /></div>
            <div><h3 className="font-extrabold text-navy-900">General Settings</h3><p className="mt-1 text-xs text-navy-400">Basic platform information</p></div>
          </div>
          <div className="grid gap-5 md:grid-cols-2">
            <label className="block text-sm font-semibold text-navy-700">
              Platform Name
              <input value={platformName} onChange={(event) => updateSetting(setPlatformName, event.target.value)} className="input-field mt-2" placeholder="Enter platform name" />
            </label>
            <label className="block text-sm font-semibold text-navy-700">
              Administrator Email
              <input type="email" value={adminEmail} onChange={(event) => updateSetting(setAdminEmail, event.target.value)} className="input-field mt-2" placeholder="admin@example.com" />
            </label>
            <label className="block text-sm font-semibold text-navy-700 md:col-span-2">
              Platform Description
              <textarea value={platformDescription} onChange={(event) => updateSetting(setPlatformDescription, event.target.value)} className="input-field mt-2 min-h-24" placeholder="Describe JODO" />
            </label>
            <label className="block text-sm font-semibold text-navy-700">
              Support Email
              <input type="email" value={supportEmail} onChange={(event) => updateSetting(setSupportEmail, event.target.value)} className="input-field mt-2" placeholder="support@example.com" />
            </label>
            <label className="block text-sm font-semibold text-navy-700">
              {t('Support Contact')}

              <input
  type="tel"
  value={supportContact}
  onChange={(event) => {
    const value = event.target.value;
    if (/^\d{0,10}$/.test(value)) {
      updateSetting(setSupportContact, value);
    }
  }}
  maxLength={10}
  inputMode="numeric"
  pattern="[0-9]{10}"
  className="input-field mt-2"
  placeholder="Enter 10-digit mobile number"
/>
            </label>
          </div>

          <div className="mt-6 border-t border-navy-100 pt-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-navy-200 bg-navy-50 p-1.5">
                  {logoUrl ? (
                    <img
                      src={resolveMediaUrl(logoUrl)}
                      alt={platformName || 'JODO'}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-navy-900 text-lg font-black text-white">
                      J<span className="text-saffron-400">O</span>
                    </div>
                  )}
                </div>
                <div>
                  <h4 className="text-sm font-bold text-navy-900">{t('Website Logo')}</h4>
                  <p className="mt-0.5 text-xs text-navy-500">
                    {t('Upload or replace the JODO logo shown across the website, authentication pages, and admin console (PNG, JPG, or WEBP, max 5 MB).')}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-navy-700">
                    {logoUrl ? t('Custom uploaded logo active') : t('Using built-in JODO brand logo')}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
                  onChange={handleLogoFileChange}
                  className="hidden"
                  id="admin-website-logo-upload"
                />
                <label
                  htmlFor="admin-website-logo-upload"
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-xl bg-navy-900 px-4 py-2 text-xs font-bold text-white transition hover:bg-navy-800 ${
                    logoUploading ? 'pointer-events-none opacity-60' : ''
                  }`}
                >
                  {logoUploading ? t('Uploading Logo...') : t('Upload New Logo')}
                </label>
                {logoUrl && (
                  <button
                    type="button"
                    disabled={logoUploading}
                    onClick={handleResetLogo}
                    className="rounded-xl border border-navy-200 bg-white px-3.5 py-2 text-xs font-bold text-navy-700 transition hover:bg-navy-50 disabled:opacity-60"
                  >
                    {t('Restore Default Logo')}
                  </button>
                )}
              </div>
            </div>
            {logoMessage && (
              <p role="status" className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                {logoMessage}
              </p>
            )}
            {logoError && (
              <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                {logoError}
              </p>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-navy-100 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-6 flex items-center gap-3">
            <div className="rounded-xl bg-amber-50 p-3 text-amber-600"><Bell size={21} /></div>
            <div><h3 className="font-extrabold text-navy-900">{t('Notification Settings')}</h3><p className="mt-1 text-xs text-navy-400">{t('Choose which demo notifications are enabled')}</p></div>
          </div>
          <div className="space-y-5">
            <label className="flex cursor-pointer items-center justify-between gap-4">
              <span><span className="block text-sm font-bold text-navy-800">{t('Email Notifications')}</span><span className="mt-1 block text-xs text-navy-400">{t('Enable email notification preference')}</span></span>
              <input type="checkbox" checked={emailNotifications} onChange={(event) => updateSetting(setEmailNotifications, event.target.checked)} className="h-5 w-5 accent-blue-600" />
            </label>
            <div className="border-t border-navy-100" />
            <label className="flex cursor-pointer items-center justify-between gap-4">
              <span><span className="block text-sm font-bold text-navy-800">{t('User Activity Notifications')}</span><span className="mt-1 block text-xs text-navy-400">{t('Receive alerts for user activity')}</span></span>
              <input type="checkbox" checked={userNotifications} onChange={(event) => updateSetting(setUserNotifications, event.target.checked)} className="h-5 w-5 accent-blue-600" />
            </label>
            {[
              ['New User Registration', newUserNotifications, setNewUserNotifications],
              ['Issue Updates', issueNotifications, setIssueNotifications],
              ['Event Notifications', eventNotifications, setEventNotifications],
              ['Community Announcements', announcementNotifications, setAnnouncementNotifications],
              ['Admin Activity', adminActivityNotifications, setAdminActivityNotifications],
            ].map(([label, checked, setter]) => (
              <label key={label} className="flex cursor-pointer items-center justify-between gap-4 border-t border-navy-100 pt-4">
                <span className="block text-sm font-bold text-navy-800">{t(label)}</span>
                <input type="checkbox" checked={checked} onChange={(event) => updateSetting(setter, event.target.checked)} className="h-5 w-5 accent-blue-600" />
              </label>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-navy-100 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-6 flex items-center gap-3">
            <div className="rounded-xl bg-emerald-50 p-3 text-emerald-600"><ShieldCheck size={21} /></div>
            <div><h3 className="font-extrabold text-navy-900">{t('Security & Maintenance')}</h3><p className="mt-1 text-xs text-navy-400">{t('Platform availability preference')}</p></div>
          </div>
          <label className="flex cursor-pointer items-center justify-between gap-4">
            <span><span className="block text-sm font-bold text-navy-800">{t('Maintenance Mode')}</span><span className="mt-1 block text-xs text-navy-400">{t('Restrict normal citizen APIs while preserving admin and authentication access')}</span></span>
            <input type="checkbox" checked={maintenanceMode} onChange={(event) => updateSetting(setMaintenanceMode, event.target.checked)} className="h-5 w-5 accent-blue-600" />
          </label>
          <div className="mt-5 grid gap-4 border-t border-navy-100 pt-5 md:grid-cols-3">
            <label className="flex items-center justify-between gap-3 text-sm font-bold text-navy-800">
              {t('Allow Citizen Registration')}
              <input type="checkbox" checked={allowCitizenRegistration} onChange={(event) => updateSetting(setAllowCitizenRegistration, event.target.checked)} className="h-5 w-5 accent-blue-600" />
            </label>
            <label className="flex items-center justify-between gap-3 text-sm font-bold text-navy-800">
              {t('Allow Community Creation')}
              <input type="checkbox" checked={allowCommunityCreation} onChange={(event) => updateSetting(setAllowCommunityCreation, event.target.checked)} className="h-5 w-5 accent-blue-600" />
            </label>
            <label className="flex items-center justify-between gap-3 text-sm font-bold text-navy-800">
              {t('Allow Event Creation')}
              <input type="checkbox" checked={allowEventCreation} onChange={(event) => updateSetting(setAllowEventCreation, event.target.checked)} className="h-5 w-5 accent-blue-600" />
            </label>
            <label className="flex items-center justify-between gap-3 text-sm font-bold text-navy-800">
              {t('Enable Paid Community Joining')}
              <input type="checkbox" checked={paidCommunityJoiningEnabled} onChange={(event) => updateSetting(setPaidCommunityJoiningEnabled, event.target.checked)} className="h-5 w-5 accent-blue-600" />
            </label>
          </div>
          <div className="mt-5 grid gap-4 border-t border-navy-100 pt-5 md:grid-cols-3">
            <label className="text-sm font-semibold text-navy-700">{t('OTP Expiry (minutes)')}<input type="number" min="1" max="60" value={otpExpiry} onChange={(event) => updateSetting(setOtpExpiry, event.target.value)} className="input-field mt-2" /></label>
            <label className="text-sm font-semibold text-navy-700">{t('OTP Resend Limit')}<input type="number" min="1" max="20" value={otpResendLimit} onChange={(event) => updateSetting(setOtpResendLimit, event.target.value)} className="input-field mt-2" /></label>
            <label className="text-sm font-semibold text-navy-700">{t('Login Attempt Limit')}<input type="number" min="1" max="20" value={loginAttemptLimit} onChange={(event) => updateSetting(setLoginAttemptLimit, event.target.value)} className="input-field mt-2" /></label>
          </div>
        </div>

        <div className="rounded-2xl border border-navy-100 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-5">
            <h3 className="font-extrabold text-navy-900">{t('Content Approval Roles')}</h3>
            <p className="mt-1 text-xs text-navy-400">
              {t('Selected roles can approve, reject, and publish citizen submissions. Reviewers retain their review access.')}
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {approverRoleOptions.map((role) => (
              <label key={role.slug} className="flex items-center gap-3 rounded-xl border border-navy-100 p-3 text-sm font-semibold text-navy-700">
                <input
                  type="checkbox"
                  checked={approverRoles.includes(role.slug)}
                  disabled={role.slug === 'super-admin'}
                  onChange={(event) => {
                    setApproverRoles((current) => event.target.checked
                      ? [...new Set([...current, role.slug])]
                      : current.filter((slug) => slug !== role.slug));
                    setSaved(false);
                  }}
                  className="h-4 w-4 accent-blue-600"
                />
                {t(role.name)}
              </label>
            ))}
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-6 py-3 text-sm font-bold text-white shadow-lg transition hover:bg-navy-800">
            <CheckCircle2 size={17} /> {t('Save Settings')}
          </button>
        </div>
      </form>

    </section>
  );
}

function AdminAccountSettings() {
  const { t } = useLanguage();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSaved(false);
    if (newPassword !== confirmation) {
      setError(t('The new password confirmation does not match.'));
      return;
    }

    setSaving(true);
    try {
      const response = await changeAdminPassword(currentPassword, newPassword);
      setSaved(true);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmation('');
      if (response.data?.message) setError('');
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, t));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="mx-auto max-w-3xl">
      <div className="mb-7">
        <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-saffron-700">
          <span>{t('ACCOUNT')}</span>
          <ChevronRight size={13} />
          <span>{t('SETTINGS')}</span>
        </div>
        <h2 className="text-2xl font-extrabold tracking-tight text-navy-900 sm:text-3xl">
          {t('Account Settings')}
        </h2>
        <p className="mt-2 text-sm text-navy-500">
          {t('Change your own administrator password. Platform settings remain separate.')}
        </p>
      </div>

      {saved && (
        <p role="status" className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
          {t('Password changed successfully.')}
        </p>
      )}
      {error && (
        <p role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          {error}
        </p>
      )}

      <form onSubmit={handleSubmit} className="space-y-5 rounded-2xl border border-navy-100 bg-white p-5 shadow-sm sm:p-6">
        <label className="block text-sm font-semibold text-navy-700">
          {t('Current password')}
          <input
            type="password"
            autoComplete="current-password"
            required
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            className="input-field mt-2"
          />
        </label>
        <label className="block text-sm font-semibold text-navy-700">
          {t('New password')}
          <input
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            className="input-field mt-2"
          />
        </label>
        <label className="block text-sm font-semibold text-navy-700">
          {t('Confirm new password')}
          <input
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            className="input-field mt-2"
          />
        </label>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-6 py-3 text-sm font-bold text-white shadow-lg transition hover:bg-navy-800 disabled:cursor-wait disabled:opacity-60"
          >
            <KeyRound size={17} /> {saving ? t('Saving…') : t('Change Password')}
          </button>
        </div>
      </form>
    </section>
  );
}

const websitePageFields = {
  home: [
    ['hero_badge', 'Hero badge', 'text', 'Hero Section'],
    ['hero_title', 'Hero title', 'text', 'Hero Section'],
    ['hero_hindi_description', 'Hero supporting description', 'textarea', 'Hero Section'],
    ['hero_description', 'Hero description', 'textarea', 'Hero Section'],
    ['background_image', 'Hero background image path or URL', 'image', 'Hero Section'],
    ['primary_button_text', 'Primary button text', 'text', 'Hero Section'],
    ['primary_button_link', 'Primary button link', 'text', 'Hero Section'],
    ['secondary_button_text', 'Secondary button text', 'text', 'Hero Section'],
    ['secondary_button_link', 'Secondary button link', 'text', 'Hero Section'],
    ['hero_voice_button_text', 'Hero voice button text', 'text', 'Hero Section'],
    ['hero_voice_button_link', 'Hero voice button link', 'text', 'Hero Section'],
    ['hero_stats', 'Hero statistics (use "auto" for live platform count)', 'json', 'Hero Section'],
    ['hero_stats_note', 'Hero statistics footnote', 'text', 'Hero Section'],
    ['desk_badge', 'Citizen desk badge', 'text', 'Citizen Desk Card'],
    ['desk_title', 'Citizen desk title', 'text', 'Citizen Desk Card'],
    ['desk_description', 'Citizen desk description', 'textarea', 'Citizen Desk Card'],
    ['desk_items', 'Citizen desk rows (use "auto" for live counts)', 'json', 'Citizen Desk Card'],
    ['desk_button_text', 'Citizen desk link text', 'text', 'Citizen Desk Card'],
    ['desk_button_link', 'Citizen desk link path', 'text', 'Citizen Desk Card'],
    ['about_badge', 'About section badge', 'text', 'About JODO Section'],
    ['about_image', 'About section image path or URL', 'image', 'About JODO Section'],
    ['about_image_title', 'About image caption title', 'text', 'About JODO Section'],
    ['about_image_subtitle', 'About image caption subtitle', 'text', 'About JODO Section'],
    ['about_heading', 'About section heading', 'text', 'About JODO Section'],
    ['about_subtitle', 'About section subtitle', 'text', 'About JODO Section'],
    ['about_description', 'About section description', 'textarea', 'About JODO Section'],
    ['about_detail', 'About section supporting copy', 'textarea', 'About JODO Section'],
    ['about_button_text', 'About button text', 'text', 'About JODO Section'],
    ['about_button_link', 'About button link', 'text', 'About JODO Section'],
    ['about_highlights', 'About highlight cards', 'json', 'About JODO Section'],
    ['how_badge', 'How it works badge', 'text', 'How It Works Section'],
    ['how_heading', 'How it works heading', 'text', 'How It Works Section'],
    ['how_description', 'How it works description', 'textarea', 'How It Works Section'],
    ['how_button_text', 'How it works button text', 'text', 'How It Works Section'],
    ['how_button_link', 'How it works button link', 'text', 'How It Works Section'],
    ['how_steps', 'How it works step cards', 'json', 'How It Works Section'],
    ['communities_badge', 'Communities section badge', 'text', 'Communities Showcase'],
    ['communities_heading', 'Communities section heading', 'text', 'Communities Showcase'],
    ['communities_description', 'Communities section description', 'textarea', 'Communities Showcase'],
    ['communities_button_text', 'Communities button text', 'text', 'Communities Showcase'],
    ['communities_button_link', 'Communities button link', 'text', 'Communities Showcase'],
    ['community_showcase', 'Community showcase cards', 'json', 'Communities Showcase'],
    ['voice_badge', 'People’s Voice badge', 'text', "People's Voice Section"],
    ['voice_heading', 'People’s Voice section heading', 'text', "People's Voice Section"],
    ['voice_description', 'People’s Voice section description', 'textarea', "People's Voice Section"],
    ['voice_button_text', 'People’s Voice section button text', 'text', "People's Voice Section"],
    ['voice_button_link', 'People’s Voice section button link', 'text', "People's Voice Section"],
    ['voice_stats', 'People’s Voice statistics (use "auto" for live counts)', 'json', "People's Voice Section"],
    ['voice_cta_title', 'People’s Voice callout title', 'text', "People's Voice Section"],
    ['voice_cta_description', 'People’s Voice callout description', 'textarea', "People's Voice Section"],
    ['voice_cta_button_text', 'People’s Voice callout button text', 'text', "People's Voice Section"],
    ['voice_cta_button_link', 'People’s Voice callout button link', 'text', "People's Voice Section"],
    ['network_badge', 'India network badge', 'text', 'India Network Section'],
    ['network_heading', 'India network section heading', 'text', 'India Network Section'],
    ['network_description', 'India network section description', 'textarea', 'India Network Section'],
    ['network_stats', 'India network statistics (use "auto" for live counts)', 'json', 'India Network Section'],
    ['network_stats_note', 'India network statistics footnote', 'text', 'India Network Section'],
    ['network_button_text', 'India network button text', 'text', 'India Network Section'],
    ['network_button_link', 'India network button link', 'text', 'India Network Section'],
    ['network_image', 'India network image path or URL', 'image', 'India Network Section'],
    ['events_badge', 'Events section badge', 'text', 'Events Section'],
    ['events_heading', 'Events section heading', 'text', 'Events Section'],
    ['events_description', 'Events section description', 'textarea', 'Events Section'],
    ['events_button_text', 'Events button text', 'text', 'Events Section'],
    ['events_button_link', 'Events button link', 'text', 'Events Section'],
    ['event_images', 'Fallback event card images', 'json', 'Events Section'],
    ['reports_badge', 'Reports section badge', 'text', 'Reports Section'],
    ['reports_heading', 'Reports section heading', 'text', 'Reports Section'],
    ['reports_description', 'Reports section description', 'textarea', 'Reports Section'],
    ['reports_button_text', 'Reports button text', 'text', 'Reports Section'],
    ['reports_button_link', 'Reports button link', 'text', 'Reports Section'],
    ['reports_stats', 'Reports statistics (use "auto" for live counts)', 'json', 'Reports Section'],
    ['join_icon', 'Join section icon or flag emoji', 'text', 'Join Movement CTA'],
    ['join_title', 'Join section title', 'text', 'Join Movement CTA'],
    ['join_heading', 'Join section heading', 'text', 'Join Movement CTA'],
    ['join_description', 'Join section description', 'textarea', 'Join Movement CTA'],
    ['join_hindi_description', 'Join section supporting description', 'textarea', 'Join Movement CTA'],
    ['join_primary_button_text', 'Join section primary button text', 'text', 'Join Movement CTA'],
    ['join_primary_button_link', 'Join section primary button link', 'text', 'Join Movement CTA'],
    ['join_secondary_button_text', 'Join section secondary button text', 'text', 'Join Movement CTA'],
    ['join_secondary_button_link', 'Join section secondary button link', 'text', 'Join Movement CTA'],
  ],
  about: [
    ['hero_badge', 'Hero badge', 'text', 'Hero Section'],
    ['hero_title', 'Hero title', 'text', 'Hero Section'],
    ['hero_description', 'Hero description', 'textarea', 'Hero Section'],
    ['hero_image', 'Hero image path or URL', 'image', 'Hero Section'],
    ['hero_primary_button_text', 'Hero primary button text', 'text', 'Hero Section'],
    ['hero_primary_button_link', 'Hero primary button link', 'text', 'Hero Section'],
    ['hero_secondary_button_text', 'Hero secondary button text', 'text', 'Hero Section'],
    ['hero_secondary_button_link', 'Hero secondary button link', 'text', 'Hero Section'],
    ['overview_badge', 'Overview badge', 'text', 'Overview & Meaning'],
    ['overview_title', 'Overview title', 'text', 'Overview & Meaning'],
    ['overview_description', 'Overview description', 'textarea', 'Overview & Meaning'],
    ['overview_extra_description', 'Overview additional description', 'textarea', 'Overview & Meaning'],
    ['meaning_title', 'Meaning section title', 'text', 'Overview & Meaning'],
    ['meaning_description', 'Meaning section description', 'textarea', 'Overview & Meaning'],
    ['meaning_items', 'Meaning cards', 'json', 'Overview & Meaning'],
    ['direction_badge', 'Vision and mission section badge', 'text', 'Vision, Mission & Values'],
    ['direction_heading', 'Vision and mission section heading', 'text', 'Vision, Mission & Values'],
    ['direction_description', 'Vision and mission section description', 'textarea', 'Vision, Mission & Values'],
    ['vision_heading', 'Vision card heading', 'text', 'Vision, Mission & Values'],
    ['vision_local_heading', 'Vision card local heading', 'text', 'Vision, Mission & Values'],
    ['vision', 'Vision statement', 'textarea', 'Vision, Mission & Values'],
    ['mission_heading', 'Mission card heading', 'text', 'Vision, Mission & Values'],
    ['mission_local_heading', 'Mission card local heading', 'text', 'Vision, Mission & Values'],
    ['mission', 'Mission statement', 'textarea', 'Vision, Mission & Values'],
    ['values_heading', 'Values heading', 'text', 'Vision, Mission & Values'],
    ['values_description', 'Values description', 'textarea', 'Vision, Mission & Values'],
    ['values', 'Values cards', 'json', 'Vision, Mission & Values'],
    ['purpose_badge', 'Purpose section badge', 'text', 'Purpose Section'],
    ['purpose_title', 'Purpose title', 'text', 'Purpose Section'],
    ['purpose_description', 'Purpose description', 'textarea', 'Purpose Section'],
    ['purpose_highlights', 'Purpose highlight cards', 'json', 'Purpose Section'],
    ['why_badge', 'Why JODO section badge', 'text', 'Why JODO Section'],
    ['why_heading', 'Why JODO section heading', 'text', 'Why JODO Section'],
    ['why_description', 'Why JODO section description', 'textarea', 'Why JODO Section'],
    ['reasons', 'Why JODO cards', 'json', 'Why JODO Section'],
    ['approach_badge', 'Approach section badge', 'text', 'Our Approach Section'],
    ['approach_heading', 'Approach section heading', 'text', 'Our Approach Section'],
    ['approach_description', 'Approach section description', 'textarea', 'Our Approach Section'],
    ['approaches', 'Approach cards', 'json', 'Our Approach Section'],
    ['participation_badge', 'Participation section badge', 'text', 'Citizen Participation'],
    ['participation_heading', 'Participation section heading', 'text', 'Citizen Participation'],
    ['participation_description', 'Participation section description', 'textarea', 'Citizen Participation'],
    ['participation_items', 'Participation cards and images', 'json', 'Citizen Participation'],
    ['collaboration_badge', 'Collaboration section badge', 'text', 'Community Collaboration'],
    ['collaboration_heading', 'Collaboration section heading', 'text', 'Community Collaboration'],
    ['collaboration_subtitle', 'Collaboration subtitle', 'text', 'Community Collaboration'],
    ['collaboration_description', 'Collaboration section description', 'textarea', 'Community Collaboration'],
    ['collaboration_extra_description', 'Collaboration supporting copy', 'textarea', 'Community Collaboration'],
    ['collaboration_button_text', 'Collaboration button text', 'text', 'Community Collaboration'],
    ['collaboration_button_link', 'Collaboration button link', 'text', 'Community Collaboration'],
    ['collaboration_communities', 'Collaboration community cards', 'json', 'Community Collaboration'],
    ['journey_badge', 'Journey section badge', 'text', 'Journey & Statistics'],
    ['journey_heading', 'Journey section heading', 'text', 'Journey & Statistics'],
    ['journey_description', 'Journey section description', 'textarea', 'Journey & Statistics'],
    ['journey_steps', 'Journey steps', 'json', 'Journey & Statistics'],
    ['journey_stats', 'Journey statistics (use "auto" for live counts)', 'json', 'Journey & Statistics'],
    ['cta_title', 'Closing section title', 'text', 'Closing CTA'],
    ['cta_local_description', 'Closing section local subtitle', 'text', 'Closing CTA'],
    ['cta_description', 'Closing section description', 'textarea', 'Closing CTA'],
    ['cta_primary_button_text', 'Closing primary button text', 'text', 'Closing CTA'],
    ['cta_primary_button_link', 'Closing primary button link', 'text', 'Closing CTA'],
    ['cta_secondary_button_text', 'Closing secondary button text', 'text', 'Closing CTA'],
    ['cta_secondary_button_link', 'Closing secondary button link', 'text', 'Closing CTA'],
  ],
};

const websiteIconChoices = {
  home: ['users', 'megaphone', 'globe', 'shield', 'star', 'handshake', 'trending', 'book', 'sprout', 'briefcase', 'heart', 'leaf', 'network'],
  about: ['users', 'globe', 'shield', 'book', 'lightbulb', 'heart', 'megaphone', 'network', 'trending', 'compass', 'scale', 'landmark', 'star', 'handshake', 'sprout'],
};

const websiteCollectionSchemas = {
  hero_stats: {
    emptyItem: { label: '', value: 'auto' },
    fields: [['label', 'Label', 'text'], ['value', 'Value ("auto" or custom)', 'text']],
  },
  desk_items: {
    emptyItem: { label: '', value: 'auto' },
    fields: [['label', 'Label', 'text'], ['value', 'Value ("auto" or custom)', 'text']],
  },
  about_highlights: {
    emptyItem: { title: '', text: '', icon: 'users', color: 'saffron' },
    fields: [
      ['title', 'Title', 'text'],
      ['text', 'Description', 'text'],
      ['icon', 'Icon', 'icon'],
      ['color', 'Accent', 'color-highlight'],
    ],
  },
  how_steps: {
    emptyItem: { number: '01', title: '', description: '', icon: 'star' },
    fields: [
      ['number', 'Step #', 'text'],
      ['title', 'Title', 'text'],
      ['description', 'Description', 'textarea'],
      ['icon', 'Icon', 'icon'],
    ],
  },
  community_showcase: {
    emptyItem: { title: '', name: '', image: '/images/home/students.jpg', icon: 'users' },
    fields: [
      ['title', 'Card Title', 'text'],
      ['name', 'Community Name', 'text'],
      ['icon', 'Icon', 'icon'],
      ['image', 'Image Path / URL', 'image'],
    ],
  },
  voice_stats: {
    emptyItem: { label: '', value: 'auto' },
    fields: [['label', 'Label', 'text'], ['value', 'Value ("auto" or custom)', 'text']],
  },
  network_stats: {
    emptyItem: { label: '', value: 'auto' },
    fields: [['label', 'Label', 'text'], ['value', 'Value ("auto" or custom)', 'text']],
  },
  reports_stats: {
    emptyItem: { label: '', value: 'auto' },
    fields: [['label', 'Label', 'text'], ['value', 'Value ("auto" or custom)', 'text']],
  },
  event_images: {
    primitive: 'image',
    emptyItem: '/images/home/community-event.jpg',
  },
  meaning_items: {
    emptyItem: { emoji: '🤝', title: '', translation: '' },
    fields: [
      ['emoji', 'Emoji', 'text'],
      ['title', 'Title', 'text'],
      ['translation', 'Local Word', 'text'],
    ],
  },
  purpose_highlights: {
    emptyItem: { title: '', description: '', icon: 'megaphone', color: 'orange' },
    fields: [
      ['title', 'Title', 'text'],
      ['description', 'Description', 'textarea'],
      ['icon', 'Icon', 'icon'],
      ['color', 'Accent', 'color-purpose'],
    ],
  },
  values: {
    emptyItem: { title: '', description: '' },
    fields: [['title', 'Title', 'text'], ['description', 'Description', 'textarea']],
  },
  reasons: {
    emptyItem: { title: '', desc: '', icon: 'users', color: 'orange' },
    fields: [
      ['title', 'Title', 'text'],
      ['desc', 'Description', 'textarea'],
      ['icon', 'Icon', 'icon'],
      ['color', 'Accent', 'color-reason'],
    ],
  },
  approaches: {
    emptyItem: { title: '', desc: '', icon: 'compass' },
    fields: [
      ['title', 'Title', 'text'],
      ['desc', 'Description', 'textarea'],
      ['icon', 'Icon', 'icon'],
    ],
  },
  participation_items: {
    emptyItem: { title: '', desc: '', image: '/images/about/raise-issue.jpg' },
    fields: [
      ['title', 'Title', 'text'],
      ['desc', 'Description', 'textarea'],
      ['image', 'Image Path / URL', 'image'],
    ],
  },
  collaboration_communities: {
    emptyItem: { label: '', members: '', image: '/images/about/kisan-jodo.jpg' },
    fields: [
      ['label', 'Community Label', 'text'],
      ['members', 'Members Display Count', 'text'],
      ['image', 'Image Path / URL', 'image'],
    ],
  },
  journey_steps: {
    emptyItem: { number: '01', title: '', description: '' },
    fields: [
      ['number', 'Step #', 'text'],
      ['title', 'Title', 'text'],
      ['description', 'Description', 'textarea'],
    ],
  },
  journey_stats: {
    emptyItem: { label: '', value: 'auto' },
    fields: [['label', 'Label', 'text'], ['value', 'Value ("auto" or custom)', 'text']],
  },
};

const websiteColorChoices = {
  'color-highlight': ['saffron', 'growth', 'navy'],
  'color-purpose': ['orange', 'blue', 'green'],
  'color-reason': ['orange', 'blue', 'green', 'purple', 'yellow', 'rose'],
};

function AdminWebsiteManagement() {
  const navigate = useNavigate();
  const { t, intlLocale } = useLanguage();
  const [page, setPage] = useState('home');
  const [content, setContent] = useState({});
  const [publishedSnapshot, setPublishedSnapshot] = useState({});
  const [publishedAt, setPublishedAt] = useState(null);
  const [collectionText, setCollectionText] = useState({});
  const [rawJsonKeys, setRawJsonKeys] = useState({});
  const [status, setStatus] = useState('draft');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (page !== 'home' && page !== 'about') return undefined;
    let active = true;
    setLoading(true);
    setError('');
    setNotice('');
    setRawJsonKeys({});
    getAdminWebsitePage(page)
      .then((response) => {
        if (!active) return;
        const pageData = response.data?.page;
        const pageContent = pageData?.content || {};
        setContent(pageContent);
        setPublishedSnapshot(pageData?.published_content || {});
        setPublishedAt(pageData?.published_at || null);
        setCollectionText(Object.fromEntries(
          websitePageFields[page]
            .filter(([, , kind]) => kind === 'json')
            .map(([key]) => [key, JSON.stringify(pageContent[key] || [], null, 2)])
        ));
        setStatus(pageData?.status || 'draft');
      })
      .catch((requestError) => {
        if (!active) return;
        if (requestError.response?.status === 401) {
          navigate('/admin/login', { replace: true });
          return;
        }
        setError(getApiErrorMessage(requestError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [page, navigate]);

  const uploadWebsiteImage = async (file) => {
    if (!file) return null;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setError(t('Choose a JPG, PNG, or WEBP image up to 5 MB.'));
      return null;
    }

    setError('');
    setUploadingImage(true);
    try {
      const response = await uploadAdminWebsiteImage(page, file);
      return response.data?.path || '';
    } catch (requestError) {
      if (requestError.response?.status === 401) {
        navigate('/admin/login', { replace: true });
      } else {
        setError(getApiErrorMessage(requestError, t));
      }
      return null;
    } finally {
      setUploadingImage(false);
    }
  };

  const uploadScalarImage = async (key, file) => {
    const imagePath = await uploadWebsiteImage(file);
    if (!imagePath) return;
    setContent((current) => ({ ...current, [key]: imagePath }));
    setNotice(t('Image uploaded. Save the draft or publish to apply it to the public page.'));
  };

  const getParsedCollection = (key) => {
    try {
      const parsed = JSON.parse(collectionText[key] || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return Array.isArray(content[key]) ? content[key] : [];
    }
  };

  const updateCollectionItems = (key, nextItems) => {
    const json = JSON.stringify(nextItems, null, 2);
    setCollectionText((current) => ({ ...current, [key]: json }));
    setContent((current) => ({ ...current, [key]: nextItems }));
  };

  const uploadCollectionImage = async (key, index, file) => {
    const imagePath = await uploadWebsiteImage(file);
    if (!imagePath) return;
    try {
      const items = JSON.parse(collectionText[key] || '[]');
      if (!Array.isArray(items)) throw new Error('Collection must be an array.');
      if (typeof items[index] === 'string') {
        items[index] = imagePath;
      } else {
        items[index] = { ...items[index], image: imagePath };
      }
      updateCollectionItems(key, items);
      setNotice(t('Image uploaded. Save the draft or publish to apply it to the public page.'));
    } catch {
      setError(t('Fix the collection JSON before uploading an image.'));
    }
  };

  const addCollectionItem = (key) => {
    const schema = websiteCollectionSchemas[key];
    if (!schema) return;
    const currentItems = getParsedCollection(key);
    const nextItem = typeof schema.emptyItem === 'string'
      ? schema.emptyItem
      : {
          ...schema.emptyItem,
          ...(Object.prototype.hasOwnProperty.call(schema.emptyItem, 'number')
            ? { number: String(currentItems.length + 1).padStart(2, '0') }
            : {}),
        };
    updateCollectionItems(key, [...currentItems, nextItem]);
  };

  const removeCollectionItem = (key, index) => {
    const currentItems = getParsedCollection(key);
    updateCollectionItems(key, currentItems.filter((_, itemIndex) => itemIndex !== index));
  };

  const updateCollectionField = (key, index, fieldName, value) => {
    const currentItems = [...getParsedCollection(key)];
    if (fieldName === null) {
      currentItems[index] = value;
    } else {
      currentItems[index] = { ...currentItems[index], [fieldName]: value };
    }
    updateCollectionItems(key, currentItems);
  };

  const resetDraftToPublished = () => {
    if (!publishedSnapshot || Object.keys(publishedSnapshot).length === 0) return;
    setContent(publishedSnapshot);
    setCollectionText(Object.fromEntries(
      websitePageFields[page]
        .filter(([, , kind]) => kind === 'json')
        .map(([key]) => [key, JSON.stringify(publishedSnapshot[key] || [], null, 2)])
    ));
    setError('');
    setNotice(t('Loaded currently published content into the editor. Click Save Draft or Publish to persist.'));
  };

  const getSubmissionContent = () => {
    const nextContent = { ...content };
    for (const [key, label, kind] of websitePageFields[page]) {
      if (kind !== 'json') continue;
      try {
        const parsed = JSON.parse(collectionText[key] || '[]');
        if (!Array.isArray(parsed)) throw new Error('must be a JSON list');
        nextContent[key] = parsed;
      } catch {
        setError(t('{label} must be a valid JSON list.', { label: t(label) }));
        return null;
      }
    }
    return nextContent;
  };

  const saveDraft = async () => {
    setError('');
    setNotice('');
    const submittedContent = getSubmissionContent();
    if (!submittedContent) return false;
    setSaving(true);
    try {
      const response = await saveAdminWebsitePageDraft(page, submittedContent);
      const savedContent = response.data?.page?.content || submittedContent;
      setContent(savedContent);
      if (response.data?.page?.published_content) {
        setPublishedSnapshot(response.data.page.published_content);
      }
      setCollectionText(Object.fromEntries(
        websitePageFields[page]
          .filter(([, , kind]) => kind === 'json')
          .map(([key]) => [key, JSON.stringify(savedContent[key] || [], null, 2)])
      ));
      setStatus('draft');
      setNotice(t(response.data?.message || 'Draft saved. Public visitors continue seeing the last published version.'));
      return true;
    } catch (requestError) {
      if (requestError.response?.status === 401) {
        navigate('/admin/login', { replace: true });
      } else {
        setError(getApiErrorMessage(requestError, t));
      }
      return false;
    } finally {
      setSaving(false);
    }
  };

  const publish = async () => {
    setError('');
    setNotice('');
    const submittedContent = getSubmissionContent();
    if (!submittedContent) return;
    setSaving(true);
    try {
      await saveAdminWebsitePageDraft(page, submittedContent);
      const response = await publishAdminWebsitePage(page);
      const publishedContent = response.data?.page?.content || submittedContent;
      setContent(publishedContent);
      setPublishedSnapshot(response.data?.page?.published_content || publishedContent);
      setPublishedAt(response.data?.page?.published_at || new Date().toISOString());
      setCollectionText(Object.fromEntries(
        websitePageFields[page]
          .filter(([, , kind]) => kind === 'json')
          .map(([key]) => [key, JSON.stringify(publishedContent[key] || [], null, 2)])
      ));
      setStatus(response.data?.page?.status || 'published');
      setNotice(t(response.data?.message || 'Page published.'));
    } catch (requestError) {
      if (requestError.response?.status === 401) {
        navigate('/admin/login', { replace: true });
      } else {
        setError(getApiErrorMessage(requestError, t));
      }
    } finally {
      setSaving(false);
    }
  };

  const sectionGroups = useMemo(() => {
    const pageFieldDefs = websitePageFields[page] || [];
    const groups = [];
    const byName = new Map();
    for (const fieldDef of pageFieldDefs) {
      const sectionName = fieldDef[3] || 'General';
      if (!byName.has(sectionName)) {
        const entry = { sectionName, fields: [] };
        byName.set(sectionName, entry);
        groups.push(entry);
      }
      byName.get(sectionName).fields.push(fieldDef);
    }
    return groups;
  }, [page]);

  const previewHeroImage = resolveMediaUrl(content.hero_image || content.background_image);

  return (
    <section>
      <div className="mb-7">
        <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-saffron-700">
          <span>{t('ADMINISTRATION')}</span>
          <ChevronRight size={13} />
          <span>{t('WEBSITE MANAGEMENT')}</span>
        </div>
        <h2 className="text-2xl font-extrabold tracking-tight text-navy-900 sm:text-3xl">
          {t('Website & Contact Management')}
        </h2>
        <p className="mt-2 text-sm text-navy-500">
          {t('Edit Home and About page content, configure official contact and social links, and manage visitor messages.')}
        </p>
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-3">
        {[
          { slug: 'home', label: 'Home Page' },
          { slug: 'about', label: 'About Page' },
          { slug: 'contact-info', label: 'Contact & Social Info' },
          { slug: 'contact-messages', label: 'Contact Messages' },
        ].map(({ slug, label }) => (
          <button
            type="button"
            key={slug}
            onClick={() => setPage(slug)}
            className={`rounded-xl px-4 py-2.5 text-sm font-bold cursor-pointer ${
              page === slug ? 'bg-navy-900 text-white' : 'border border-navy-200 bg-white text-navy-700 hover:bg-navy-50'
            }`}
          >
            {t(label)}
          </button>
        ))}
        {(page === 'home' || page === 'about') && (
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {publishedAt && (
              <span className="text-xs text-navy-500">
                {t('Last published:')} {formatAdminDate(publishedAt, true, intlLocale)}
              </span>
            )}
            <span className={`rounded-full border px-3 py-1.5 text-xs font-bold capitalize ${
              status === 'published'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-amber-200 bg-amber-50 text-amber-800'
            }`}>
              {status === 'published' ? t('Published') : t('Draft (Unpublished Changes)')}
            </span>
          </div>
        )}
      </div>

      {page === 'contact-info' ? (
        <AdminContactInfoPanel />
      ) : page === 'contact-messages' ? (
        <AdminContactMessagesPanel />
      ) : (
        <>
          {notice && <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</p>}
          {error && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {loading ? (
        <p role="status" className="rounded-2xl border border-navy-100 bg-white p-8 text-sm text-navy-500">{t('Loading page content...')}</p>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void saveDraft();
          }}
          className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]"
        >
          <div className="space-y-6">
            {sectionGroups.map(({ sectionName, fields }) => (
              <div key={sectionName} className="space-y-4 rounded-2xl border border-navy-100 bg-white p-5 shadow-sm">
                <h3 className="border-b border-navy-100 pb-3 text-base font-extrabold text-navy-900">
                  {t(sectionName)}
                </h3>

                {fields.map(([key, label, kind]) => {
                  if (kind === 'json') {
                    const collectionItems = getParsedCollection(key);
                    const schema = websiteCollectionSchemas[key];
                    const showRaw = Boolean(rawJsonKeys[key]);

                    return (
                      <div key={key} className="rounded-xl border border-navy-100 bg-warm-50/50 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-bold text-navy-800">{t(label)}</span>
                          <div className="flex items-center gap-2">
                            {schema && (
                              <button
                                type="button"
                                onClick={() => addCollectionItem(key)}
                                className="inline-flex items-center gap-1 rounded-lg border border-navy-200 bg-white px-2.5 py-1 text-xs font-bold text-navy-800 hover:bg-navy-50"
                              >
                                <Plus size={13} /> {t('Add Item')}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setRawJsonKeys((current) => ({ ...current, [key]: !current[key] }))}
                              className="rounded-lg border border-navy-200 bg-white px-2.5 py-1 text-xs font-semibold text-navy-600 hover:bg-navy-50"
                            >
                              {showRaw ? t('Structured View') : t('Raw JSON')}
                            </button>
                          </div>
                        </div>

                        {showRaw || !schema ? (
                          <div className="mt-3">
                            <textarea
                              rows={10}
                              value={collectionText[key] || '[]'}
                              onChange={(event) => setCollectionText((current) => ({ ...current, [key]: event.target.value }))}
                              className="input-field resize-y font-mono text-xs"
                              spellCheck="false"
                            />
                            <span className="mt-1 block text-xs text-navy-500">
                              {t('Edit items as a valid JSON list. Switch back to Structured View after fixing syntax.')}
                            </span>
                          </div>
                        ) : (
                          <div className="mt-3 space-y-3">
                            {collectionItems.length === 0 && (
                              <p className="text-xs text-navy-500">{t('No items added yet. Click Add Item to create one.')}</p>
                            )}
                            {collectionItems.map((item, index) => (
                              <div key={`${key}-${index}`} className="rounded-xl border border-navy-100 bg-white p-3.5">
                                <div className="mb-2 flex items-center justify-between gap-2">
                                  <span className="text-xs font-bold uppercase tracking-wide text-navy-400">
                                    {t('Item {number}', { number: index + 1 })}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => removeCollectionItem(key, index)}
                                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2 py-0.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                                  >
                                    <X size={12} /> {t('Remove')}
                                  </button>
                                </div>

                                {schema.primitive === 'image' ? (
                                  <div className="space-y-2">
                                    {typeof item === 'string' && item && (
                                      <img
                                        src={resolveMediaUrl(item)}
                                        alt=""
                                        className="h-24 w-40 rounded-lg border border-navy-100 object-cover"
                                      />
                                    )}
                                    <input
                                      value={typeof item === 'string' ? item : ''}
                                      onChange={(event) => updateCollectionField(key, index, null, event.target.value)}
                                      className="input-field text-xs"
                                      placeholder="/images/home/community-event.jpg"
                                    />
                                    <input
                                      type="file"
                                      accept="image/jpeg,image/png,image/webp"
                                      disabled={uploadingImage}
                                      onChange={(event) => {
                                        const file = event.target.files?.[0];
                                        if (file) void uploadCollectionImage(key, index, file);
                                        event.target.value = '';
                                      }}
                                      className="input-field text-xs"
                                    />
                                  </div>
                                ) : (
                                  <div className="grid gap-3 sm:grid-cols-2">
                                    {schema.fields.map(([fieldName, fieldLabel, fieldKind]) => {
                                      const fieldVal = item?.[fieldName] ?? '';
                                      const fullSpan = fieldKind === 'textarea' || fieldKind === 'image';
                                      return (
                                        <label
                                          key={fieldName}
                                          className={`block text-xs font-semibold text-navy-700 ${fullSpan ? 'sm:col-span-2' : ''}`}
                                        >
                                          {t(fieldLabel)}
                                          {fieldKind === 'textarea' ? (
                                            <textarea
                                              rows={2}
                                              value={fieldVal}
                                              onChange={(event) => updateCollectionField(key, index, fieldName, event.target.value)}
                                              className="input-field mt-1 resize-y text-xs"
                                            />
                                          ) : fieldKind === 'icon' ? (
                                            <select
                                              value={fieldVal}
                                              onChange={(event) => updateCollectionField(key, index, fieldName, event.target.value)}
                                              className="input-field mt-1 text-xs"
                                            >
                                              {(websiteIconChoices[page] || websiteIconChoices.home).map((iconName) => (
                                                <option key={iconName} value={iconName}>{iconName}</option>
                                              ))}
                                            </select>
                                          ) : fieldKind?.startsWith('color-') ? (
                                            <select
                                              value={fieldVal}
                                              onChange={(event) => updateCollectionField(key, index, fieldName, event.target.value)}
                                              className="input-field mt-1 text-xs"
                                            >
                                              {(websiteColorChoices[fieldKind] || ['saffron']).map((colorName) => (
                                                <option key={colorName} value={colorName}>{colorName}</option>
                                              ))}
                                            </select>
                                          ) : (
                                            <input
                                              value={fieldVal}
                                              onChange={(event) => updateCollectionField(key, index, fieldName, event.target.value)}
                                              className="input-field mt-1 text-xs"
                                            />
                                          )}

                                          {fieldKind === 'image' && (
                                            <span className="mt-2 block space-y-2 font-normal text-navy-500">
                                              {fieldVal && (
                                                <img
                                                  src={resolveMediaUrl(fieldVal)}
                                                  alt=""
                                                  className="h-24 w-40 rounded-lg border border-navy-100 object-cover"
                                                />
                                              )}
                                              <input
                                                type="file"
                                                accept="image/jpeg,image/png,image/webp"
                                                disabled={uploadingImage}
                                                onChange={(event) => {
                                                  const file = event.target.files?.[0];
                                                  if (file) void uploadCollectionImage(key, index, file);
                                                  event.target.value = '';
                                                }}
                                                className="input-field text-xs"
                                              />
                                            </span>
                                          )}
                                        </label>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  }

                  const isLong = kind === 'textarea' || key.includes('description') || key === 'mission' || key === 'vision';
                  const isImage = kind === 'image' || ['background_image', 'hero_image', 'about_image', 'network_image'].includes(key);

                  return (
                    <label key={key} className="block text-sm font-semibold text-navy-700">
                      {t(label)}
                      {isLong ? (
                        <textarea
                          rows={key.includes('description') ? 4 : 3}
                          value={content[key] || ''}
                          onChange={(event) => setContent((current) => ({ ...current, [key]: event.target.value }))}
                          className="input-field mt-2 resize-y"
                        />
                      ) : (
                        <input
                          value={content[key] || ''}
                          onChange={(event) => setContent((current) => ({ ...current, [key]: event.target.value }))}
                          className="input-field mt-2"
                        />
                      )}
                      {isImage && (
                        <span className="mt-2 block space-y-2 text-xs font-normal text-navy-500">
                          {content[key] && (
                            <img
                              src={resolveMediaUrl(content[key])}
                              alt=""
                              className="h-28 w-48 rounded-xl border border-navy-100 object-cover"
                            />
                          )}
                          <span className="block">{t('Or upload a JPG, PNG, or WEBP image (maximum 5 MB).')}</span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            disabled={uploadingImage}
                            onChange={(event) => {
                              const file = event.target.files?.[0];
                              if (file) void uploadScalarImage(key, file);
                              event.target.value = '';
                            }}
                            className="input-field text-xs"
                          />
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
            ))}

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-navy-100 bg-white p-5 shadow-sm">
              <div>
                {status === 'draft' && publishedSnapshot && Object.keys(publishedSnapshot).length > 0 && (
                  <button
                    type="button"
                    onClick={resetDraftToPublished}
                    disabled={saving}
                    className="rounded-xl border border-navy-200 px-4 py-2.5 text-xs font-bold text-navy-700 hover:bg-navy-50 disabled:opacity-60"
                  >
                    {t('Load Live Published Version')}
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-3">
                <button type="submit" disabled={saving || uploadingImage} className="rounded-xl border border-navy-200 px-5 py-3 text-sm font-bold text-navy-800 disabled:opacity-60">
                  {saving ? t('Saving…') : t('Save Draft')}
                </button>
                <button type="button" onClick={() => void publish()} disabled={saving || uploadingImage} className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-5 py-3 text-sm font-bold text-white disabled:opacity-60">
                  <CheckCircle2 size={17} /> {saving ? t('Saving…') : t('Publish')}
                </button>
              </div>
            </div>
          </div>

          <aside className="sticky top-24 h-fit rounded-2xl border border-navy-100 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold text-navy-900">{t('Draft Preview')}</h3>
              <span className="text-xs font-semibold uppercase tracking-wide text-navy-400">{t(page === 'home' ? 'Home' : 'About')}</span>
            </div>
            {previewHeroImage && (
              <img
                src={previewHeroImage}
                alt=""
                className="mt-3 aspect-video w-full rounded-xl object-cover"
              />
            )}
            {content.hero_badge && (
              <span className="mt-3 inline-block rounded-full bg-saffron-100 px-2.5 py-1 text-[11px] font-bold text-saffron-800">
                {content.hero_badge}
              </span>
            )}
            <p className="mt-2 text-lg font-extrabold text-navy-900">
              {content.hero_title || content.overview_title || t('Page heading')}
            </p>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-navy-600">
              {content.hero_description || content.hero_hindi_description || content.overview_description || t('Page copy preview')}
            </p>
            {(content.primary_button_text || content.hero_primary_button_text) && (
              <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
                <span className="rounded-lg bg-saffron-500 px-2.5 py-1 font-bold text-white">
                  {content.primary_button_text || content.hero_primary_button_text}
                </span>
                {(content.secondary_button_text || content.hero_secondary_button_text) && (
                  <span className="rounded-lg border border-navy-200 px-2.5 py-1 font-bold text-navy-700">
                    {content.secondary_button_text || content.hero_secondary_button_text}
                  </span>
                )}
              </div>
            )}

            {page === 'home' && content.desk_title && (
              <div className="mt-4 rounded-xl bg-navy-900 p-3 text-xs text-white">
                <p className="font-bold text-saffron-300">{content.desk_badge || 'CITIZEN DESK'}</p>
                <p className="mt-1 font-semibold">{content.desk_title}</p>
              </div>
            )}

            {page === 'about' && (content.vision || content.mission) && (
              <div className="mt-4 space-y-2 border-t border-navy-100 pt-3 text-xs text-navy-600">
                {content.vision && <p><strong>{t('Our Vision')}:</strong> {content.vision}</p>}
                {content.mission && <p><strong>{t('Our Mission')}:</strong> {content.mission}</p>}
              </div>
            )}

            {Array.isArray(content.about_highlights) && content.about_highlights.length > 0 && (
              <ul className="mt-4 space-y-2 border-t border-navy-100 pt-3 text-xs text-navy-600">
                {content.about_highlights.slice(0, 4).map((item, idx) => (
                  <li key={`${item.title}-${idx}`}><strong>{item.title}</strong> — {item.text}</li>
                ))}
              </ul>
            )}
            {Array.isArray(content.community_showcase) && content.community_showcase.length > 0 && (
              <ul className="mt-4 space-y-2 border-t border-navy-100 pt-3 text-xs text-navy-600">
                {content.community_showcase.slice(0, 4).map((item, idx) => (
                  <li key={`${item.name}-${idx}`}>{item.title}: {item.name}</li>
                ))}
              </ul>
            )}
            {Array.isArray(content.values) && content.values.length > 0 && (
              <ul className="mt-4 space-y-2 border-t border-navy-100 pt-3 text-xs text-navy-600">
                {content.values.slice(0, 3).map((item, idx) => (
                  <li key={`${item.title}-${idx}`}><strong>{item.title}</strong> — {item.description}</li>
                ))}
              </ul>
            )}
            {Array.isArray(content.participation_items) && content.participation_items.length > 0 && (
              <div className="mt-4 grid grid-cols-2 gap-2 border-t border-navy-100 pt-3">
                {content.participation_items.slice(0, 4).map((item, idx) => (
                  <div key={`${item.title}-${idx}`} className="text-xs text-navy-600">
                    {item.image && <img src={resolveMediaUrl(item.image)} alt="" className="mb-1 aspect-video w-full rounded-lg object-cover" />}
                    {item.title}
                  </div>
                ))}
              </div>
            )}
            <p className="mt-4 border-t border-navy-100 pt-3 text-xs text-navy-400">
              {t('Preview reflects your current draft. Public visitors only see content after you click Publish.')}
            </p>
          </aside>
        </form>
      )}
        </>
      )}
    </section>
  );
}
