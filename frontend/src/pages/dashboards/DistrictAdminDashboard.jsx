import RoleDashboard from '../../components/admin/RoleDashboard';

export default function DistrictAdminDashboard(props) {
  const s = props.dashboard?.statistics || {};
  return <RoleDashboard {...props} title="District Administrator Dashboard" subtitle="Operations restricted to the assigned district."
    statistics={{ total_communities:s.total_communities,total_users:s.total_users,total_community_members:s.total_community_members,total_issues:s.total_issues,pending_issues:s.pending_issues,resolved_issues:s.resolved_issues }}
    links={[{label:'Community Coordinators',section:'admins'},{label:'District Users',section:'users'},{label:'Communities',section:'communities'},{label:'Issues',section:'issues'}]} />;
}
