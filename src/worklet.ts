import {
  BeatsPerLoop,
  BeatsPerMeasure,
  AudioStateIndex,
  Instrument,
  LooperTrack,
  LooperTrackStateIndex,
  PostRollBeats,
  SlotsPerLooperTrack,
  TicksPerBeat,
  TicksPerLoop,
  type AudioState,
  type GeneratorMessage,
} from "./audio-protocol";
import {
  cos,
  exp,
  f32,
  floor,
  forMap,
  max,
  min,
  PI,
  random,
  sin,
  tanh,
} from "./math";
const len = (t?: { length: number }): number => t?.length || 0;

const rate = sampleRate;
const smoothing = (seconds: number) => 1 - exp(-1 / (rate * seconds));

// Instrument parameters
const guitarTuning = [82.41, 110, 146.83, 196, 246.94, 329.63];
const guitarSmoothing = 0.5;
const guitarDecay = 0.997;
const guitarAttackSamples = 500;
const guitarLowestStringRange = 2;
const guitarLifetimeSeconds = 30;

const windLowPass = 0.1;
const windBandPass = 0.1;
const windLevel = 0.03;

const kickLifetimeSeconds = 1;
const kickBaseFrequency = 50;
const kickPitchSweep = 140;
const kickPitchDecay = 35;
const kickAmplitudeDecay = 9;
const kickClickLevel = 0.3;
const kickClickDecay = 180;

const clapLifetimeSeconds = 1.6;
const clapLowFilter = 0.08;
const clapBandFilter = 0.35;
const clapBurstEndSeconds = 0.045;
const clapBurstSpacingSeconds = 0.015;
const clapBurstDecay = 260;
const clapAttackDecay = 8;
const clapTailLevel = 0.3;
const clapTailDecay = 10;
const clapLevel = 4;

const cymbalFrequencies = [421, 563, 727, 941, 1259, 1601];
const cymbalPitchScales = [1.4, 1.4, 1.15];
const cymbalLifetimeSeconds = [0.25, 1.2, 2.5];
const cymbalDecay = [35, 7, 2.2];
const cymbalAttackSeconds = 0.002;
const cymbalHighPassFilter = [0.08, 0.08, 0.16];
const cymbalToneLevel = [0.1, 0.08, 0.045];
const cymbalNoiseLevel = [0.7, 0.8, 1];

const bassAttackSeconds = 0.012;
const bassReleaseSeconds = 0.18;
const bassPortamentoSeconds = 0.025;
const bassSawLevel = 0.75;
const bassSubLevel = 0.55;
const bassFilterBaseFrequency = 180;
const bassFilterSweep = 1800;
const bassFilterDecay = 12;
const bassFilterResonance = 0.75;
const bassDrive = 1.8;
const bassLevel = 0.8;
const bassAttack = smoothing(bassAttackSeconds);
const bassRelease = smoothing(bassReleaseSeconds);
const bassPortamento = smoothing(bassPortamentoSeconds);

const choirVoiceCount = 7;
const choirAttackSeconds = 0.35;
const choirReleaseSeconds = 1.6;
const choirFormantGlideSeconds = 0.08;
const choirResonatorGlideSeconds = 0.14;
const choirDetune = 0.006;
const choirFormantFrequencies = [
  [530, 1840, 2480],
  [570, 840, 2410],
  [730, 1090, 2440],
  [270, 2290, 3010],
];
const choirFormantResonances = [
  [0.98, 0.985, 0.97],
  [0.99, 0.99, 0.975],
  [0.985, 0.98, 0.97],
  [0.975, 0.987, 0.975],
];
const choirFormantLevels = [
  [0.55, 1.35, 0.55],
  [0.45, 1.2, 0.55],
  [1, 1, 0.45],
  [0.25, 1.65, 0.8],
];
const choirVowelLevels = [1.05, 1.2, 1, 1.05];
const choirDrive = 1.2;
const choirLevel = 0.9;
const choirAttack = smoothing(choirAttackSeconds);
const choirRelease = smoothing(choirReleaseSeconds);
const choirFormantGlide = smoothing(choirFormantGlideSeconds);
const choirResonatorGlide = smoothing(choirResonatorGlideSeconds);
const choirFormantCoefficients = choirFormantFrequencies.map(
  (frequencies, vowel) =>
    frequencies.map(
      (frequency, index) =>
        2 *
        choirFormantResonances[vowel][index] *
        cos((2 * PI * frequency) / rate),
    ),
);

