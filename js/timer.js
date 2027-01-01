// Beeps, buzzes, and keeping the screen on during a session.
import { state } from './store.js';
let ctx = null, lock = null, wanted = false;
/** Browsers only allow sound after a tap, so this is called from the Start buttons. */
export function wake() { try { ctx ??= new AudioContext(); ctx.resume(); } catch { /* no sound here */ } }
export const audio = () => { if (!ctx) { try { ctx = new AudioContext(); } catch { /* no sound here */ } } return ctx; };
export function beep(times = 1, pitch = 660) {
  if (state.local.buzz) navigator.vibrate?.(Array(times * 2 - 1).fill(0).map((_, i) => (i % 2 ? 90 : 160)));
  if (!state.local.sound || !ctx) return;
  for (let i = 0; i < times; i++) {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + i * 0.22;
    o.frequency.value = pitch; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.2);
  }
}
async function take() { if (!wanted || lock || document.visibilityState !== 'visible') return; try { lock = await navigator.wakeLock?.request('screen'); lock?.addEventListener('release', () => { lock = null; }); if (!wanted) lock?.release(); } catch { /* the screen may dim */ } }
document.addEventListener('visibilitychange', take);
export const keepAwake = on => { wanted = on; if (on) take(); else lock?.release(); };
