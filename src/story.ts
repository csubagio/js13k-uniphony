import {
  setSkyTarget,
  colorSets,
  toadState,
  whaleStates,
  hawkStates,
  butterflyState,
  unicornState,
  setAnimalsToState,
  AnimalState,
  loneButterfly,
} from "./animate";
import { setClick, setTime as setLooperBPM, setVolume } from "./audio";
import {
  AudioStateIndex,
  Instrument,
  LooperTrack,
  LooperTrackStateIndex as LooperTrackState,
} from "./audio-protocol";
import { clock } from "./clock";
import { audioState, deviceReveal, Device, devices, bassHeld } from "./devices";
import { isFacingBackwards } from "./draw";
import { button, textTap } from "./hands";
import { len, v3set } from "./math";
import { playText, textColor, textIsDone, textPos } from "./text";

let storyIndex = 0;
let storyDone = false;
let storyTimer = 0;

/** The start button */
const startButton = button({
  x: 0,
  y: -0.3,
  z: -0.8,
  lum: 4,
  sat: 5,
  hue: 1,
  actv: 0,
  lbl: textTap,
  enter: () => {
    startButton.actv = 0;
    nextStory();
  },
});

export const nextStory = () => (storyDone = true);
const nextStoryAfterText = () => textIsDone() && nextStory();

let currentText = "";
const textAndThenNext = (text: string) => {
  if (text !== currentText) {
    currentText = text;
    playText(text);
  }
  nextStoryAfterText();
};

const just =
  (fn: () => void): (() => void) =>
  () => {
    fn();
    nextStory();
  };