const effectFilterMinimumFrequency = 200;
const effectFilterFrequencyRange = 20;
const effectSmoothing = 0.001;
const effectDelaySeconds = [0.36, 0.48];
const effectDelayFeedbackFilter = 0.02;
const effectFlangerLength = (rate * 0.02) | 0;
const effectFlangerMinimumDelay = rate * 0.0005;
const effectFlangerDepth = rate * 0.01;
const effectFlangerMinimumRate = 0.08;
const effectFlangerRateRange = 1.2;

interface GuitarString {
  buf: Float32Array;
  red: number;
  wrte: number;
  age: number;
  frequency: number;
}

interface CymbalVoice {
  age: number;
  phases: number[];
  low: number;
  velocity: number;
}

interface ChoirVoice {
  steps: number[];
  phases: number[];
  detunedPhases: number[];
  resonator1: number[];
  resonator2: number[];
  lvl: number;
  velocity: number;
  gate: boolean;
}

const strings = guitarTuning.map((frequency, index): GuitarString => {
  const length =
    ((rate / frequency) * (index ? 1 : guitarLowestStringRange)) | 0;
  return {
    buf: f32(length),
    red: 0,
    wrte: 0,
    age: Infinity,
    frequency,
  };
});
let guitarNoise = 1;
let windLow = 0,
  windBand = 0,
  windGustA = 0,
  windGustB = 0;
const cymbals = cymbalPitchScales.map(
  (): CymbalVoice => ({
    age: Infinity,
    phases: cymbalFrequencies.map(() => 0),
    low: 0,
    velocity: 0,
  }),
);
const choirs = forMap(
  choirVoiceCount,
  (): ChoirVoice => ({
    steps: [],
    phases: [],
    detunedPhases: [],
    resonator1: [0, 0, 0],
    resonator2: [0, 0, 0],
    lvl: 0,
    velocity: 0,
    gate: false,
  }),
);
let kickAge = Infinity,
  kickPhase = 0,
  kickVelocity = 0;
let clapAge = Infinity,
  clapVelocity = 0,
  clapLow = 0,
  clapBand = 0;
let bassFrequency = 65.41,
  bassTarget = bassFrequency;
let bassPhase = 0,
  bassSubPhase = 0;
let bassAge = 0,
  bassLevelState = 0,
  bassVelocity = 0,
  bassGate = false;
let bassLow = 0,
  bassBand = 0;
let choirTargetLevel = choirVowelLevels[2],
  choirCurrentLevel = choirTargetLevel;
const choirTargetCoefficients = [...choirFormantCoefficients[2]];
const choirTargetResonances = [...choirFormantResonances[2]];
const choirTargetLevels = [...choirFormantLevels[2]];
const choirCurrentCoefficients = [...choirFormantCoefficients[2]];
const choirCurrentResonances = [...choirFormantResonances[2]];
const choirCurrentLevels = [...choirFormantLevels[2]];
let effectFilterTarget = 0.5,
  effectFilter = 0.5,
  effectFilterMixTarget = 0;
let effectFilterMix = 0,
  effectFilterLow = 0,
  effectFilterBand = 0;
let effectFilterDampingTarget = 1,
  effectFilterDamping = 1;
const effectDelayLength = (rate * 0.5) | 0;
const effectDelayBuffers = [f32(effectDelayLength), f32(effectDelayLength)];
const effectDelayTaps = [0, 0];
const effectDelayLows = [0, 0];
let effectDelayWrite = 0,
  effectDelayMixTarget = 0.24,
  effectDelayMix = 0.24;
let effectDelayFeedbackTarget = 0.45,
  effectDelayFeedback = 0.45;
let effectFlangerXTarget = 0,
  effectFlangerX = 0;
let effectFlangerYTarget = 0,
  effectFlangerY = 0,
  effectFlangerPhase = 0;
const effectFlangerBuffer = f32(effectFlangerLength);
let effectFlangerWrite = 0;
let songBpm = 100,
  songBeat = 0,
  loopTickState = -1,
  stateBeat = -1;

let clickOn = 0,
  clickBeat = -1,
  clickAge = rate,
  clickPhase = 0,
  clickFrequency = 0;
let clickLevel = 0,
  clickLifetime = 0;
