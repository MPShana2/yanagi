// Prints every sentence the instructor can say, as a JSON list. Used by record.py and by the tests.
import { LADDERS, LADDER_KEYS, BANDS, STRETCHES, ROUNDS, MINIS, EXTRAS } from '../js/plan.js';
import { workoutScript, miniScript, sentences, holdFor, PHRASES } from '../js/script.js';
import { emptyLog } from '../js/merge.js';

export function everyLine() {
  const out = new Set(), add = text => { for (const s of sentences(text)) out.add(s); }, heard = parts => { for (const p of parts) for (const q of p.cues) add(q.say); };
  const combos = []; for (let m = 1; m < 1 << BANDS.length; m++) combos.push(BANDS.map(b => b[0]).filter((_, i) => m >> i & 1));
  const session = (level, sets, dose, band, keys = LADDER_KEYS) => Object.fromEntries(keys.map(k => { const steps = LADDERS[k].steps, s = steps[Math.min(level, steps.length - 1)], most = s.hold ? 30 : LADDERS[k].range[1]; return [k, { s: s.id, ...(s.band && { b: band ?? s.band }), r: Array(sets).fill(null), t: Array(sets).fill(Math.min(dose, most)) }]; }));
  const top = Math.max(...LADDER_KEYS.map(k => LADDERS[k].steps.length));
  for (let level = 0; level < top; level++) for (const sets of [1, 2, 3]) heard(workoutScript({ ex: session(level, sets, 30) }));
  for (let dose = 1; dose <= 30; dose++) for (const level of [0, 1, 2]) heard(workoutScript({ ex: session(level, 1, dose) }));
  for (const band of combos) heard(workoutScript({ ex: session(0, 1, 5, band) }));
  // away from home, with the stand-in ladders, and the extra sessions
  const away = LADDER_KEYS.map(k => LADDERS[k].away ?? k), all = [{ keys: away }, ...EXTRAS.map(x => ({ keys: x.keys, m: x.id }))];
  for (const { keys, m } of all) for (const sets of [1, 2, 3]) for (const level of [0, 1]) for (let dose = 1; dose <= 30; dose++) heard(workoutScript({ ex: session(level, sets, dose, null, keys), m }));
  for (const band of combos) for (const { keys, m } of all) heard(workoutScript({ ex: session(0, 1, 5, band, keys), m }));
  for (let level = 0; level < top; level++) { const log = emptyLog(); for (const k of LADDER_KEYS) { const s = LADDERS[k].steps; log.steps[k] = { s: s[Math.min(level, s.length - 1)].id, u: 1 }; } for (const m of MINIS) for (const away of [false, true]) heard(miniScript(m, log, { away })); }
  for (const s of STRETCHES) add(`${s.n}. ${s.c.join(' ')}`); for (const secs of ROUNDS) add(holdFor(secs)); for (const t of Object.values(PHRASES)) add(t);
  return [...out].sort();
}
if (process.argv[1]?.endsWith('lines.mjs')) console.log(JSON.stringify(everyLine(), null, 0));
