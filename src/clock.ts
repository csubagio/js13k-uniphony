import { onAudioState } from "./audio";
import {
  BeatsPerLoop,
  BeatsPerMeasure,
  AudioStateIndex,
  type AudioState,
} from "./audio-protocol";
import { clamp, max, PI, pi2, setDelta } from "./math";

/**
 * time and delta are in seconds
 * beat is a counter that counts beats across the whole loop
 * x-clock are 0-1 for that musical element
 * x-cycle are 0-2pi for the same elements
 * */
export const clock = {
  tim: 0,
  dlta: 0,
  beat: 0,
  beatClock: 0,
  beatCycle: 0,
  measureClock: 0,
  measureCycle: 0,
  loopClock: 0,
  loopCycle: 0,
};

let state: AudioState,
  stateTime = 0;

const updateMusic = (time: number) => {
  if (state) {
    const phase =
      state[AudioStateIndex.Beat] +
      (time - stateTime) / state[AudioStateIndex.BeatDuration];
    clock.beatClock = phase % 1;
    clock.beatCycle = clock.beatClock * PI * 2;
    clock.measureClock = (phase % BeatsPerMeasure) / BeatsPerMeasure;
    clock.measureCycle = clock.measureClock * pi2;
    clock.loopClock = (phase % BeatsPerLoop) / BeatsPerLoop;
    clock.loopCycle = clock.loopClock * pi2;
    clock.beat = (phase | 0) % BeatsPerLoop;
  }
};

onAudioState((next) => {
  state = next;
  stateTime = performance.now();
  updateMusic(stateTime);
});

export const updateClock = (c: number) => {
  c = (c / 1000) % 999;
  clock.dlta = clamp(c - clock.tim, 0, 0.1);
  setDelta(clock.dlta);
  clock.tim = c;
  updateMusic(performance.now());
};
