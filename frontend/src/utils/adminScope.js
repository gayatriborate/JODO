export function formatAdminScope(record) {
  if (!record) {
    return {
      assigned: false,
      label: 'Scope not assigned',
    };
  }

  if (record.assigned_scope?.label) {
    return {
      assigned: record.assigned_scope.assigned !== false,
      label: record.assigned_scope.label,
    };
  }

  const roleSlug =
    typeof record.role === 'string'
      ? record.role
      : record.role?.slug || '';

  if (roleSlug === 'super-admin') {
    return { assigned: true, label: 'Platform-wide Access' };
  }

  if (roleSlug === 'national-administrator') {
    return { assigned: true, label: 'National Scope: India' };
  }

  if (roleSlug === 'content-moderator') {
    return { assigned: true, label: 'Platform-wide Moderation Access' };
  }

  const communityName = record.community?.name || '';
  const districtName = record.district?.name || record.community?.district?.name || '';
  const stateName =
    record.state?.name ||
    record.district?.state?.name ||
    record.community?.state?.name ||
    record.community?.district?.state?.name ||
    '';

  if (roleSlug === 'state-administrator') {
    if (!stateName) {
      return { assigned: false, label: 'Scope not assigned' };
    }
    return { assigned: true, label: `State Scope: ${stateName}, India` };
  }

  if (roleSlug === 'district-administrator') {
    if (!districtName) {
      return { assigned: false, label: 'Scope not assigned' };
    }
    const parts = [districtName, stateName, 'India'].filter(Boolean);
    return { assigned: true, label: `District Scope: ${parts.join(', ')}` };
  }

  if (roleSlug === 'community-coordinator') {
    if (!communityName) {
      return { assigned: false, label: 'Scope not assigned' };
    }
    const parts = [communityName, districtName, stateName, 'India'].filter(Boolean);
    return { assigned: true, label: `Community Scope: ${parts.join(', ')}` };
  }

  return { assigned: false, label: 'Scope not assigned' };
}

export function translateScopeLabel(label, t) {
  if (!label || typeof t !== 'function') return label;

  for (const prefix of ['State Scope: ', 'District Scope: ', 'Community Scope: ']) {
    if (label.startsWith(prefix)) {
      const rest = label.slice(prefix.length).replace(/, India$/, `, ${t('India')}`);
      return `${t(prefix)}${rest}`;
    }
  }

  return t(label);
}