let songChordRoot = 60,
  songChord = [0, 4, 7, 11];

interface LoopSlot {
  evnts: GeneratorMessage[][];
  tick: number;
}

interface LoopRecording {
  row: LooperTrack;
  slt: number;
  loopStart: number;
  playStart: number;
  postStart: number;
  postEnd: number;
  tick: number;
  written: number;
  held: (GeneratorMessage | undefined)[];
}

const loopSlots = forMap(LooperTrack.Count, () =>
  forMap(SlotsPerLooperTrack, (): LoopSlot => ({ evnts: [], tick: -1 })),
);
const loopSelected = f32(LooperTrack.Count).fill(-1);
let loopRecording: LoopRecording | undefined;
let loopDispatch: (message: GeneratorMessage) => void;
const audioState: AudioState = [
  forMap(LooperTrack.Count, () => [
    -1,
    -1,
    Array(SlotsPerLooperTrack).fill(false),
    false,
  ]),
  0,
  600,
];

const volumeLevels = f32([0.4, 0.5, 0.4, 0.2, 0.5, 0.3, 1, 1, 1, 1]);
const volumeTargets = f32(volumeLevels);
const volumes = f32(volumeTargets);

const delayTap = (buf: Float32Array, write: number, delay: number) => {
  let read = write - delay;
  if (read < 0) read += len(buf);
  if (read >= len(buf)) read -= len(buf);
  const index = read | 0;
  const fraction = read - index;
  return buf[index] * (1 - fraction) + buf[(index + 1) % len(buf)] * fraction;
};

const noteStep = (note: number) => {
  return (440 * 2 ** ((note - 69) / 12)) / rate;
};

const pluck = (string: GuitarString, frequency: number, velocity: number) => {
  string.red = string.age = 0;
  string.wrte = (rate / frequency) | 0;
  let noise = guitarNoise;
  for (let index = 0; index < len(string.buf); index++) {
    noise ^= noise << 13;
    noise ^= noise >>> 17;
    noise ^= noise << 5;
    string.buf[index] = (velocity * noise) / 2147483648;
  }
  guitarNoise = noise;
};

const loopTick = () => {
  return songTick() % TicksPerLoop;
};

const songTick = () => {
  return floor(songBeat * 8);
};

const releaseLoop = (row: LooperTrack) => {
  if (row === LooperTrack.Bass) releaseMelody(Instrument.Bass);
  if (row === LooperTrack.Guitar) releaseMelody(Instrument.Guitar);
  if (row === LooperTrack.Choir)
    choirs.forEach((choir) => (choir.gate = false));
};

const loopMatches = (row: LooperTrack, message: GeneratorMessage) => {
  if (row === LooperTrack.Choir)
    return message[0] === Instrument.Chord || message[0] === Instrument.Choir;
  if (row === LooperTrack.Percussion)
    return message[0] >= Instrument.Kick && message[0] <= Instrument.Cymbal;
  if (row === LooperTrack.Bass)
    return message[0] === Instrument.Live && message[1] === Instrument.Bass;
  if (row === LooperTrack.Guitar)
    return message[0] === Instrument.Live && message[1] === Instrument.Guitar;
  return message[0] >= Instrument.Filter && message[0] <= Instrument.Flanger;
};

const captureLoop = (message: GeneratorMessage) => {
  const recording = loopRecording;
  if (recording && loopMatches(recording.row, message)) {
    const slot = loopSlots[recording.row][recording.slt];
    const tick = songTick();
    advancePunch(recording, tick);
    if (loopRecording === recording) {
      rememberHeld(recording, message);
      const index = loopTick();
      if (tick >= recording.postStart) {
        if (recording.written !== tick) slot.evnts[index] = [];
      }
      recording.written = tick;
      slot.evnts[index].push(message);
    }
  }
};

const rememberHeld = (recording: LoopRecording, message: GeneratorMessage) => {
  if (message[0] === Instrument.Chord)
    recording.held[choirVoiceCount] = message;
  if (message[0] === Instrument.Choir && message[1] >= 0)
    recording.held[message[1]] = message[3] ? message : undefined;
  if (message[0] === Instrument.Live)
    recording.held[0] = message[3] ? message : undefined;
};

