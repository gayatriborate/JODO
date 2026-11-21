export function readDemoIds(key, fallback = []) {
  const stored = localStorage.getItem(key);
  return new Set(stored === null ? fallback.map(String) : stored.split(',').filter(Boolean));
}

export function writeDemoIds(key, ids) {
  localStorage.setItem(key, [...ids].join(','));
}

export function clearDemoProfile() {
  [
    'jodo_user_email',
    'jodo_user_profession',
    'jodo_user_state',
    'jodo_user_district',
    'jodo_user_city',
    'jodo_user_language',
    'jodo_profile_photo_name',
  ].forEach((key) => localStorage.removeItem(key));
}
