// The instructor's voice. Plays recordings made with an open-source AI voice, one clip per sentence, so it sounds the same
// on every device and works offline. The device's own voices are the fallback, and can be chosen in Settings.
import { state, kept, keep } from './store.js';
import { audio } from './timer.js';
import { sentences } from './script.js';

const PACK = 2; // raise this after recording again
export const RECORDED = [['heart', 'Heart, American woman'], ['emma', 'Emma, British woman'], ['michael', 'Michael, American man']];
const synth = globalThis.speechSynthesis, held = new Set(); // some browsers drop a sentence that nothing refers to

/** Which recording is chosen, or null for one of the device's own voices. */
export const chosen = () => { const id = state.local.voiceId; return !id ? 'heart' : id.startsWith('rec:') ? id.slice(4) : null; };
export const canSpeak = () => !!synth || !!pack;

/* ---------- recordings ---------- */
let pack = null, loading = null; // {name, index, data}
/** Reads a pack: a 4-byte length, a JSON index, then the clips. */
export function unpack(buffer) { const n = new DataView(buffer).getUint32(0, true); return { index: JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, n))).lines, data: buffer.slice(4 + n) }; }
/** Gets the chosen recordings ready: from this device if they're here, otherwise by downloading them once. */
export function loadVoice() {
  const name = chosen(); if (!name || pack?.name === name) return Promise.resolve(!!name);
  if (loading?.name === name) return loading.done;
  const work = (async () => {
    try {
      let got = await kept('voice');
      if (got?.name !== name || got.v !== PACK) try {
        const res = await fetch(`voice/${name}.bin?${PACK}`); if (!res.ok) throw new Error(res.status); const now = { name, v: PACK, body: await res.arrayBuffer() }; unpack(now.body); got = now; if (chosen() === name) await keep('voice', got).catch(() => {});
      } catch (e) { if (got?.name !== name) throw e; } // no connection: older recordings of this voice still cover most lines
      if (chosen() !== name) return false;
      pack = { name, ...unpack(got.body) }; clips.clear(); return true;
    } catch { return false; } finally { if (loading?.name === name) loading = null; }
  })();
  loading = { name, done: work }; return work;
}
const clips = new Map();
function clip(text) {
  const at = pack.index[text], ctx = audio(); if (!at || !ctx) return null;
  const key = `${pack.name}/${text}`; let c = clips.get(key); clips.delete(key); c ??= ctx.decodeAudioData(pack.data.slice(at[0], at[0] + at[1])).catch(() => null); clips.set(key, c);
  if (clips.size > 60) clips.delete(clips.keys().next().value); return c;
}
/** Decodes what's coming up, so counts land on time. */
export function prepare(texts) { if (pack && pack.name === chosen() && state.local.voice) for (const t of texts.flatMap(sentences)) clip(t); }

let turn = 0, queue = Promise.resolve(), until = 0, playing = new Set(), out = null;
const quiet = () => { turn++; for (const s of playing) { try { s.stop(); } catch { /* already over */ } } playing.clear(); until = 0; queue = Promise.resolve(); };
function speaker(ctx) { // a limiter keeps the louder setting clean
  if (out?.ctx !== ctx) { const gain = ctx.createGain(), limit = ctx.createDynamicsCompressor(); limit.threshold.value = -6; limit.ratio.value = 12; limit.attack.value = 0.003; gain.connect(limit).connect(ctx.destination); out = { ctx, gain }; }
  out.gain.gain.value = state.local.voiceLoud; return out.gain;
}
function play(list) {
  const ctx = audio(), mine = turn, waiting = list.map(clip);
  queue = queue.then(async () => { for (const c of waiting) { const buffer = await c; if (mine !== turn) return; if (!buffer) continue;
    const s = ctx.createBufferSource(), at = Math.max(ctx.currentTime + 0.01, until); s.buffer = buffer; s.connect(speaker(ctx)); s.onended = () => playing.delete(s); playing.add(s); s.start(at); until = at + buffer.duration + GAP; } });
}
/** Silence between sentences, in seconds. */
export const GAP = 0.18;

/* ---------- the device's own voices ---------- */
const rank = v => (/AU/i.test(v.lang) ? 4 : /GB|NZ/i.test(v.lang) ? 2 : 0);
/** English voices that run on the device itself, Australian ones first. Online voices would send the words to a server. */
export const voices = () => (synth?.getVoices() ?? []).filter(v => /^en/i.test(v.lang) && v.localService !== false).sort((a, b) => rank(b) - rank(a) || a.name.localeCompare(b.name));
synth?.getVoices(); // the first call starts loading them
function speak(text) {
  const list = voices(), voice = list.find(v => v.voiceURI === state.local.voiceId) ?? list[0];
  for (const line of sentences(text)) {
    const u = new SpeechSynthesisUtterance(line); if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = 'en-AU';
    u.rate = state.local.voiceRate; u.volume = 1; held.add(u); u.onend = u.onerror = () => held.delete(u); synth.speak(u);
  }
}

/** Says something. `now` cuts off whatever is being said, for counts that have to land on time. */
export function say(text, { now = false, always = false } = {}) {
  if (!state.local.voice && !always) return;
  if (now) hush();
  const list = sentences(text);
  if (chosen() && pack?.name === chosen() && audio() && list.every(s => pack.index[s])) play(list);
  else if (synth) speak(text); // the recording isn't here yet
}
export function hush() { quiet(); if (synth && (synth.speaking || synth.pending)) synth.cancel(); held.clear(); }
