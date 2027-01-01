// The training plan: what the sessions are made of. No personal data lives here.
// Based on r/bodyweightfitness's Recommended Routine and "Starting to Stretch", fitted to a bar, rings and tube bands.

const yt = (id, t) => `https://www.youtube.com/watch?v=${id}${t ? `&t=${t}` : ''}`;
export const videoFor = s => s.v ?? `https://www.youtube.com/results?search_query=${encodeURIComponent(`${s.q ?? s.n} form`)}`;

/** The tube set: printed pounds, and the colour of the tube. */
export const BANDS = [[10, 'Yellow'], [20, 'Red'], [30, 'Blue'], [40, 'Green'], [50, 'Black']];
/** Which tubes make up a load. Bands are stored as the list of printed pounds. */
export const bandName = list => (list?.length ? list.map(lb => BANDS.find(b => b[0] === lb)?.[1] ?? `${lb} lb`).join(' + ') : 'No band');
export const bandLoad = list => (list ?? []).reduce((a, b) => a + b, 0);
/** The next load up, in 10 lb steps, using the fewest tubes. Null once the whole set is in use. */
export function nextBand(list) {
  const want = bandLoad(list) + 10;
  const all = BANDS.map(b => b[0]), fits = [];
  for (let m = 1; m < 1 << all.length; m++) { const c = all.filter((_, i) => m >> i & 1); if (bandLoad(c) === want) fits.push(c); }
  return fits.sort((a, b) => a.length - b.length)[0] ?? null;
}

