// Plays a list of timed parts: fires what there is to say at the right moment, and can pause, skip and add time.
/** hooks: say(cue, part), part(part, i), done(part) when a part runs to its end, over(). `now` is a clock in ms. */
export function runner(parts, hooks, { at = 0, now = Date.now } = {}) {
  let i = Math.max(0, Math.min(at, parts.length)), gone = 0, last = 0, on = false, fired = 0, extra = 0;
  const cues = () => parts[i].cues, secs = () => parts[i].secs + extra;
  const time = c => c.t + (c.t > 1 && c.t >= parts[i].secs - 11 ? extra : 0); // the last ten seconds move with the end
  const enter = n => { i = Math.max(0, Math.min(n, parts.length)); gone = 0; fired = 0; extra = 0; last = now(); if (i < parts.length) hooks.part(parts[i], i); else { on = false; hooks.over(); } };
  return {
    get i() { return i; }, get part() { return parts[i]; }, get on() { return on; },
    get gone() { return Math.min(gone, i < parts.length ? secs() : 0); }, get left() { return i < parts.length ? Math.max(0, secs() - gone) : 0; },
    get toGo() { return parts.slice(i).reduce((n, p) => n + p.secs, 0) + extra - gone; },
    play() { if (i < parts.length) { on = true; last = now(); } }, pause() { on = false; },
    go: enter,
    /** More time in this part. What comes near its end waits too. */
    add(n) { extra += n; while (fired && time(cues()[fired - 1]) > gone) fired--; },
    tick() {
      if (!on || i >= parts.length) return;
      const t = now(), gap = t - last; last = t;
      gone += gap > 4000 ? 0 : gap / 1000; // the phone was asleep: carry on from where it stopped
      let due = null; while (fired < cues().length && time(cues()[fired]) <= gone) due = cues()[fired++];
      if (due) hooks.say(due, parts[i]);
      if (gone >= secs()) { const p = parts[i]; hooks.done(p); enter(i + 1); }
    },
  };
}
