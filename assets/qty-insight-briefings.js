'use strict';
window.QTYInsightBriefings = (() => {
  function sourceStamp(title) {
    if (typeof title !== 'string') return null;
    const parts = /^(\d{4}-\d{2}-\d{2})(?:\s+(.+))?$/.exec(title);
    if (!parts) return null;
    const day = parts[1], rest = parts[2] || '';
    const date = new Date(day + 'T00:00:00Z');
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== day) return null;
    const match = /^((?:[01]\d|2[0-3]):[0-5]\d)(?:\s|$)/.exec(rest);
    if (match) return {day, time: match[1]};
    // A numeric or clock-like prefix with a malformed time is not a date-only heading.
    if (/^[\d:+.-]|^(?:오전|오후|AM|PM)\s*\d/i.test(rest)) return null;
    return {day, time: null};
  }
  function catalog(rows) {
    const counts = new Map();
    for (const row of rows) {
      if (typeof row?.id === 'string') counts.set(row.id, (counts.get(row.id) || 0) + 1);
    }
    const posts = [];
    for (const row of rows) {
      if (typeof row?.id !== 'string' || !row.id.trim() || counts.get(row.id) !== 1 || typeof row.category !== 'string' || typeof row.body !== 'string') continue;
      const stamp = sourceStamp(row.title);
      if (stamp) posts.push({...row, ...stamp});
    }
    // Keep the publisher's order for ties. Date-only entries follow timed entries on the same day.
    posts.sort((a, b) => b.day.localeCompare(a.day) || (b.time || '').localeCompare(a.time || ''));
    return {posts, excluded: rows.length - posts.length};
  }
  function timeLabel(post) {
    return post.time ? post.time + ' KST' : '시각 미기재';
  }
  return Object.freeze({catalog, timeLabel});
})();
