// Builds a calendar file with a weekly reminder for every training day.
import { KINDS } from './plan.js';
import { addDays, weekday } from './coach.js';
const CODES = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'], two = n => String(n).padStart(2, '0');
/** week: seven kinds, Monday first. time: "HH:MM". Times have no zone, so they stay put if you travel or the clocks change. */
export function calendar(week, time, now = new Date()) {
  const [hh, mm] = time.split(':').map(Number), lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Yanagi//EN', 'CALSCALE:GREGORIAN'];
  for (const kind of ['strength', 'stretch']) {
    const on = week.flatMap((k, i) => (k === kind ? [i] : [])); if (!on.length) continue;
    let d = now; while (!on.includes(weekday(d))) d = addDays(d, 1);
    lines.push('BEGIN:VEVENT', `UID:yanagi-${kind}@yanagi`, `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART:${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}T${two(hh)}${two(mm)}00`, `DURATION:PT${kind === 'strength' ? 60 : 30}M`,
      `RRULE:FREQ=WEEKLY;BYDAY=${on.map(i => CODES[i]).join(',')}`, `SUMMARY:Yanagi: ${KINDS[kind].toLowerCase()}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:Time for ${kind === 'strength' ? 'your workout' : 'stretching'}`, 'TRIGGER:-PT15M', 'END:VALARM', 'END:VEVENT');
  }
  return [...lines, 'END:VCALENDAR', ''].join('\r\n');
}
