import RoleDashboard from '../../components/admin/RoleDashboard';

export default function ContentModeratorDashboard(props) {
  const s = props.dashboard?.statistics || {};
  return <RoleDashboard {...props} title="Content Moderator Dashboard" subtitle="Review and moderation of content and reports."
    statistics={{ total_content:s.total_content,pending_content:s.pending_content,published_content:s.published_content,pending_reports:s.pending_reports }}
    links={[{label:'Content Review',section:'content'},{label:'Reports Review',section:'reports'}]} />;
}