// Step fields: id, n name, c cues, v video, hold (seconds rather than reps), side (each side), band (starting tubes), kit.
const HOLD = [10, 30], MAIN = [5, 8], CORE = [8, 12];
export const LADDERS = {
  pull: { name: 'Pull-up', range: MAIN, why: 'Back, biceps and grip', steps: [
    { id: 'scap', n: 'Scapular pulls', c: ['Hang from the bar with straight arms.', 'Pull your shoulder blades down and together, without bending your elbows.', 'Pause, then let your shoulders rise slowly.'] },
    { id: 'arch', n: 'Arch hang', hold: true, v: 'https://youtu.be/C995b3KLXS4?t=7', c: ['From a hang, pull your shoulder blades down and back.', 'Lift your chest towards the bar and arch your upper back.', 'Keep your arms straight the whole time.'] },
    { id: 'pullneg', n: 'Pull-up negatives', c: ['Step or jump so your chin is over the bar.', 'Lower as slowly as you can, aiming for 5 seconds or more.', 'Finish in a full hang, then step back up.'] },
    { id: 'pullup', n: 'Pull-ups', c: ['Start each rep from a full hang.', 'Drive your elbows down to your ribs until your chin clears the bar.', 'Don’t swing or kick.'] },
    { id: 'pullring', n: 'Ring pull-ups', c: ['Let the rings turn freely as you pull.', 'Keep them close to your shoulders at the top.', 'Lower under control to a full hang.'] },
    { id: 'pullhigh', n: 'Chest-to-bar pull-ups', c: ['Pull until your collarbone touches the bar.', 'Keep your ribs down and legs still.', 'Stop the set when you can no longer touch.'] },
  ] },
  squat: { name: 'Squat', range: MAIN, why: 'Thighs, glutes and ankle mobility', steps: [
    { id: 'sqassist', n: 'Assisted squat', v: yt('OuR_Fp7AB0c'), c: ['Hold the ring straps in front of you for balance.', 'Sit down until your hips are below your knees.', 'Use your arms a little less each week.'] },
    { id: 'squat', n: 'Squat', v: yt('zJBLDJMJiDE'), c: ['Press your big toe and heel into the floor.', 'Push your knees out in line with your toes.', 'Go as low as you can, then stand fully upright.'] },
    { id: 'split', n: 'Split squat', side: true, c: ['Take a long stance and keep it for the whole set.', 'Drop your back knee straight down to just above the floor.', 'Push up through your front heel.'] },
    { id: 'bulgarian', n: 'Bulgarian split squat', side: true, v: yt('kkdmHTASZg8', 75), c: ['Rest your back foot on a bench or chair.', 'Lower until your front thigh is level or below.', 'Keep your front knee over your toes.'] },
    { id: 'shrimp1', n: 'Beginner shrimp squat', side: true, v: yt('TKt0-c83GSc', 189), c: ['Stand on one leg with the other foot behind you.', 'Lower until your back knee and toes touch the floor together.', 'Lift both at the same moment to stand.'] },
    { id: 'shrimp2', n: 'Intermediate shrimp squat', side: true, c: ['Only your back knee touches the floor, not your toes.', 'Reach your arms forward to balance.', 'Put a folded mat under your knee.'] },
    { id: 'shrimp3', n: 'Advanced shrimp squat', side: true, c: ['Hold your back heel in your hand.', 'Lower until only the knee touches.', 'Keep your chest up and your front heel down.'] },
  ] },
  dip: { name: 'Dip', range: MAIN, why: 'Chest, triceps and shoulder stability', steps: [
    { id: 'suphalf', n: 'Ring support, feet down', hold: true, q: 'feet assisted ring support hold', c: ['Set the rings at hip height and keep your toes on the floor.', 'Lock your elbows and push your shoulders down.', 'Take a little more weight on your hands each week.'] },
    { id: 'support', n: 'Ring support hold', hold: true, c: ['Feet off the floor, arms straight, rings close to your hips.', 'Push your shoulders away from your ears.', 'Turn the rings slightly outward once you’re steady.'] },
    { id: 'dipfeet', n: 'Feet-assisted ring dips', q: 'feet assisted ring dips', c: ['Keep your feet on the floor in front and use them only as much as you need.', 'Lower until your shoulders are level with your elbows.', 'Keep the rings close to your body.'] },
    { id: 'dipneg', n: 'Ring dip negatives', c: ['Start in a steady support with straight arms.', 'Lower for 5 seconds, keeping the rings close.', 'Put your feet down and step back to the top.'] },
    { id: 'dip', n: 'Ring dips', c: ['Lower until your shoulders are below your elbows.', 'Press to straight arms at the top of each rep.', 'Keep your elbows pointing back, not out.'] },
    { id: 'diprto', n: 'Ring dips, turned out at the top', q: 'RTO ring dips', c: ['Turn the rings out to face forward at the top of every rep.', 'Pause there for a second.', 'Lower under control.'] },
  ] },
  hinge: { name: 'Hinge', range: MAIN, why: 'Hamstrings, glutes and lower back', steps: [
    { id: 'rdl', n: 'Band Romanian deadlift', band: [30], c: ['Stand on the middle of the tube with a handle in each hand.', 'Push your hips back with a flat back and soft knees.', 'Stop when your hamstrings are tight, then squeeze your glutes to stand.'] },
    { id: 'sldl', n: 'Single-leg deadlift', side: true, v: yt('iDV8r5u6En0'), c: ['Hinge on one leg and let the other rise behind you.', 'Keep your hips square to the floor.', 'Hold a ring strap lightly if balance is the limit.'] },
    { id: 'ringcurl', n: 'Ring hamstring curl', q: 'gymnastic rings hamstring curl', c: ['Lie on your back with your heels in the low rings.', 'Lift your hips and keep them up for the whole set.', 'Pull your heels in, then straighten slowly.'] },
    { id: 'ringcurl1', n: 'Ring hamstring curl, one leg down', side: true, q: 'single leg eccentric ring hamstring curl', c: ['Curl in with both legs.', 'Take one heel out and straighten slowly with the other.', 'Keep your hips high.'] },
    { id: 'nordicneg', n: 'Nordic curl negatives', c: ['Kneel on a mat with your ankles held down by something that can’t move.', 'Stay straight from knees to head and lower as slowly as you can.', 'Catch yourself with your hands and push back up.'] },
    { id: 'nordic', n: 'Nordic curl', c: ['Lower under control all the way.', 'Pull back up with your hamstrings, and help with a light push if needed.', 'Don’t bend at the hips.'] },
  ] },
  row: { name: 'Row', range: MAIN, why: 'Upper back and rear shoulders', steps: [
    { id: 'rowup', n: 'Upright ring row', q: 'upright ring row beginner', c: ['Stand nearly upright and lean back on straight arms.', 'Pull the rings to your ribs and squeeze your shoulder blades.', 'Keep your body in one straight line.'] },
    { id: 'rowinc', n: 'Incline ring row', v: yt('LR2EnFWpVao'), c: ['Walk your feet forward to about 45 degrees.', 'Lead with your elbows, close to your sides.', 'Each step forward with your feet makes it harder.'] },
    { id: 'rowflat', n: 'Horizontal ring row', v: yt('dvkIaarnf0g'), c: ['Lower the rings so your body is level at the top.', 'Keep your hips up.', 'Touch the rings to your ribs on every rep.'] },
    { id: 'rowwide', n: 'Wide ring row', v: yt('1yMRvsuk9Xg'), c: ['Pull with your elbows out wide.', 'Bring your hands level with your chest.', 'Lower slowly to straight arms.'] },
    { id: 'rowfeet', n: 'Ring row, feet raised', q: 'feet elevated ring row', c: ['Put your heels on a chair or bench.', 'Keep a straight line from heels to head.', 'Pause for a second at the top.'] },
  ] },
  push: { name: 'Push-up', range: MAIN, why: 'Chest, shoulders and triceps', steps: [
    { id: 'pushwall', n: 'Wall push-up', c: ['Hands on a wall at chest height.', 'Keep your body straight and lower your chest to the wall.', 'Push until your shoulder blades spread apart.'] },
    { id: 'pushinc', n: 'Incline push-up', v: 'https://youtu.be/4dF1DOWzf20?t=236', c: ['Hands on a bench, chair or low rack bar that can’t slide.', 'Keep your elbows at about 45 degrees.', 'Use a lower surface as you get stronger.'] },
    { id: 'pushup', n: 'Push-up', v: yt('IODxDxX7oi4'), c: ['Squeeze your glutes and keep your ribs down.', 'Lower until your chest is just off the floor.', 'Push all the way to spread shoulder blades.'] },
    { id: 'pushdia', n: 'Diamond push-up', v: yt('_4EGPVJuqfA'), c: ['Hands together under your chest.', 'Keep your elbows close to your body.', 'If your wrists complain, move your hands slightly apart.'] },
    { id: 'pushring', n: 'Ring push-up', c: ['Set the rings just above the floor.', 'Keep them steady and close to your chest.', 'Turn your hands out slightly at the top.'] },
    { id: 'pushppp', n: 'Pseudo planche push-up', v: yt('Cdmg0CfMZeo'), c: ['Point your fingers out to the side, with your hands by your waist.', 'Lean forward and stay leaning for the whole set.', 'Lean further to make it harder.'] },
  ] },
  core1: { name: 'Anti-extension', range: CORE, why: 'Front of the core', steps: [
    { id: 'plank', n: 'Plank', hold: true, v: yt('44ScXWFaVBs'), c: ['Elbows under your shoulders.', 'Tuck your hips under and squeeze your glutes.', 'Stop when your lower back starts to sag.'] },
    { id: 'rollknee', n: 'Kneeling ring rollout', v: yt('LBUfnmugKLw'), c: ['Kneel with the rings at about hip height.', 'Reach forward with straight arms, hips tucked.', 'Only go as far as you can with a flat back.'] },
    { id: 'rollfoot', n: 'Standing ring rollout', c: ['Start with the rings high and lower them over time.', 'Move as one straight piece from heels to hands.', 'Pull back with your core, not your hips.'] },
  ] },
  core2: { name: 'Anti-rotation', range: CORE, why: 'Sides of the core', steps: [
    { id: 'pallof', n: 'Band Pallof press', side: true, band: [10], v: yt('AH_QZLm_0-s'), c: ['Fix the tube to the rack at chest height and stand side-on.', 'Press your hands straight out and hold for a second.', 'Don’t let the band turn you.'] },
  ] },
  core3: { name: 'Extension', range: CORE, why: 'Lower back and glutes', steps: [
    { id: 'archhold', n: 'Arch hold', hold: true, q: 'arch body hold superman', c: ['Lie face down with your arms by your sides or overhead.', 'Lift your chest and legs a little way off the floor.', 'Squeeze your glutes and look at the floor.'] },
    { id: 'revhyper', n: 'Reverse hyperextension', v: yt('ZeRsNzFcQLQ'), c: ['Lie over a sturdy table or bench with your legs hanging.', 'Lift your legs until they’re level with your body.', 'Lower slowly, without swinging.'] },
  ] },
};
export const LADDER_KEYS = Object.keys(LADDERS);
export const stepIndex = (key, id) => Math.max(0, LADDERS[key].steps.findIndex(s => s.id === id));
export const rangeOf = (key, step) => (step.hold ? HOLD : LADDERS[key].range);

