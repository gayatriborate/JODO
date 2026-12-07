import RoleDashboard from '../../components/admin/RoleDashboard';

export default function SuperAdminDashboard(props) {
  const s = props.dashboard?.statistics || {};
  return <RoleDashboard
    {...props}
    title="Super Admin Dashboard"
    subtitle="Platform-wide administrators, citizens, geography, communities, issues, content, reports and payments."
    statistics={{ total_administrators: s.total_administrators, total_users: s.total_users, total_states: s.total_states, total_districts: s.total_districts, total_communities: s.total_communities, total_community_members: s.total_community_members, total_issues: s.total_issues, pending_issues: s.pending_issues, resolved_issues: s.resolved_issues, pending_reports: s.pending_reports, pending_payments: s.pending_payments }}
    links={[{label:'Administrators',section:'admins'},{label:'Users',section:'users'},{label:'Communities',section:'communities'},{label:'Issues',section:'issues'},{label:'Events',section:'events'},{label:'Content',section:'content'},{label:'Reports',section:'reports'}]}
  />;
}
