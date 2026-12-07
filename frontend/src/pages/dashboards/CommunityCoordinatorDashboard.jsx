import RoleDashboard from '../../components/admin/RoleDashboard';

export default function CommunityCoordinatorDashboard(props) {
  const s = props.dashboard?.statistics || {};
  return <RoleDashboard {...props} title="Community Coordinator Dashboard" subtitle="Activity and member operations for the assigned community."
    statistics={{ total_communities:s.total_communities,total_community_members:s.total_community_members,total_users:s.total_users,total_events:s.total_events,total_announcements:s.total_announcements,total_issues:s.total_issues }}
    links={[{label:'Community Members',section:'users'},{label:'Announcements',section:'communities'},{label:'Issues',section:'issues'}]} />;
}
