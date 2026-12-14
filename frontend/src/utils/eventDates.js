/**
 * Parse an API event date string into UTC epoch milliseconds.
 * Bare SQL timestamps ("YYYY-MM-DD HH:MM:SS") are treated as UTC to match Laravel's UTC storage.
 */
export function parseEventTimestamp(value) {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }

  let normalized = String(value).trim();
  if (!normalized) {
    return null;
  }

  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(?:\.\d+)?$/.test(normalized)) {
    normalized = `${normalized.replace(' ', 'T')}Z`;
  }

  const timestamp = new Date(normalized).getTime();
  return Number.isNaN(timestamp) ? null : timestamp;
}

/**
 * Classify an event against the current timestamp (epoch ms):
 * - 'upcoming': event has not started yet (starts_at > now)
 * - 'ongoing': event has started and ends_at is still in the future (starts_at <= now < ends_at)
 * - 'past': event end time (or start time when ends_at is null) has passed
 */
export function getEventPhase(event, nowMs = Date.now()) {
  const startMs = parseEventTimestamp(event?.starts_at);
  if (startMs === null) {
    return 'past';
  }

  if (startMs > nowMs) {
    return 'upcoming';
  }

  const endMs = parseEventTimestamp(event?.ends_at);
  if (endMs !== null && endMs > nowMs) {
    return 'ongoing';
  }

  return 'past';
}

export function isUpcomingEvent(event, nowMs = Date.now()) {
  return getEventPhase(event, nowMs) === 'upcoming';
}

export function isActiveOrUpcomingEvent(event, nowMs = Date.now()) {
  const phase = getEventPhase(event, nowMs);
  return phase === 'upcoming' || phase === 'ongoing';
}

export function isPastEvent(event, nowMs = Date.now()) {
  return getEventPhase(event, nowMs) === 'past';
}

export function formatEventDate(value, timeZone, locale = 'en-IN') {
  const ms = parseEventTimestamp(value);
  if (ms === null) return 'Date unavailable';

  const options = {
    weekday: 'short',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  };
  if (timeZone) options.timeZone = timeZone;

  return new Date(ms).toLocaleDateString(locale, options);
}

export function formatEventTime(value, timeZone, locale = 'en-IN') {
  const ms = parseEventTimestamp(value);
  if (ms === null) return '';

  const options = {
    hour: 'numeric',
    minute: '2-digit',
  };
  if (timeZone) options.timeZone = timeZone;

  return new Date(ms).toLocaleTimeString(locale, options);
}

export function formatEventDateTime(value, timeZone, locale = 'en-IN') {
  const ms = parseEventTimestamp(value);
  if (ms === null) return 'Date unavailable';

  const options = {
    dateStyle: 'medium',
    timeStyle: 'short',
  };
  if (timeZone) options.timeZone = timeZone;

  return new Date(ms).toLocaleString(locale, options);
}
