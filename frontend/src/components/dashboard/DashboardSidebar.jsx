import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  Calendar,
  FileText,
  LayoutDashboard,
  Lightbulb,
  LogOut,
  Megaphone,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

function SidebarItem({
  item,
  isActive,
  isCollapsed,
  onAfterSelect,
}) {
  const Icon = item.icon;
  const isDanger = item.variant === 'danger';

  const baseClass = isActive
    ? 'bg-navy-900 text-white shadow-[0_1px_2px_rgba(29,53,87,0.16)]'
    : isDanger
      ? 'text-navy-600 hover:bg-red-50 hover:text-red-600'
      : 'text-navy-600 hover:bg-warm-100 hover:text-navy-900';

  const iconClass = isActive
    ? 'text-saffron-400'
    : isDanger
      ? 'text-navy-400 group-hover:text-red-600'
      : 'text-navy-400 group-hover:text-navy-700';

  const content = (
    <>
      <Icon className={`h-[18px] w-[18px] shrink-0 transition-colors ${iconClass}`} />
      {!isCollapsed && (
        <>
          <span className="flex-1 truncate text-left">{item.label}</span>
          {typeof item.badge === 'number' && item.badge > 0 && (
            <span
              className={`inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
                isActive
                  ? 'bg-saffron-500 text-navy-950'
                  : item.badgeTone === 'accent'
                    ? 'bg-saffron-100 text-saffron-800'
                    : 'bg-navy-100 text-navy-700'
              }`}
            >
              {item.badge}
            </span>
          )}
        </>
      )}
      {isCollapsed && typeof item.badge === 'number' && item.badge > 0 && (
        <span
          aria-hidden="true"
          className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-saffron-500 ring-2 ring-white"
        />
      )}
    </>
  );

  const sharedClassName = `group relative flex w-full items-center ${
    isCollapsed ? 'justify-center px-2' : 'gap-3 px-3'
  } rounded-lg py-2.5 text-[13px] font-medium transition-colors cursor-pointer ${baseClass}`;

  if (item.to) {
    return (
      <Link
        to={item.to}
        onClick={onAfterSelect}
        title={isCollapsed ? item.label : undefined}
        aria-label={item.label}
        className={sharedClassName}
      >
        {content}
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={() => {
        item.onClick?.();
        onAfterSelect?.();
      }}
      title={isCollapsed ? item.label : undefined}
      aria-label={item.label}
      aria-current={isActive ? 'page' : undefined}
      className={sharedClassName}
    >
      {content}
    </button>
  );
}

function SidebarNavContent({
  activeSection,
  isCollapsed,
  counts,
  onSelectDashboard,
  onSelectCommunities,
  onSelectDiscussions,
  onSelectAnnouncements,
  onSelectIssues,
  onSelectNotifications,
  onOpenProfile,
  onLogout,
  onAfterSelect,
}) {
  const { t } = useLanguage();

  const mainMenuItems = [
    {
      id: 'dashboard',
      label: t('Dashboard'),
      icon: LayoutDashboard,
      onClick: onSelectDashboard,
    },
    {
      id: 'communities',
      label: t('My Communities'),
      icon: Users,
      badge: counts?.communities,
      onClick: onSelectCommunities,
    },
    {
      id: 'discussions',
      label: t('Discussions'),
      icon: MessageSquare,
      onClick: onSelectDiscussions,
    },
    {
      id: 'announcements',
      label: t('Announcements'),
      icon: Megaphone,
      onClick: onSelectAnnouncements,
    },
    {
      id: 'events',
      label: t('Events'),
      icon: Calendar,
      to: '/events',
    },
    {
      id: 'issues',
      label: t('My Issues'),
      icon: AlertTriangle,
      badge: counts?.issues,
      onClick: onSelectIssues,
    },
    {
      id: 'leadership',
      label: t('Ideas & Leadership'),
      icon: Lightbulb,
      to: '/leadership',
    },
    {
      id: 'reports',
      label: t('Reports'),
      icon: FileText,
      to: '/reports',
    },
  ];

  const accountItems = [
    {
      id: 'notifications',
      label: t('Notifications'),
      icon: Bell,
      badge: counts?.unreadNotifications,
      badgeTone: 'accent',
      onClick: onSelectNotifications,
    },
    {
      id: 'profile',
      label: t('Profile & Settings'),
      icon: UserCog,
      onClick: onOpenProfile,
    },
    {
      id: 'logout',
      label: t('Logout'),
      icon: LogOut,
      variant: 'danger',
      onClick: onLogout,
    },
  ];

  return (
    <nav aria-label={t('Citizen Portal')} className="flex-1 overflow-y-auto overflow-x-hidden px-2.5 py-3 space-y-4">
      <div>
        {!isCollapsed && (
          <p className="px-3 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-navy-400">
            {t('MAIN MENU')}
          </p>
        )}
        <div className="space-y-0.5">
          {mainMenuItems.map((item) => (
            <SidebarItem
              key={item.id}
              item={item}
              isActive={activeSection === item.id}
              isCollapsed={isCollapsed}
              onAfterSelect={onAfterSelect}
            />
          ))}
        </div>
      </div>

      <div className="border-t border-navy-100 pt-3">
        {!isCollapsed && (
          <p className="px-3 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-navy-400">
            {t('ACCOUNT')}
          </p>
        )}
        <div className="space-y-0.5">
          {accountItems.map((item) => (
            <SidebarItem
              key={item.id}
              item={item}
              isActive={activeSection === item.id}
              isCollapsed={isCollapsed}
              onAfterSelect={onAfterSelect}
            />
          ))}
        </div>
      </div>
    </nav>
  );
}

/**
 * Collapsible left sidebar for the authenticated Citizen Portal on desktop/tablet
 * and slide-in drawer on mobile and Capacitor Android viewports.
 */
export default function DashboardSidebar({
  activeSection,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  counts,
  onSelectDashboard,
  onSelectCommunities,
  onSelectDiscussions,
  onSelectAnnouncements,
  onSelectIssues,
  onSelectNotifications,
  onOpenProfile,
  onLogout,
}) {
  const { t } = useLanguage();

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onCloseMobile();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const sharedNavProps = {
    activeSection,
    counts,
    onSelectDashboard,
    onSelectCommunities,
    onSelectDiscussions,
    onSelectAnnouncements,
    onSelectIssues,
    onSelectNotifications,
    onOpenProfile,
    onLogout,
  };

  return (
    <>
      {/* Desktop & Tablet Sticky Collapsible Left Sidebar */}
      <aside
        aria-label={t('Citizen Portal')}
        className={`hidden md:flex md:sticky md:top-[4.5rem] md:h-[calc(100dvh-4.5rem)] shrink-0 flex-col border-r border-navy-100 bg-white transition-[width] duration-200 ease-out ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        <div
          className={`flex h-12 shrink-0 items-center border-b border-navy-100 ${
            collapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          {!collapsed && (
            <span className="truncate text-xs font-bold uppercase tracking-wider text-navy-700">
              {t('Citizen Portal')}
            </span>
          )}
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? t('Expand sidebar') : t('Collapse sidebar')}
            title={collapsed ? t('Expand sidebar') : t('Collapse sidebar')}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-navy-500 transition-colors hover:bg-warm-100 hover:text-navy-900 cursor-pointer"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        <SidebarNavContent {...sharedNavProps} isCollapsed={collapsed} />
      </aside>

      {/* Mobile & Capacitor Android Slide-In Drawer */}
      <div
        className={`fixed inset-0 z-[60] md:hidden transition-opacity duration-200 ${
          mobileOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
        aria-hidden={!mobileOpen}
      >
        <div
          onClick={onCloseMobile}
          className="absolute inset-0 bg-navy-950/40 backdrop-blur-[1px]"
        />
        <aside
          aria-label={t('Citizen Portal')}
          className={`relative flex h-full w-72 max-w-[85vw] flex-col bg-white shadow-xl transition-transform duration-200 ease-out ${
            mobileOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="flex h-14 shrink-0 items-center justify-between border-b border-navy-100 px-4">
            <span className="text-xs font-bold uppercase tracking-wider text-navy-800">
              {t('Citizen Portal')}
            </span>
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label={t('Close menu')}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-navy-500 hover:bg-warm-100 hover:text-navy-900 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <SidebarNavContent
            {...sharedNavProps}
            isCollapsed={false}
            onAfterSelect={onCloseMobile}
          />
        </aside>
      </div>
    </>
  );
}
