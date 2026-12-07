import RoleDashboard from '../../components/admin/RoleDashboard';

export default function StateAdminDashboard(props) {
  const s = props.dashboard?.statistics || {};
  return <RoleDashboard {...props} title="State Administrator Dashboard" subtitle="Operations restricted to the assigned state."
    statistics={{ total_districts:s.total_districts,total_users:s.total_users,total_communities:s.total_communities,total_issues:s.total_issues,pending_issues:s.pending_issues,resolved_issues:s.resolved_issues }}
    links={[{label:'District Administrators',section:'admins'},{label:'State Users',section:'users'},{label:'State Communities',section:'communities'},{label:'Issues',section:'issues'},{label:'Events',section:'events'}]} />;
}