const advanceLoops = (tick: number) => {
  const recording = loopRecording;
  if (recording) advancePunch(recording, tick);
  for (let row = 0; row < len(loopSelected); row++) {
    const slot = loopSlots[row][loopSelected[row]];
    if (
      !(loopRecording?.row === row && tick < loopRecording.playStart) &&
      len(slot?.evnts) &&
      tick !== slot.tick
    ) {
      slot.tick = tick;
      slot.evnts[tick % TicksPerLoop]?.forEach(loopDispatch);
    }
  }
};

const advancePunch = (recording: LoopRecording, tick: number) => {
  if (tick < recording.postEnd) {
    if (tick !== recording.tick) {
      const slot = loopSlots[recording.row][recording.slt];
      if (recording.tick < recording.playStart && tick >= recording.playStart)
        slot.tick = -1;
      for (
        let at = recording.tick + 1;
        at < min(tick + 1, recording.postStart);
        at++
      ) {
        slot.evnts[at % TicksPerLoop] = [];
        if (at === recording.loopStart)
          recording.held.forEach(
            (message) => message && slot.evnts[0].push(message),
          );
      }
      recording.tick = tick;
    }
  } else {
    const slot = loopSlots[recording.row][recording.slt];
    loopRecording = undefined;
    loopSelected[recording.row] = recording.slt;
    if (recording.tick < recording.playStart) slot.tick = -1;
    clickOn = 0;
  }
};

const recordPunchLoop = (row: LooperTrack, slot: number) => {
  const now = songTick();
  const loopStart = now + TicksPerLoop - loopTick();
  const loop = loopSlots[row][slot];
  releaseLoop(row);
  if (len(loop.evnts) !== TicksPerLoop)
    loop.evnts = forMap(TicksPerLoop, () => []);
  loopSelected[row] = slot;
  loopRecording = {
    row,
    slt: slot,
    loopStart,
    playStart: loopStart + TicksPerLoop,
    postStart: loopStart + TicksPerLoop - TicksPerBeat,
    postEnd: loopStart + TicksPerLoop + PostRollBeats * TicksPerBeat,
    tick: now - 1,
    written: -1,
    held: [],
  };
  loopTickState = -1;
};

const hitDrum = (instrument: Instrument, variant: number, velocity: number) => {
  if (instrument === Instrument.Kick) {
    kickAge = kickPhase = 0;
    kickVelocity = velocity;
  }
  if (instrument === Instrument.Clap) {
    clapAge = clapLow = clapBand = 0;
    clapVelocity = velocity;
  }
  if (instrument === Instrument.Cymbal) {
    const cymbal = cymbals[variant];
    cymbal.age = cymbal.low = 0;
    cymbal.velocity = velocity;
    if (!variant) cymbals[1].age = Infinity;
  }
};

const scaleNote = (degree: number) => {
  const scale = [0, 2, songChord[1], songChord[2], 9, songChord[3]];
  const octave = floor(degree / len(scale));
  return songChordRoot + scale[degree - octave * len(scale)] + 12 * octave;
};

const setChoirTarget = (vowel: number) => {
  choirTargetLevel = choirVowelLevels[vowel];
  for (let formant = 0; formant < 3; formant++) {
    choirTargetCoefficients[formant] = choirFormantCoefficients[vowel][formant];
    choirTargetResonances[formant] = choirFormantResonances[vowel][formant];
    choirTargetLevels[formant] = choirFormantLevels[vowel][formant];
  }
};

const blend = (
  a: number,
  b: number,
  c: number,
  d: number,
  x: number,
  y: number,
) => {
  return (a + (b - a) * x) * (1 - y) + (c + (d - c) * x) * y;
};

const blendChoirTarget = (
  target: number[],
  values: number[][],
  x: number,
  y: number,
) => {
  for (let formant = 0; formant < 3; formant++)
    target[formant] = blend(
      values[1][formant],
      values[0][formant],
      values[3][formant],
      values[2][formant],
      x,
      y,
    );
};

const saw = (phase: number, step: number) => {
  let correction = 0;
  if (phase < step) {
    const t = phase / step;
    correction = t + t - t * t - 1;
  } else if (phase > 1 - step) {
    const t = (phase - 1) / step;
    correction = t * t + t + t + 1;
  }
  return phase - 0.5 - correction / 2;
};

