import workletSource from "worklet:source";
import {
  Instrument,
  LooperTrack,
  type AudioState,
  type GeneratorMessage,
} from "./audio-protocol";

let context: AudioContext;
let generator: Promise<AudioWorkletNode>;

const stateListeners: ((state: AudioState) => void)[] = [];
let previousBassDegree = 0,
  haveBassDegree = false;
export let bassDescents = 0;

const createGenerator = async () => {
  const url = URL.createObjectURL(
    new Blob([workletSource], { type: "text/javascript" }),
  );
  await context.audioWorklet.addModule(url);
  const node = new AudioWorkletNode(context, "S", {
    outputChannelCount: [2],
  });
  node.port.onmessage = (event) => {
    stateListeners.forEach((listener) => listener(event.data));
  };
  node.connect(context.destination);
  return node;
};

export const initializeAudio = () => {
  context ||= new AudioContext();
  context.resume();
  return (generator ||= createGenerator());
};

const send = async (message: GeneratorMessage) => {
  const node = await initializeAudio();
  node.port.postMessage(message);
};

export const playKick = (velocity = 0.8) => {
  send([Instrument.Kick, velocity]);
};

export const playClap = (velocity = 0.8) => {
  send([Instrument.Clap, velocity]);
};

export const playCymbal = (cymbal: number, velocity = 0.7) => {
  send([Instrument.Cymbal, cymbal, velocity]);
};

export const playChoir = (
  voice: number,
  notes: number[],
  vowel: number,
  velocity = 0.6,
) => {
  send([Instrument.Choir, voice, notes, velocity, vowel]);
};

export const releaseChoir = (voice: number) => {
  send([Instrument.Choir, voice, [], 0, 0]);
};

export const setChoirVowel = (vowel: number) => {
  send([Instrument.Choir, -1, [], 0, vowel]);
};

export const setChoirFormants = (x: number, y: number) => {
  send([Instrument.Choir, -2, [], x, y]);
};

export const setEffect = (effect: Instrument, x: number, y = 0) => {
  send([effect, x, y] as GeneratorMessage);
};

export const setChord = (root: number, intervals: number[]) => {
  send([Instrument.Chord, root, intervals]);
};

export const playDegree = (
  instrument: Instrument,
  degree: number,
  velocity = 0.7,
) => {
  if (instrument === Instrument.Bass && velocity) {
    if (haveBassDegree && degree < previousBassDegree) bassDescents++;
    previousBassDegree = degree;
    haveBassDegree = true;
  }
  send([Instrument.Live, instrument, degree, velocity]);
};

export const releaseDegree = (instrument: Instrument) => {
  send([Instrument.Live, instrument, 0, 0]);
};

export const setTime = (bpm: number) => {
  send([Instrument.Time, bpm]);
};

export const selectLoop = (row: LooperTrack, slot: number) => {
  send([Instrument.SelectLoop, row, slot]);
};

export const recordLoop = (row: LooperTrack, slot: number) => {
  send([Instrument.RecordLoop, row, slot]);
};

export const stopLoop = (row: LooperTrack) => {
  send([Instrument.StopLoop, row]);
};

export const setClick = (enabled: boolean) => {
  send([Instrument.Click, +enabled]);
};

export const playTextBleep = (rnd: number) => {
  send([Instrument.Bleep, rnd]);
};

export const setVolume = (instrument: Instrument, volume: number) => {
  send([Instrument.Volume, instrument, volume]);
};

export const onAudioState = (listener: (state: AudioState) => void) => {
  stateListeners.push(listener);
};
