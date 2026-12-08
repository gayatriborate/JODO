import test from 'node:test';
import assert from 'node:assert/strict';

import {
  formatEventDate,
  formatEventDateTime,
  formatEventTime,
  getEventPhase,
  isActiveOrUpcomingEvent,
  isPastEvent,
  isUpcomingEvent,
  parseEventTimestamp,
} from '../src/utils/eventDates.js';

// Reference instant: 2026-12-07T12:15:36Z (17:45:36 IST)
const NOW_MS = Date.parse('2026-12-07T12:15:36Z');

test('classifies actual DB multi-day ongoing and past events accurately', () => {
  const dbEvents = [
    {
      id: 1,
      title: 'Swachhtaabhiyan',
      starts_at: '2026-12-03T11:14:00.000000Z',
      ends_at: '2026-12-12T11:03:00.000000Z',
    },
    {
      id: 2,
      title: 'JODO community',
      starts_at: '2026-12-05T19:34:38.000000Z',
      ends_at: '2026-12-12T18:27:00.000000Z',
    },
    {
      id: 3,
      title: 'Test',
      starts_at: '2026-12-03T11:24:40.000000Z',
      ends_at: '2026-12-10T05:54:00.000000Z',
    },
    {
      id: 4,
      title: 'family event',
      starts_at: '2026-12-04T14:16:05.000000Z',
      ends_at: '2026-12-07T08:26:00.000000Z',
    },
  ];

  assert.equal(getEventPhase(dbEvents[0], NOW_MS), 'ongoing');
  assert.equal(getEventPhase(dbEvents[1], NOW_MS), 'ongoing');
  assert.equal(getEventPhase(dbEvents[2], NOW_MS), 'ongoing');
  assert.equal(getEventPhase(dbEvents[3], NOW_MS), 'past');

  // Ongoing events must NOT appear in Past Events or receive Coming Up
  for (const ongoing of dbEvents.slice(0, 3)) {
    assert.equal(isPastEvent(ongoing, NOW_MS), false);
    assert.equal(isUpcomingEvent(ongoing, NOW_MS), false);
    assert.equal(isActiveOrUpcomingEvent(ongoing, NOW_MS), true);
  }

  // Ended event appears only in Past Events
  assert.equal(isPastEvent(dbEvents[3], NOW_MS), true);
  assert.equal(isUpcomingEvent(dbEvents[3], NOW_MS), false);
  assert.equal(isActiveOrUpcomingEvent(dbEvents[3], NOW_MS), false);
});

test('handles upcoming events, ongoing transitions, and events without end date', () => {
  const futureEvent = {
    starts_at: '2026-12-08T10:00:00Z',
    ends_at: '2026-12-08T12:00:00Z',
  };
  assert.equal(getEventPhase(futureEvent, NOW_MS), 'upcoming');
  assert.equal(isUpcomingEvent(futureEvent, NOW_MS), true);
  assert.equal(isPastEvent(futureEvent, NOW_MS), false);

  const futureNoEnd = {
    starts_at: '2026-12-07T15:00:00Z',
    ends_at: null,
  };
  assert.equal(getEventPhase(futureNoEnd, NOW_MS), 'upcoming');
  assert.equal(isUpcomingEvent(futureNoEnd, NOW_MS), true);

  const pastNoEnd = {
    starts_at: '2026-12-07T11:00:00Z',
    ends_at: null,
  };
  assert.equal(getEventPhase(pastNoEnd, NOW_MS), 'past');
  assert.equal(isPastEvent(pastNoEnd, NOW_MS), true);
  assert.equal(isUpcomingEvent(pastNoEnd, NOW_MS), false);
});

test('handles midnight and timezone offset boundaries accurately', () => {
  // 2026-12-07 23:59:59 IST = 2026-12-07T18:29:59Z
  const beforeMidnightIstMs = Date.parse('2026-12-07T18:29:59Z');
  // 2026-12-08 00:00:01 IST = 2026-12-07T18:30:01Z
  const afterMidnightIstMs = Date.parse('2026-12-07T18:30:01Z');

  // Event scheduled at 00:00:00 IST on 2026-12-08 (UTC 2026-12-07T18:30:00Z), ends 02:00 IST
  const midnightEvent = {
    starts_at: '2026-12-08T00:00:00+05:30',
    ends_at: '2026-12-08T02:00:00+05:30',
  };

  assert.equal(getEventPhase(midnightEvent, beforeMidnightIstMs), 'upcoming');
  assert.equal(getEventPhase(midnightEvent, afterMidnightIstMs), 'ongoing');

  // Raw SQL UTC string without trailing Z parses consistently as UTC
  assert.equal(
    parseEventTimestamp('2026-12-07 18:30:00'),
    Date.parse('2026-12-07T18:30:00Z')
  );

  // Explicit timezone display formatting converts UTC to IST (+05:30)
  const istTime = formatEventTime('2026-12-07T08:26:00.000000Z', 'Asia/Kolkata');
  assert.match(istTime, /1:56/i);

  const istDate = formatEventDate('2026-12-07T20:00:00.000000Z', 'Asia/Kolkata');
  assert.match(istDate, /8 December 2026/i);

  assert.equal(formatEventDateTime(null), 'Date unavailable');
});
