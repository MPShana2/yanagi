"""Records the instructor's lines with Kokoro, an open-source voice (Apache 2.0), and packs them into voice/<name>.bin.

    python3 -m venv /tmp/tts && /tmp/tts/bin/pip install kokoro-onnx soundfile imageio-ffmpeg
    # put kokoro-v1.0.onnx and voices-v1.0.bin in a folder (links are on the kokoro-onnx page on PyPI)
    /tmp/tts/bin/python tools/record.py <folder> heart emma michael

Lines that already have a recording are kept. Add --all to record everything again.

A pack is a 4-byte length, a JSON index {"lines": {sentence: [offset, bytes, milliseconds]}}, then the clips as Ogg Opus.
Raise PACK in js/voice.js afterwards so devices fetch the new recordings.
"""
import io, json, multiprocessing, pathlib, re, struct, subprocess, sys
import imageio_ffmpeg, numpy as np, onnxruntime, soundfile as sf
from kokoro_onnx import Kokoro

VOICES = {'heart': ('af_heart', 'en-us'), 'emma': ('bf_emma', 'en-gb'), 'michael': ('am_michael', 'en-us')}
BRIGHT = {'Go', 'New best', 'Well done', 'Nice work', 'Let’s warm up'}
# This voice adds a stray “uh” at the very end of whatever it says, so each line is said with a spare word after it, which is cut off at the pause.
SPARE = {'emma': ['. Two.', '. Okay.', '... Two.', '. Stop.', '. Now, two.', '. Good.', '... Okay.', '. Yes.']}
HARD, OPEN = re.compile(r'([tkpfs]|(?<!g)th|6|8)$'), {'Go', '2', '3', '4'}
HERE, FF = pathlib.Path(__file__).resolve().parent, imageio_ffmpeg.get_ffmpeg_exe()

def tidy(a, sr):
    """Trims silence, evens out the loudness and softens the ends."""
    n = sr // 100; level = np.sqrt(np.convolve(a * a, np.ones(n) / n, 'same')); loud = np.where(level > level.max() * .02)[0]
    a = a[max(0, loud[0] - sr // 40):loud[-1] + sr // 16].astype(np.float64); level = np.sqrt(np.convolve(a * a, np.ones(n) / n, 'same'))
    a *= .14 / np.sqrt(np.mean(a[level > level.max() * .1] ** 2)); a = np.where(np.abs(a) > .7, np.sign(a) * (.7 + .28 * np.tanh((np.abs(a) - .7) / .28)), a)
    f = sr // 200; a[:f] *= np.linspace(0, 1, f); a[-f * 4:] *= np.linspace(1, 0, f * 4); return a
def trim(a, sr, text):
    """Drops a short leftover sound after the last real one: a voiced puff after a hard ending (squat, rest, six), or a faint hiss after an open one (go)."""
    n = sr // 100; f = a[:len(a) // n * n].reshape(-1, n); level = np.sqrt((f ** 2).mean(1)); level /= level.max(); hiss = (np.diff(np.sign(f), axis=1) != 0).mean(1) > .2; end = np.where(level > .02)[0][-1] + 1
    if HARD.search(text):
        i = end
        while i > 0 and not hiss[i - 1]: i -= 1
        if 2 <= end - i <= 16 and i > end * .5: return a[:(i + 1) * n]
    elif text in OPEN:
        i = end
        while i > 0 and level[i - 1] < .15: i -= 1
        if end - i <= 16: return a[:(i + 2) * n]
    return a
def opus(a, sr):
    w = io.BytesIO(); sf.write(w, a, sr, format='WAV', subtype='PCM_16')
    return subprocess.run([FF, '-v', 'error', '-i', 'pipe:0', '-map_metadata', '-1', '-fflags', '+bitexact', '-c:a', 'libopus', '-b:a', '28k', '-application', 'voip', '-ac', '1', '-f', 'ogg', 'pipe:1'], input=w.getvalue(), stdout=subprocess.PIPE, check=True).stdout

def cut(a, sr):
    """The part before the pause that comes ahead of the spare word, or None if there was no clear pause."""
    n = sr // 100; f = a[:len(a) // n * n].reshape(-1, n); level = np.sqrt((f ** 2).mean(1)); loud = np.where(level > level.max() * .015)[0]
    for i in range(len(loud) - 1, 0, -1):
        if loud[i] - loud[i - 1] >= 18: return a[:(loud[i - 1] + 4) * n] if loud[-1] - loud[i] < 75 else None
    return None
def start(folder):
    global k; o = onnxruntime.SessionOptions(); o.intra_op_num_threads = 1
    k = Kokoro.from_session(onnxruntime.InferenceSession(f'{folder}/kokoro-v1.0.onnx', o), f'{folder}/voices-v1.0.bin')
def record(job):
    name, text = job; voice, lang = VOICES[name]; say = lambda t: k.create(t, voice=voice, speed=1.0, lang=lang); words = text.replace('’', "'"); a = None
    for spare in SPARE.get(name, []):
        b, sr = say(words + spare); a = cut(b, sr)
        if a is not None: break
    clean = a is not None or name not in SPARE
    if a is None: a, sr = say(words + ('!' if text in BRIGHT else '.'))
    a = tidy(trim(a, sr, text), sr); return text, opus(a, sr), round(len(a) / sr * 1000), clean

def packed(name):
    """The clips already recorded, so only new lines need doing."""
    f = HERE.parent / 'voice' / f'{name}.bin'
    if not f.exists(): return {}
    b = f.read_bytes(); n = struct.unpack('<I', b[:4])[0]; return {t: (b[4 + n + at:4 + n + at + size], ms) for t, (at, size, ms) in json.loads(b[4:4 + n])['lines'].items()}

def main(folder, names, redo=False):
    lines = json.loads(subprocess.run(['node', HERE / 'lines.mjs'], stdout=subprocess.PIPE, check=True).stdout); (HERE.parent / 'voice').mkdir(exist_ok=True)
    with multiprocessing.Pool(4, start, [folder]) as pool:
        for name in names:
            index, data, rough, had = {}, b'', [], {} if redo else packed(name)
            new = pool.imap(record, [(name, t) for t in lines if t not in had], 4)
            for text, clip, ms, clean in ((t, *had[t], True) if t in had else next(new) for t in lines): index[text] = [len(data), len(clip), ms]; data += clip; rough += [] if clean else [text]
            head = json.dumps({'lines': index}, ensure_ascii=False, separators=(',', ':')).encode(); (HERE.parent / 'voice' / f'{name}.bin').write_bytes(struct.pack('<I', len(head)) + head + data)
            print(name, len(index), 'lines', round(sum(x[2] for x in index.values()) / 60000, 1), 'min', round(len(data) / 1e6, 2), 'MB', f'no clean pause: {rough}' if rough else '', flush=True)
if __name__ == '__main__': main(sys.argv[1], [a for a in sys.argv[2:] if a != '--all'], '--all' in sys.argv)
