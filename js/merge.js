// Combining logs from two devices. Pure functions, covered by the tests.
//
// A log is {sessions: {id: record}, steps: {ladder: {s: step, b: bands, u}}, checks: {id: record}, habits: {id: {n: name, cue, t: added}}, ticks: {"day/habit": record}, goals: {id: {c: challenge, d: start day}}, settings: {values, u}}.
// Every record carries `u`, the time it last changed. The newest change wins. A deleted record stays behind as {x: 1, u}.
export const VERSION = 4; // 2 added habits, 3 added mini sessions, effort and challenges, 4 added band and extra sessions
export const emptyLog = () => ({ sessions: {}, steps: {}, checks: {}, habits: {}, ticks: {}, goals: {}, settings: { values: {}, u: 0 } });

const sorted = v => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])])) : Array.isArray(v) ? v.map(sorted) : v);
export const canon = v => JSON.stringify(sorted(v));
/** A dead heat is settled the same way on every device, so they always end up agreeing. */
export const pick = (a, b) => (!a ? b : !b ? a : b.u > a.u || (b.u === a.u && canon(b) > canon(a)) ? b : a);

export function merge(a, b) {
  const out = emptyLog();
  for (const part of ['sessions', 'steps', 'checks', 'habits', 'ticks', 'goals']) for (const id of new Set([...Object.keys(a[part]), ...Object.keys(b[part])])) out[part][id] = pick(a[part][id], b[part][id]);
  out.settings = pick(a.settings, b.settings);
  return out;
}
/** One line per record, so GitHub stores small changes as small differences. */
export function encode(log) {
  const part = o => `{\n${Object.keys(o).sort().map(k => `${JSON.stringify(k)}:${canon(o[k])}`).join(',\n')}\n}`;
  return `{"app":"yanagi","v":${VERSION},\n"settings":${canon(log.settings)},\n"steps":${part(log.steps)},\n"checks":${part(log.checks)},\n"habits":${part(log.habits)},\n"ticks":${part(log.ticks)},\n"goals":${part(log.goals)},\n"sessions":${part(log.sessions)}}\n`;
}
export function decode(text) {
  let raw;
  try { raw = JSON.parse(text); } catch { throw new Error('That file isn’t a Yanagi log.'); }
  if (raw?.app !== 'yanagi') throw new Error('That file isn’t a Yanagi log.');
  if (raw.v > VERSION) throw new Error('This log comes from a newer version of the app. Update this device first.');
  const out = emptyLog();
  for (const k of Object.keys(out)) if (raw[k] && typeof raw[k] === 'object') out[k] = raw[k];
  return out;
}
