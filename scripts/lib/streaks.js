
'use strict';

const DAY = 86400000;

function toMs(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function fromMs(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

// days: [{ date: 'YYYY-MM-DD', count: number }] from the contribution calendar.
// Dates are UTC, matching GitHub's calendar.
// If today has no contributions yet, the current streak still counts from
// yesterday, because the day is not over.
function computeStreaks(days, today = new Date().toISOString().slice(0, 10)) {
  const byDate = new Map();
  for (const d of days) {
    if (d.date > today) continue;
    byDate.set(d.date, Math.max(byDate.get(d.date) || 0, d.count));
  }

  const dates = [...byDate.keys()].sort();
  let totalContributions = 0;
  let activeDays = 0;
  let longest = { length: 0, start: null, end: null };
  let run = { length: 0, start: null, end: null };
  let prevActiveMs = null;

  for (const date of dates) {
    const count = byDate.get(date);
    totalContributions += count;
    if (count <= 0) continue;
    activeDays += 1;
    const ms = toMs(date);
    if (run.length > 0 && prevActiveMs !== null && ms - prevActiveMs === DAY) {
      run.length += 1;
      run.end = date;
    } else {
      run = { length: 1, start: date, end: date };
    }
    prevActiveMs = ms;
    if (run.length > longest.length) longest = { ...run };
  }

  const current = { length: 0, start: null, end: null };
  let cursor = toMs(today);
  if ((byDate.get(today) || 0) === 0) cursor -= DAY;
  while ((byDate.get(fromMs(cursor)) || 0) > 0) {
    current.length += 1;
    if (!current.end) current.end = fromMs(cursor);
    current.start = fromMs(cursor);
    cursor -= DAY;
  }

  return {
    current,
    longest,
    totalContributions,
    activeDays,
    firstDate: dates[0] || null,
  };
}

module.exports = { computeStreaks };