const setChoirPosition = (x: number, y: number) => {
  x = max(0, min(1, x));
  y = max(0, min(1, y));
  x *= x * (3 - 2 * x);
  y *= y * (3 - 2 * y);
  choirTargetLevel = blend(
    choirVowelLevels[1],
    choirVowelLevels[0],
    choirVowelLevels[3],
    choirVowelLevels[2],
    x,
    y,
  );
  blendChoirTarget(choirTargetCoefficients, choirFormantCoefficients, x, y);
  blendChoirTarget(choirTargetResonances, choirFormantResonances, x, y);
  blendChoirTarget(choirTargetLevels, choirFormantLevels, x, y);
};

const releaseMelody = (instrument: Instrument) => {
  if (instrument === Instrument.Bass) bassGate = false;
};

const playMelody = (instrument: Instrument, note: number, velocity = 0.7) => {
  if (instrument === Instrument.Guitar) {
    const frequency = noteStep(note) * rate;
    let string = strings[0];
    strings.forEach((candidate) => {
      if (candidate.frequency <= frequency) string = candidate;
    });
    pluck(string, frequency, velocity * 0.5);
    return;
  }
  if (instrument === Instrument.Bass) {
    bassTarget = noteStep(note - 24) * rate;
    bassVelocity = velocity;
    bassGate = true;
    bassAge = 0;
  }
};

type DispatchFunc = (
  // i: number, omitted from original message
  a: number,
  b: number,
  c: number,
  d: number,
) => void;

const dispatcher: Array<DispatchFunc | undefined> = [
  //Kick,
  (a) => hitDrum(Instrument.Kick, 0, a),
  //Clap,
  (a) => hitDrum(Instrument.Clap, 0, a),
  //Cymbal,
  (a, b) => hitDrum(Instrument.Cymbal, a, b),
  //Choir,
  (a, b, c, d) => {
    if (a < 0) {
      if (a < -1) setChoirPosition(c, d);
      else setChoirTarget(d);
      return;
    }
    const choir = choirs[a];
    const bb = b as any as number[];
    choir.gate = c > 0;
    if (choir.gate) {
      choir.steps = bb.map(noteStep);
      if (len(choir.phases) !== len(bb)) {
        choir.phases = bb.map(() => random());
        choir.detunedPhases = bb.map(() => random());
      }
      choir.velocity = c;
      setChoirTarget(d);
    }
  },
  ,
  ,
  //Guitar, Bass
  //Filter
  (a, b) => {
    effectFilterMixTarget = +(a < 1);
    const frequency =
      effectFilterMinimumFrequency * effectFilterFrequencyRange ** a;
    effectFilterTarget = 2 * sin((PI * frequency) / rate);
    effectFilterDampingTarget = 1.5 - b;
  },
  //Delay, Flanger
  (a, b) => {
    effectDelayMixTarget = a;
    effectDelayFeedbackTarget = b;
  },
  (a, b) => {
    effectFlangerXTarget = 1 - a;
    effectFlangerYTarget = 1 - b;
  },
  ,
  //Wind
  //Chord, Time, Volume, Live
  (a, b) => {
    songChordRoot = a;
    songChord = b as any as number[];
  },
  (a) => (songBpm = a),
  (a, b) => {
    if (a < 0)
      for (let i = 0; i < 3; i++) volumeTargets[i] = volumeLevels[i] * b;
    else volumeTargets[a] = volumeLevels[a] * b;
  },
  (a, b, c) => {
    if (!c) releaseMelody(a);
    else playMelody(a, scaleNote(b), c);
  },
  //SelectLoop
  (a, b) => {
    const slot = loopSlots[a][b];
    if (slot.evnts.some((e) => len(e))) {
      releaseLoop(a);
      loopSelected[a] = b;
      slot.tick = -1;
      if (loopRecording?.row === a) loopRecording = undefined;
      if (a === LooperTrack.Percussion) clickOn = 0;
    }
  },
  //RecordLoop
  (a, b) => {
    recordPunchLoop(a, b);
    if (a === LooperTrack.Percussion) clickOn = 1;
  },
  //StopLoop
  (a) => {
    if (loopRecording?.row === a) loopRecording = undefined;
    loopSelected[a] = -1;
    releaseLoop(a);
  },
  //Click
  (a) => {
    clickOn = a;
    clickBeat = -1;
  },
  //Beep
  (a) => {
    clickAge = clickPhase = 0;
    clickFrequency = 760 + a * 260;
    clickLevel = 0.02;
    clickLifetime = 0.018;
  },
];