const story: (() => void)[] = [
  just(() => (startButton.actv = 0.1)),
  () => {},
  () => {
    v3set(textPos, 0, 1.5, -5);
    v3set(textColor, 5, 5, 1);
    textAndThenNext("Look behind you, maestro");
  },
  () => {
    if (isFacingBackwards) {
      v3set(textPos, 0, 1.5, 5);
      v3set(textColor, 3, 5, 1);
      textAndThenNext(
        "The nothing approaches\nIt is the end of all things\nYou flee to the White Tower",
      );
    }
  },
  () => {
    setAnimalsToState(toadState, AnimalState.Active);
    toadState.forEach((t) => (t.synched = 1));
    toadState[0].synched = 2;
    if (!isFacingBackwards) {
      v3set(textPos, 0, 3, -5);
      v3set(textColor, 6, 5, 13);
      setLooperBPM(80);
      setSkyTarget(colorSets.toad);
      textAndThenNext("Help me maestro!\nMy people panic\nThey need a groove");
    }
  },
  () => {
    if (textIsDone()) {
      setClick(true);
      deviceReveal(Device.Kick, Device.Clap);
      nextStory();
    }
  },

  () => {
    let kicked = toadState.reduce((c, t) => (c += t.kick), 0);
    if (kicked > 2) {
      textAndThenNext("That's it!\nGive everyone\na kick and clap");
    }
  },
  () => {
    devices[Device.Kick].plse = toadState.every((t) => t.kick) ? 0 : 1;
    devices[Device.Clap].plse = toadState.every((t) => t.clap) ? 0 : 1;

    if (toadState.every((t) => t.synched == 2)) {
      setLooperBPM(90);
      textAndThenNext("Now loop us 3 grooves\nTo keep the party going");
    }
  },
  () => {
    if (textIsDone()) {
      deviceReveal(Device.CymbalRim, Device.CymbalCrash);
      deviceReveal(Device.DrumLooper1, Device.DrumLooper3);
      nextStory();
    }
  },

  () => {
    const track = audioState[AudioStateIndex.Tracks][LooperTrack.Percussion];
    if (track[LooperTrackState.AllHaveData]) nextStory();
  },
  () => {
    setSkyTarget(colorSets.whiteout);
    textAndThenNext(
      "Gonna ride this energy all the way\nWe'll see you at the tower",
    );
  },
  () => {
    setSkyTarget(colorSets.whale);
    setAnimalsToState(toadState, AnimalState.Leaving);
    if (storyTimer > 5) nextStory();
  },
  () => {
    setAnimalsToState(whaleStates, AnimalState.Active);
    v3set(textPos, 6, 3, -1);
    v3set(textColor, 4, 4, 24);
    textAndThenNext(
      "We have lived long enough\nBut before the end\nPlay us a song of the deep",
    );
  },
  just(() => {
    setVolume(Instrument.Percussion, 0.7);
    deviceReveal(Device.Bass1, Device.Bass7);
  }),
  () => {
    if (bassHeld > 5) {
      whaleStates.forEach((w) => (w.exciteTarget = 0.3));
      nextStory();
    }
  },
  () => {
    deviceReveal(Device.BassLooper1, Device.BassLooper3);
    textAndThenNext(
      "That sounds like home\nRecord some diving loops\nfor us, will you?",
    );
  },
  () => {
    const track = audioState[AudioStateIndex.Tracks][LooperTrack.Bass];
    whaleStates.forEach((w, i) => {
      w.exciteTarget = track[LooperTrackState.HaveData][i] ? 1 : 0.3;
    });
    if (track[LooperTrackState.AllHaveData]) {
      textAndThenNext(
        "What a delight!\nPerhaps there's more to see\nWe go to The Tower",
      );
    }
  },
  () => {
    setAnimalsToState(whaleStates, AnimalState.Leaving);
    if (storyTimer > 3) nextStory();
  },
  () => {
    setAnimalsToState(hawkStates, AnimalState.Active);
    v3set(textPos, -6, 3, -1);
    v3set(textColor, 5, 8, 6);
    textAndThenNext(
      "We are scattered\nCall to the flock\nSoar with us, maestro",
    );
  },
  just(() => {
    setClick(false);
    setVolume(Instrument.Bass, 0.7);
    deviceReveal(Device.Choir1, Device.Choir9);
    deviceReveal(Device.ChoirLooper1, Device.ChoirLooper3);
    setSkyTarget(colorSets.hawk);
  }),
  () => {
    if (hawkStates.every((h) => h.excite >= 1)) {
      textAndThenNext(
        "The choir is assembled\nUnto the white tower we push\nOur thanks, maestro",
      );
    }
  },
  just(() => {
    setAnimalsToState(hawkStates, AnimalState.Leaving);
    setAnimalsToState(butterflyState, AnimalState.Active);
    setSkyTarget(colorSets.butterfly);
    v3set(textPos, 3, 2, 1);
    v3set(textColor, 8, 8, 29);
  }),
  () => textAndThenNext("WE ARE\nWE THINK\nYOU PLAY?"),
  just(() => {
    setLooperBPM(120);
    deviceReveal(Device.Guitar1, Device.Guitar7);
    setVolume(Instrument.Choir, 0.7);
    deviceReveal(Device.GuitarLooper1, Device.GuitarLooper3);
  }),
  () => {
    const track = audioState[AudioStateIndex.Tracks][LooperTrack.Guitar];
    if (track[LooperTrackState.AllHaveData]) {
      textAndThenNext("PRETTY!\nREADY NOW\nTO TOWER");
    }
  },
  () => {
    if (storyTimer > 5) nextStory();
  },
  just(() => {
    setAnimalsToState(butterflyState, AnimalState.Leaving);
    loneButterfly();
    setAnimalsToState(unicornState, AnimalState.Active);
    deviceReveal(Device.Effect1, Device.Effect2);
    setVolume(Instrument.Guitar, 0.7);
    setSkyTarget(colorSets.unicorn);
    v3set(textPos, 0, 1.5, 5);
    v3set(textColor, 5, 7, 27);
    setLooperBPM(100);
  }),
  () => {
    textAndThenNext(
      "We see you maestro\nYou have saved our cousins\nRun with us",
    );
  },
  () =>
    devices[Device.Effect1].held && devices[Device.Effect2].held && nextStory(),
  () =>
    storyTimer > 60 &&
    isFacingBackwards &&
    textAndThenNext("The end has come\nYou were a friend\nWe are glad"),
  () => {
    setAnimalsToState(unicornState, AnimalState.Leaving);
    setSkyTarget(colorSets.blackout);
    storyTimer > 5 && nextStory();
  },
  () => {
    v3set(textColor, 6, 4, 30);
    isFacingBackwards && textAndThenNext("This story ends\nBut yours goes on");
  },
  () =>
    storyTimer > 15 &&
    isFacingBackwards &&
    textAndThenNext("Nothing is lost,\nif we carry it with us"),
  () => storyTimer > 5 && textAndThenNext(""),
  () => {},
];

export const updateStory = () => {
  storyTimer += clock.dlta;
  story[storyIndex]();
  if (storyDone) {
    if (__DEV__) {
      console.log(`STORY ${storyIndex} => ${storyIndex + 1}`);
    }
    storyIndex = (storyIndex + 1) % len(story);
    storyTimer = 0;
    storyDone = false;
  }
};

if (__DEV__) {
  // setTimeout(() => (storyIndex = 26), 3000);
}
