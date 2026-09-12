import { hawkStates, hitToad, sendButterfly, summonHawk } from "./animate";
import {
  playChoir,
  setChord,
  releaseChoir,
  playKick,
  playClap,
  playCymbal,
  selectLoop,
  recordLoop,
  stopLoop,
  onAudioState,
  setChoirFormants,
  playDegree,
  releaseDegree,
  setEffect,
} from "./audio";
import {
  AudioState,
  AudioStateIndex,
  Instrument,
  LooperTrack,
  LooperTrackStateIndex,
} from "./audio-protocol";
import { clock } from "./clock";
import {
  button,
  Button,
  HandMetric,
  HandMetricIndex,
  textTap,
  textHold,
  textSqueeze,
} from "./hands";
import { cos, floor, forIndex, pi2, sin } from "./math";

export const forEachDevice = (
  from: Device,
  to: Device = from,
  fn: (d: Button, i: number) => void,
) => {
  for (let i = from; i <= to; ++i) fn(devices[i], i - from);
};

export const deviceReveal = (from: Device, to: Device = from) => {
  forEachDevice(from, to, (d) => (d.actv = 0.1));
};

export let audioState: AudioState;

const chords: [number, number[]][] = [
  [41, [0, 3, 7, 10]], // Fm7 low
  [52, [0, 3, 7, 10]], // Em7
  [55, [0, 4, 7, 10]], // G7
  [53, [0, 4, 7, 11]], // Fmaj7
  [60, [0, 4, 7, 11]], // Cmaj7 home
  [62, [0, 3, 7, 10]], // Dm7
  [57, [0, 3, 7, 10]], // Am7
  [64, [0, 5, 7, 10]], // E7sus4
  [71, [0, 3, 6, 10]], // Bm7b5 peak
];

export const enum Device {
  Kick,
  Clap,
  CymbalRim,
  CymbalHit,
  CymbalCrash,

  Choir1,
  Choir2,
  Choir3,
  Choir4,
  Choir5,
  Choir6,
  Choir7,
  Choir8,
  Choir9,

  Guitar1,
  Guitar2,
  Guitar3,
  Guitar4,
  Guitar5,
  Guitar6,
  Guitar7,

  Bass1,
  Bass2,
  Bass3,
  Bass4,
  Bass5,
  Bass6,
  Bass7,

  Effect1,
  Effect2,

  DrumLooper1,
  DrumLooper2,
  DrumLooper3,

  BassLooper1,
  BassLooper2,
  BassLooper3,

  ChoirLooper1,
  ChoirLooper2,
  ChoirLooper3,

  GuitarLooper1,
  GuitarLooper2,
  GuitarLooper3,

  Count,
}

export const devices: Button[] = [];

/** kick  */
devices[Device.Kick] = button({
  x: -0.1,
  y: -0.4,
  z: -0.6,
  scal: 3,
  lbl: textTap,
  enter: () => {
    playKick();
    hitToad(clock.beat, 1, 0);
  },
});

/** clap  */
devices[Device.Clap] = button({
  x: 0.15,
  y: -0.4,
  z: -0.6,
  hue: 3,
  scal: 2,
  lbl: textTap,
  enter: () => {
    hitToad(clock.beat, 0, 1);
    playClap();
  },
});

/** cymbals  */
forIndex(3, (i) => {
  const b = button({
    x: -0.2 + 0.2 * i,
    y: -0.15,
    z: -0.6,
    hue: 16,
    lbl: textTap,
    enter: () => {
      playCymbal(i);
    },
  });
  devices[Device.CymbalRim + i] = b;
});
devices[Device.CymbalHit].y += 0.05;

/** Choir */
let choirActive: number[] = [];
let formantTime = 0;
const updateFormants = (h: HandMetric, force = false) => {
  const time = clock.tim;
  if (force || time - formantTime > 0.1) {
    formantTime = time;
    setChoirFormants(h[HandMetricIndex.X], h[HandMetricIndex.Y]);
  }
};
forIndex(9, (i) => {
  const chord = chords[i];
  const col = floor(i / 3);
  const row = i - col * 3;
  const ang = 5.2 - row * 0.65;
  const b = button({
    x: 0.55 * sin(ang),
    y: -0.55 + col * 0.27,
    z: 0.45 * cos(ang),
    hue: 3 + i,
    lbl: textSqueeze,
    squeeze: true,
    enter: (h) => {
      choirActive[h[HandMetricIndex.Side]] = i;
      const root = chord[0],
        intervals = chord[1];
      playChoir(
        h[HandMetricIndex.Side],
        i < 7
          ? [
              root,
              root + intervals[2],
              root + intervals[3],
              root + 12 + intervals[1],
            ]
          : intervals.map((note) => root + note),
        2,
      );
      updateFormants(h, true);
      setChord(root, intervals);
    },
    inside: (h) => {
      updateFormants(h);
      summonHawk(i);
    },
    leave: (h) => {
      if (i === choirActive[h[HandMetricIndex.Side]]) {
        releaseChoir(h[HandMetricIndex.Side]);
      }
      summonHawk(-1);
    },
  });
  devices[Device.Choir1 + i] = b;
});

