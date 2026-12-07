import RoleDashboard from '../../components/admin/RoleDashboard';

export default function NationalAdminDashboard(props) {
  const s = props.dashboard?.statistics || {};
  return <RoleDashboard {...props} title="National Administrator Dashboard" subtitle="Nationwide operational overview within assigned permissions."
    statistics={{ total_states:s.total_states,total_districts:s.total_districts,total_users:s.total_users,total_communities:s.total_communities,total_issues:s.total_issues,pending_issues:s.pending_issues,resolved_issues:s.resolved_issues,pending_reports:s.pending_reports }}
    links={[{label:'Administrators',section:'admins'},{label:'Users',section:'users'},{label:'Communities',section:'communities'},{label:'Issues',section:'issues'},{label:'Events',section:'events'},{label:'Reports',section:'reports'}]} />;
}