export const SETS = 3, SHORT_SETS = 2, MIN_SETS = 1;
/** Exercises done in turn, with a rest after every set. */
export const BLOCKS = [
  { id: 'p1', name: 'First pair', keys: ['pull', 'squat'], rest: 90 },
  { id: 'p2', name: 'Second pair', keys: ['dip', 'hinge'], rest: 90 },
  { id: 'p3', name: 'Third pair', keys: ['row', 'push'], rest: 90 },
  { id: 'core', name: 'Core', keys: ['core1', 'core2', 'core3'], rest: 60 },
];

/** `from` is [ladder, step]: the warm-up joins in once you've reached that step. */
export const WARMUP = [
  { id: 'w-band', n: 'Shoulder band circles', dose: '5–10 reps', v: yt('Vwn5hSf3WEg'), c: 'Hold the yellow tube wide and take it over your head and behind you with straight arms.' },
  { id: 'w-sky', n: 'Squat sky reaches', dose: '5–10 reps', v: 'https://youtu.be/lbozu0DPcYI?t=42', c: 'Sit in a deep squat and reach one arm up at a time. Hold a ring strap if you tip back.' },
  { id: 'w-wrist', n: 'Wrist prep', dose: '10 reps each way', v: yt('mSZWSQSSEjE'), c: 'On hands and knees, rock gently over your wrists in each direction.' },
  { id: 'w-bug', n: 'Dead bugs', dose: '30 seconds', c: 'On your back, lower the opposite arm and leg while your lower back stays on the floor.', q: 'dead bug exercise' },
  { id: 'w-arch', n: 'Arch hangs', dose: '10 reps', from: ['pull', 'pullneg'], v: 'https://youtu.be/C995b3KLXS4?t=7', c: 'Pull into the arch and relax back to a hang.' },
  { id: 'w-sup', n: 'Ring support hold', dose: '30 seconds', from: ['dip', 'dipneg'], c: 'Straight arms, shoulders down.' },
  { id: 'w-squat', n: 'Easy squats', dose: '10 reps', from: ['squat', 'bulgarian'], c: 'Use an earlier squat step that feels light.' , q: 'bodyweight squat' },
  { id: 'w-hinge', n: 'Easy hinges', dose: '10 reps', from: ['hinge', 'ringcurl'], c: 'Single-leg deadlifts with no weight.', q: 'single leg deadlift bodyweight' },
];