/** Guitar & Bass */
let musicalActive = 0;
export let bassHeld = 0;
forIndex(7, (i) => {
  const git = (i / 7) * -pi2;
  const bas = git / 2 + 0.1;

  let b = button({
    x: 0.6,
    y: -0.2 + sin(bas) * 0.55,
    z: -0.2 + cos(bas) * 0.55,
    lbl: textHold,
    hue: 19 + i,
    enter: (h) => {
      musicalActive = i;
      playDegree(Instrument.Bass, i);
    },
    inside: () => (bassHeld += clock.dlta),
    leave: (h) => {
      if (musicalActive === i) {
        releaseDegree(Instrument.Bass);
      }
    },
  });
  devices[Device.Bass1 + i] = b;

  b = button({
    x: 0.6,
    y: -0.2 + sin(git) * 0.27,
    z: -0.2 + cos(git) * 0.27,
    hue: 30 + i,
    lbl: textTap,
    enter: (h) => {
      musicalActive = i;
      playDegree(Instrument.Guitar, i);
      sendButterfly(b);
    },
    leave: (h) => {
      if (musicalActive === i) {
        releaseDegree(Instrument.Guitar);
      }
    },
  });
  devices[Device.Guitar1 + i] = b;
});

/** Effects */
forIndex(2, (i) => {
  const effect = [Instrument.Filter, Instrument.Flanger][i];
  const b = button({
    x: 0.5 * (i - 0.5),
    y: -0.2,
    z: 0.8,
    hue: 29,
    lbl: textSqueeze,
    squeeze: true,
    inside: (h) =>
      setEffect(effect, h[HandMetricIndex.X], h[HandMetricIndex.Y]),
  });
  devices[Device.Effect1 + i] = b;
});

/** loopers  */
const looperAnchors = [-0.2, 0.7, -1.6, 1.7];
const looper = (track: LooperTrack, slot: number): Button => {
  let hold = 0;
  let triggered = false;
  let ang = looperAnchors[track] + slot * 0.2;
  const b = button({
    x: sin(ang) * 0.5,
    y: 0.2,
    z: cos(ang) * -0.5,
    squareness: 0.9,
    enter: () => {
      if (
        audioState[AudioStateIndex.Tracks][track][
          LooperTrackStateIndex.Playing
        ] === slot
      )
        stopLoop(track);
      else selectLoop(track, slot);
    },
    inside: () => {
      if (!triggered) {
        hold += clock.dlta;
        if (hold > 1) {
          b.hue = 2;
          b.scal = 1;
          triggered = true;
          b.lbl = "";
          recordLoop(track, slot);
        } else {
          b.scal = 1 + hold;
        }
      }
    },
    leave: () => {
      hold = 0;
      triggered = false;
    },
  });
  return b;
};

forIndex(
  12,
  (i) => (devices[Device.DrumLooper1 + i] = looper((i / 3) | 0, i % 3)),
);
devices[Device.DrumLooper2].lbl = textHold;

/** sync w/ audio thread */
onAudioState((state) => {
  audioState = state;

  forIndex(4, (trackIndex) => {
    const track = state[AudioStateIndex.Tracks][trackIndex];
    forIndex(3, (slot) => {
      const button = devices[Device.DrumLooper1 + 3 * trackIndex + slot];
      if (track[LooperTrackStateIndex.Recording] === slot) {
        button.lum = 8;
        button.sat = 9;
        button.hue = 2;
        button.plse = 0.5;
        button.scal = 2;
      } else {
        button.plse = 0.2;
        if (track[LooperTrackStateIndex.HaveData]?.[slot]) {
          button.hue = 12;
          button.scal = 1;
          if (track[LooperTrackStateIndex.Playing] === slot) {
            button.lum = 7;
            button.sat = 9;
          } else {
            button.lum = 4;
            button.sat = 2;
            button.plse = 0;
          }
        } else {
          button.hue = 0;
          button.scal = 0.5;
          button.lum = 3;
        }
      }
    });
  });
});

if (__DEV__) {
  // deviceReveal(Device.Kick, Device.GuitarLooper3);
}