class SoundGenerator extends AudioWorkletProcessor {
  constructor() {
    super();
    const handle = (message: GeneratorMessage, replay = false) => {
      if (!replay) captureLoop(message);
      /** messages from the main thread in the form of arrays of number, all begin with the instrument, then the interpretation is per instrument */
      dispatcher[message[0]]!.apply(this, message.slice(1) as any);
    };
    loopDispatch = (message) => handle(message, true);
    this.port.onmessage = (event) => handle(event.data as GeneratorMessage);
  }

  process(_inputs: Float32Array[][], outputs: Float32Array[][]) {
    const output = outputs[0];
    for (let index = 0; index < len(output[0]); index++) {
      let sample = 0;
      for (let instrument = 0; instrument < len(volumes); instrument++)
        volumes[instrument] +=
          (volumeTargets[instrument] - volumes[instrument]) * effectSmoothing;

      const wind = random() - 0.5;
      windLow += (wind - windLow) * windLowPass;
      windGustA += (0.1 * 2 * PI) / rate;
      windGustB += (0.2 * 2 * PI) / rate;
      windBand +=
        (wind - windLow - windBand) *
        windBandPass *
        (0.9 + 0.6 * sin(windGustB));
      sample +=
        windBand *
        windLevel *
        volumes[Instrument.Wind] *
        (0.8 + 0.1 * sin(windGustA));

      const beatAdvance = songBpm / 60 / rate;
      songBeat += beatAdvance;
      const tick = songTick();
      if (tick !== loopTickState) {
        loopTickState = tick;
        advanceLoops(tick);
      }
      const beat = floor(songBeat);
      if (clickOn && beat !== clickBeat) {
        clickBeat = beat;
        clickAge = clickPhase = 0;
        clickFrequency = beat % BeatsPerMeasure ? 880 : 1320;
        clickLevel = 0.025;
        clickLifetime = 0.025;
      }
      if (beat !== stateBeat) {
        stateBeat = beat;
        audioState[AudioStateIndex.Beat] = beat % BeatsPerLoop;
        audioState[AudioStateIndex.BeatDuration] = 60000 / songBpm;
        for (let track = 0; track < LooperTrack.Count; track++) {
          const state = audioState[AudioStateIndex.Tracks][track];
          state[LooperTrackStateIndex.Recording] =
            loopRecording?.row === track ? loopRecording.slt : -1;
          state[LooperTrackStateIndex.Playing] = loopSelected[track];
          loopSlots[track].forEach(
            (slot, index) =>
              (state[LooperTrackStateIndex.HaveData][index] =
                state[LooperTrackStateIndex.Recording] < 0 &&
                len(slot.evnts) > 0),
          );
          state[LooperTrackStateIndex.AllHaveData] = state[
            LooperTrackStateIndex.HaveData
          ].every((c) => c);
        }
        this.port.postMessage(audioState);
      }

      /** These are all continuous simulators each doing an instrument and summing it into the final output */

      /** An analogue guitar */
      for (let stringIndex = 0; stringIndex < len(strings); stringIndex++) {
        const string = strings[stringIndex];
        if (string.age <= rate * guitarLifetimeSeconds) {
          let value = string.buf[string.red];
          string.red = ++string.red % len(string.buf);
          value =
            (value + string.buf[string.red]) * guitarSmoothing * guitarDecay;
          string.wrte = ++string.wrte % len(string.buf);
          string.buf[string.wrte] = value;
          sample +=
            value *
            min(1, string.age++ / guitarAttackSamples) *
            volumes[Instrument.Guitar];
        }
      }

      /** A kick */
      if (kickAge < rate * kickLifetimeSeconds) {
        const time = kickAge++ / rate;
        const envelope = exp(-time * kickAmplitudeDecay);
        kickPhase +=
          ((kickBaseFrequency + kickPitchSweep * exp(-time * kickPitchDecay)) *
            2 *
            PI) /
          rate;
        sample +=
          (sin(kickPhase) +
            (random() - 0.5) * kickClickLevel * exp(-time * kickClickDecay)) *
          envelope *
          kickVelocity *
          volumes[Instrument.Kick];
      }

      /** An 80s clapper! */
      if (clapAge < rate * clapLifetimeSeconds) {
        const time = clapAge++ / rate;
        const noise = random() - 0.5;
        clapLow += (noise - clapLow) * clapLowFilter;
        clapBand += (noise - clapLow - clapBand) * clapBandFilter;
        const envelope =
          time < clapBurstEndSeconds
            ? exp(
                -(time % clapBurstSpacingSeconds) * clapBurstDecay -
                  time * clapAttackDecay,
              )
            : clapTailLevel * exp((clapBurstEndSeconds - time) * clapTailDecay);
        sample +=
          clapBand *
          envelope *
          clapVelocity *
          clapLevel *
          volumes[Instrument.Clap];
      }

      /** A closed hi-hat and crash from inharmonic pulse oscillators */
      for (let cymbalIndex = 0; cymbalIndex < len(cymbals); cymbalIndex++) {
        const cymbal = cymbals[cymbalIndex];
        if (cymbal.age < rate * cymbalLifetimeSeconds[cymbalIndex]) {
          const time = cymbal.age++ / rate;
          let value = (random() - 0.5) * cymbalNoiseLevel[cymbalIndex];
          for (
            let phaseIndex = 0;
            phaseIndex < len(cymbal.phases);
            phaseIndex++
          ) {
            let phase = cymbal.phases[phaseIndex];
            phase =
              (phase +
                (cymbalFrequencies[phaseIndex] *
                  cymbalPitchScales[cymbalIndex]) /
                  rate) %
              1;
            cymbal.phases[phaseIndex] = phase;
            value += (phase < 0.5 ? 1 : -1) * cymbalToneLevel[cymbalIndex];
          }
          cymbal.low +=
            (value - cymbal.low) * cymbalHighPassFilter[cymbalIndex];
          const envelope =
            min(1, time / cymbalAttackSeconds) *
            exp(-time * cymbalDecay[cymbalIndex]);
          sample +=
            (value - cymbal.low) *
            envelope *
            cymbal.velocity *
            volumes[Instrument.Cymbal];
        }
      }

      /** Punchy subtractive bass with an octave-down sub */
      bassLevelState +=
        ((bassGate ? 1 : 0) - bassLevelState) *
        (bassGate ? bassAttack : bassRelease);
      if (bassLevelState > 0.0001) {
        bassFrequency += (bassTarget - bassFrequency) * bassPortamento;
        bassPhase = (bassPhase + bassFrequency / rate) % 1;
        bassSubPhase = (bassSubPhase + bassFrequency / 2 / rate) % 1;
        const value =
          (bassPhase - 0.5) * bassSawLevel +
          sin(bassSubPhase * 2 * PI) * bassSubLevel;
        const time = bassAge++ / rate;
        const cutoff =
          bassFilterBaseFrequency +
          bassFilterSweep * exp(-time * bassFilterDecay);
        const filter = 2 * sin((PI * cutoff) / rate);
        bassLow += filter * bassBand;
        bassBand += filter * (value - bassLow - bassFilterResonance * bassBand);
        sample +=
          tanh(bassLow * bassDrive) *
          bassLevelState *
          bassVelocity *
          bassLevel *
          volumes[Instrument.Bass];
      }

      /** A detuned ensemble shaped by gliding vocal formant resonators */
      choirCurrentLevel +=
        (choirTargetLevel - choirCurrentLevel) * choirFormantGlide;
      for (let formant = 0; formant < 3; formant++) {
        const coefficient = choirCurrentCoefficients[formant];
        choirCurrentCoefficients[formant] +=
          (choirTargetCoefficients[formant] - coefficient) *
          choirResonatorGlide;
        choirCurrentResonances[formant] +=
          (choirTargetResonances[formant] - choirCurrentResonances[formant]) *
          choirResonatorGlide;
        choirCurrentLevels[formant] +=
          (choirTargetLevels[formant] - choirCurrentLevels[formant]) *
          choirFormantGlide;
      }
      for (let choirIndex = 0; choirIndex < len(choirs); choirIndex++) {
        const choir = choirs[choirIndex];
        choir.lvl +=
          ((choir.gate ? 1 : 0) - choir.lvl) *
          (choir.gate ? choirAttack : choirRelease);
        if (choir.gate || choir.lvl >= 0.0001) {
          let source = 0;
          for (let noteIndex = 0; noteIndex < len(choir.steps); noteIndex++) {
            const step = choir.steps[noteIndex];
            const detunedStep = step * (1 + choirDetune);
            const mainStep = step * (1 - choirDetune);
            const phase = (choir.phases[noteIndex] =
              (choir.phases[noteIndex] + mainStep) % 1);
            const detunedPhase = (choir.detunedPhases[noteIndex] =
              (choir.detunedPhases[noteIndex] + detunedStep) % 1);
            source += saw(phase, mainStep) + saw(detunedPhase, detunedStep);
          }
          source /= len(choir.steps);
          let voice = 0;
          for (let formant = 0; formant < 3; formant++) {
            const resonance = choirCurrentResonances[formant];
            const value =
              source * (1 - resonance) +
              choirCurrentCoefficients[formant] * choir.resonator1[formant] -
              resonance * resonance * choir.resonator2[formant];
            choir.resonator2[formant] = choir.resonator1[formant];
            choir.resonator1[formant] = value;
            voice += value * choirCurrentLevels[formant];
          }
          sample +=
            tanh(voice * choirDrive) *
            choir.lvl *
            choir.velocity *
            choirLevel *
            choirCurrentLevel *
            volumes[Instrument.Choir];
        }
      }

      if (effectFilterMixTarget || effectFilterMix > 0.0001) {
        effectFilter += (effectFilterTarget - effectFilter) * effectSmoothing;
        effectFilterMix +=
          (effectFilterMixTarget - effectFilterMix) * effectSmoothing;
        effectFilterDamping +=
          (effectFilterDampingTarget - effectFilterDamping) * effectSmoothing;
        effectFilterLow += effectFilter * effectFilterBand;
        effectFilterBand +=
          effectFilter *
          (sample - effectFilterLow - effectFilterDamping * effectFilterBand);
        sample += (effectFilterLow - sample) * effectFilterMix;
      }

      if (effectFlangerYTarget || effectFlangerY > 0.0001) {
        effectFlangerX +=
          (effectFlangerXTarget - effectFlangerX) * effectSmoothing;
        effectFlangerY +=
          (effectFlangerYTarget - effectFlangerY) * effectSmoothing;
        effectFlangerPhase +=
          ((effectFlangerMinimumRate +
            effectFlangerX * effectFlangerRateRange) *
            2 *
            PI) /
          rate;
        const flangerDelay =
          effectFlangerMinimumDelay +
          ((1 + sin(effectFlangerPhase)) *
            effectFlangerX *
            effectFlangerDepth) /
            2;
        const flanged = delayTap(
          effectFlangerBuffer,
          effectFlangerWrite,
          flangerDelay,
        );
        effectFlangerBuffer[effectFlangerWrite] =
          sample + flanged * effectFlangerY * 0.9;
        effectFlangerWrite = ++effectFlangerWrite % effectFlangerLength;
        sample += (flanged - sample) * effectFlangerY;
      }

      effectDelayTaps[0] = effectDelayTaps[1] = 0;
      if (effectDelayMixTarget || effectDelayMix > 0.0001) {
        effectDelayMix +=
          (effectDelayMixTarget - effectDelayMix) * effectSmoothing;
        effectDelayFeedback +=
          (effectDelayFeedbackTarget - effectDelayFeedback) * effectSmoothing;
        for (let channel = 0; channel < 2; channel++) {
          const tap = (effectDelayTaps[channel] =
            effectDelayBuffers[channel][
              (effectDelayWrite -
                rate * effectDelaySeconds[channel] +
                effectDelayLength) %
                effectDelayLength |
                0
            ]);
          effectDelayLows[channel] +=
            (tap - effectDelayLows[channel]) * effectDelayFeedbackFilter;
        }
        for (let channel = 0; channel < 2; channel++)
          effectDelayBuffers[channel][effectDelayWrite] =
            sample +
            (effectDelayTaps[1 - channel] - effectDelayLows[1 - channel]) *
              effectDelayFeedback;
        effectDelayWrite = ++effectDelayWrite % effectDelayLength;
      }
      if (clickAge < rate * clickLifetime) {
        const click =
          (clickPhase < 0.5 ? 1 : -1) *
          clickLevel *
          exp((-clickAge++ / rate) * 180);
        clickPhase = (clickPhase + clickFrequency / rate) % 1;
        sample += click;
      }
      for (let channel = 0; channel < 2; channel++)
        output[channel][index] = tanh(
          sample + effectDelayTaps[channel] * effectDelayMix,
        );
    }
    return true;
  }
}

registerProcessor("S", SoundGenerator);