/** Every stretch: three rounds of ten small pulses, then a hold that gets longer. */
export const ROUNDS = [10, 20, 30], PULSE = 10;
export const STRETCHES = [
  { id: 's-back', n: 'Shoulder backbend', area: 'upper', c: ['Hold the yellow tube or a stick overhead, hands shoulder width.', 'Keep your body straight and ribs down.', 'Take your arms back as far as they’ll go.'], q: 'shoulder extension overhead flexibility stretch' },
  { id: 's-spine', n: 'Upper-back backbend', area: 'upper', c: ['Put your palms on your shoulder blades, elbows up.', 'Lean back from your upper back only.', 'Keep your lower back still.'], q: 'thoracic extension stretch' },
  { id: 's-clasp', n: 'Rear hand clasp', area: 'upper', side: true, c: ['One hand over your shoulder, the other up your back.', 'Hold a tube between your hands if they don’t meet.', 'Gently pull them together.'], q: 'shoulder stretch behind back with band' },
  { id: 's-cross', n: 'Lying cross', area: 'upper', side: true, c: ['Start on hands and knees.', 'Slide one arm under your body until that shoulder rests on the floor.', 'Let your chest turn and sink.'], q: 'thread the needle stretch' },
  { id: 's-wrist', n: 'Wrist and biceps stretch', area: 'upper', side: true, c: ['Palm on a wall, fingers pointing back.', 'Keep your arm straight.', 'Turn your chest away from the wall.'], q: 'wall biceps wrist stretch' },
  { id: 's-pike', n: 'One-leg pike', area: 'lower', side: true, c: ['Rest one heel on a chair with the knee straight.', 'Lean forward from your hips with a flat back.', 'You should feel it in the back of your thigh.'], q: 'standing single leg pike hamstring stretch' },
  { id: 's-lunge', n: 'Kneeling lunge', area: 'lower', side: true, c: ['Kneel with one foot well out in front.', 'Tuck your hips under before you lean in.', 'Keep your chest up.'], q: 'kneeling hip flexor stretch' },
  { id: 's-pancake', n: 'Pancake', area: 'lower', c: ['Sit with your legs wide and knees pointing up.', 'Tip forward from your hips, not your back.', 'Sit on a folded towel if your back rounds.'], q: 'pancake stretch beginner' },
  { id: 's-butterfly', n: 'Butterfly', area: 'lower', c: ['Sit with the soles of your feet together.', 'Hold your ankles and sit tall.', 'Lean forward with a straight back.'], q: 'butterfly stretch' },
  { id: 's-calf', n: 'Calf stretch', area: 'lower', side: true, c: ['Step one foot back with the heel down.', 'Push your front knee forward.', 'Keep your back leg straight.'], q: 'standing calf stretch' },
];
/** Short stretches at the end of a strength day, while you're warm. */
export const COOLDOWN = ['s-back', 's-pike', 's-lunge'];

