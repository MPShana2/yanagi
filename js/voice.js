// The instructor's voice. Uses the voices already on the phone or PC, so it works offline and sends nothing anywhere.
import { state } from './store.js';
const synth = globalThis.speechSynthesis, keep = new Set(); // some browsers drop a sentence that nothing refers to
export const canSpeak = () => !!synth;
/** English voices that run on the device itself, Australian ones first. Online voices would send the words to a server. */
export const voices = () => (synth?.getVoices() ?? []).filter(v => /^en/i.test(v.lang) && v.localService !== false).sort((a, b) => rank(b) - rank(a) || a.name.localeCompare(b.name));
const rank = v => (/AU/i.test(v.lang) ? 4 : /GB|NZ/i.test(v.lang) ? 2 : 0);
synth?.getVoices(); // the first call starts loading them
/** Says something. `now` cuts off whatever is being said, for counts that have to land on time. */
export function say(text, { now = false, always = false } = {}) {
  if (!synth || (!state.local.voice && !always)) return;
  if (now && (synth.speaking || synth.pending)) synth.cancel();
  const list = voices(), voice = list.find(v => v.voiceURI === state.local.voiceId) ?? list[0];
  for (const line of text.match(/[^.!?]+[.!?]*/g) ?? []) { // short pieces, because some browsers stop long ones part-way
    if (!line.trim()) continue;
    const u = new SpeechSynthesisUtterance(line.trim()); if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = 'en-AU';
    u.rate = state.local.voiceRate; keep.add(u); u.onend = u.onerror = () => keep.delete(u); synth.speak(u);
  }
}
export const hush = () => { synth?.cancel(); keep.clear(); };