/** Simple measurements, taken every few weeks, that show flexibility changing. `up` means bigger is better. */
export const CHECKS = [
  { id: 'toe', n: 'Toe touch', unit: 'cm', up: true, how: 'Stand with straight knees and reach down. Measure from your fingertips to the floor and enter it as a minus number. Flat on the floor is 0. Past a step’s edge is a plus number.' },
  { id: 'fly', n: 'Butterfly', unit: 'cm', up: false, how: 'Sit in the butterfly with a straight back. Measure from your knee to the floor, and use the higher knee.' },
  { id: 'wall', n: 'Overhead reach', unit: 'cm', up: false, how: 'Lie on your back with your ribs down and arms straight overhead. Measure from your wrists to the floor.' },
];

export const KINDS = { strength: 'Strength', stretch: 'Stretch', rest: 'Rest' };

/** Mini sessions, for a few spare minutes. Parts are [kind, id, seconds]: a warm-up move, a stretch, or one set on a ladder. */
export const MINIS = [
  { id: 'desk', n: 'Desk reset', why: 'Undo a morning of sitting. Needs the yellow tube.', when: [0, 14], parts: [['warm', 'w-band'], ['stretch', 's-spine', 20], ['stretch', 's-clasp', 20], ['stretch', 's-calf', 20]] },
  { id: 'bar', n: 'Bar break', why: 'One easy set on the bar, then the legs.', when: [9, 20], parts: [['ladder', 'pull'], ['ladder', 'squat']] },
  { id: 'push', n: 'Strength snack', why: 'One set each of push, squat and core.', when: [6, 19], parts: [['ladder', 'push'], ['ladder', 'squat'], ['ladder', 'core1']] },
  { id: 'hips', n: 'Hips and hamstrings', why: 'For stiff legs after a day of sitting or standing.', when: [11, 21], parts: [['stretch', 's-lunge', 30], ['stretch', 's-pike', 30]] },
  { id: 'tired', n: 'Worn-out evening', why: 'One strength move and two stretches, then you’re done.', when: [16, 22], parts: [['ladder', 'push'], ['stretch', 's-lunge', 30], ['stretch', 's-cross', 30]] },
  { id: 'bed', n: 'Before bed', why: 'Slow floor stretches to wind down.', when: [20, 24], parts: [['stretch', 's-cross', 30], ['stretch', 's-butterfly', 45], ['stretch', 's-pancake', 45]] },
];

/** Monday first. */
export const DEFAULT_WEEK = ['strength', 'stretch', 'strength', 'rest', 'strength', 'stretch', 'rest'];

/** Optional challenges. Either a number of sessions in 30 days, a step to reach on a ladder, or a flexibility mark. */
export const CHALLENGES = [
  { id: 'pullup', n: 'My first pull-up', why: 'Climb the pull-up ladder until you log one full pull-up. There’s no deadline, because it takes as long as it takes.', ladder: 'pull', step: 'pullup', reps: 1, unit: 'steps' },
  { id: 'minis', n: '20 minis in 30 days', why: 'Small sessions, often. A good one for busy weeks.', count: 'mini', of: 20, days: 30, unit: 'minis' },
  { id: 'pushup', n: 'Eight full push-ups', why: 'Work up from the wall to eight clean push-ups in one set.', ladder: 'push', step: 'pushup', reps: 8, unit: 'steps' },
  { id: 'toes', n: 'Touch the floor', why: 'Reach the floor with straight knees. Add a flexibility check in Log to see how close you are.', check: 'toe', reach: 0, unit: 'check' },
  { id: 'bend', n: '8 stretch sessions in 30 days', why: 'About two a week. Upper or lower body only counts too.', count: 'stretch', of: 8, days: 30, unit: 'sessions' },
  { id: 'strong', n: '8 strength sessions in 30 days', why: 'About two a week. Shorter and minimum workouts count too.', count: 'strength', of: 8, days: 30, unit: 'sessions' },
];

/** Small daily habits that support the training. Each comes with something everyday to tie it to. */
export const HABIT_IDEAS = [
  { n: 'Do one mini session', cue: 'While the kettle boils' },
  { n: 'Walk for 10 minutes', cue: 'After lunch' },
  { n: 'Stretch for 5 minutes', cue: 'After I brush my teeth at night' },
  { n: 'Drink a glass of water', cue: 'When I sit down to each meal' },
  { n: 'Eat protein and a vegetable', cue: 'At dinner' },
  { n: 'Screens away 30 minutes before bed', cue: 'When I plug my phone in to charge' },
  { n: 'Hang from the bar for 30 seconds', cue: 'When I walk past the rack' },
];
