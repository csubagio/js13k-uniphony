import {
  onAudioState,
  playChoir,
  playClap,
  playCymbal,
  playDegree,
  playKick,
  releaseChoir,
  releaseDegree,
  setChoirVowel,
  setChord,
  setEffect,
  recordLoop,
  selectLoop,
  setClick,
  setTime,
  setVolume,
  stopLoop,
} from "./audio";
import {
  AudioStateIndex,
  BeatsPerLoop,
  BeatsPerMeasure,
  Instrument,
  LooperTrack,
  LooperTrackStateIndex,
} from "./audio-protocol";

const main = document.querySelector("main")!;
const degreeNames = [
  "Root",
  "2nd",
  "3rd",
  "5th",
  "6th",
  "7th",
  "Root ↑",
  "2nd ↑",
];
const chords = {
  Cmaj7: {
    name: "Cmaj7",
    root: 60,
    shape: [0, 4, 7, 11],
    notes: [48, 55, 59, 64],
  },
  Dmaj7: {
    name: "Dmaj7",
    root: 62,
    shape: [0, 4, 7, 11],
    notes: [50, 57, 61, 66],
  },
  Emaj7: {
    name: "Emaj7",
    root: 64,
    shape: [0, 4, 7, 11],
    notes: [40, 47, 51, 56],
  },
  Fmaj7: {
    name: "Fmaj7",
    root: 65,
    shape: [0, 4, 7, 11],
    notes: [41, 48, 52, 57],
  },
  Gmaj7: {
    name: "Gmaj7",
    root: 67,
    shape: [0, 4, 7, 11],
    notes: [43, 50, 54, 59],
  },
  Amaj7: {
    name: "Amaj7",
    root: 57,
    shape: [0, 4, 7, 11],
    notes: [45, 52, 56, 61],
  },
  Am7: { name: "Am7", root: 57, shape: [0, 3, 7, 10], notes: [45, 52, 55, 60] },
  A7: { name: "A7", root: 57, shape: [0, 4, 7, 10], notes: [45, 52, 55, 61] },
  Dm7: { name: "Dm7", root: 62, shape: [0, 3, 7, 10], notes: [50, 57, 60, 65] },
  Em7: { name: "Em7", root: 64, shape: [0, 3, 7, 10], notes: [40, 47, 50, 55] },
  Fsm7: {
    name: "F♯m7",
    root: 66,
    shape: [0, 3, 7, 10],
    notes: [42, 49, 52, 57],
  },
  E7: { name: "E7", root: 64, shape: [0, 4, 7, 10], notes: [40, 47, 50, 56] },
  G7: { name: "G7", root: 67, shape: [0, 4, 7, 10], notes: [43, 50, 53, 59] },
};
const progressions = [
  {
    name: "Pop sunrise",
    chords: [
      chords.Cmaj7,
      chords.G7,
      chords.Am7,
      chords.Em7,
      chords.Fmaj7,
      chords.G7,
    ],
  },
  {
    name: "Minor midnight",
    chords: [
      chords.Am7,
      chords.Gmaj7,
      chords.Fmaj7,
      chords.Cmaj7,
      chords.Dm7,
      chords.E7,
    ],
  },
  {
    name: "Dream lift",
    chords: [
      chords.Fmaj7,
      chords.G7,
      chords.Em7,
      chords.Am7,
      chords.Dm7,
      chords.E7,
    ],
  },
  {
    name: "Turnaround",
    chords: [
      chords.Cmaj7,
      chords.E7,
      chords.Am7,
      chords.A7,
      chords.Dm7,
      chords.G7,
    ],
  },
  {
    name: "Neon descent",
    chords: [
      chords.Am7,
      chords.Gmaj7,
      chords.Fmaj7,
      chords.Em7,
      chords.Dm7,
      chords.E7,
    ],
  },
  {
    name: "Open sky",
    chords: [
      chords.Dmaj7,
      chords.Amaj7,
      chords.Emaj7,
      chords.Fsm7,
      chords.Dmaj7,
      chords.E7,
    ],
  },
];

function section(title: string, description = "") {
  const element = document.createElement("section");
  element.innerHTML = `<h2>${title}</h2>${description && `<small>${description}</small>`}`;
  main.append(element);
  return element;
}

function buttonRow(
  parent: HTMLElement,
  title: string,
  labels: string[],
  press: (index: number) => void,
  release?: (index: number) => void,
) {
  const wrapper = document.createElement("div");
  const label = document.createElement("div");
  label.textContent = title;
  const row = document.createElement("div");
  row.className = "row";
  labels.forEach((text, index) => {
    const button = document.createElement("button");
    button.textContent = text;
    button.onpointerdown = (event) => {
      button.setPointerCapture(event.pointerId);
      button.classList.add("active");
      press(index);
    };
    const stop = () => {
      button.classList.remove("active");
      release?.(index);
    };
    button.onpointerup = button.onpointercancel = stop;
    button.onlostpointercapture = stop;
    row.append(button);
  });
  wrapper.append(label, row);
  parent.append(wrapper);
  return wrapper;
}

function choiceRow(
  parent: HTMLElement,
  title: string,
  labels: string[],
  choose: (index: number) => void,
  selected = 0,
) {
  const wrapper = buttonRow(parent, title, labels, (index) => {
    buttons.forEach((button, choice) =>
      button.classList.toggle("selected", choice === index),
    );
    choose(index);
  });
  const buttons = wrapper.querySelectorAll<HTMLButtonElement>("button");
  buttons[selected].classList.add("selected");
}

onkeyup = (event) => {
  const harmony = heldHarmony.get(event.code);
  if (harmony !== undefined) {
    heldHarmony.delete(event.code);
    if (![...heldHarmony.values()].includes(harmony)) releaseChoir(harmony);
  }
  const instrument = heldMelodies.get(event.code);
  if (instrument === undefined) return;
  heldMelodies.delete(event.code);
  if (![...heldMelodies.values()].includes(instrument))
    releaseDegree(instrument);
};
function releaseKeyboard() {
  new Set(heldMelodies.values()).forEach(releaseDegree);
  heldMelodies.clear();
  heldHarmony.forEach(releaseChoir);
  heldHarmony.clear();
}
onblur = releaseKeyboard;

onAudioState((state) => {
  clockLights.forEach((dot, index) =>
    dot.classList.toggle("active", index === state[AudioStateIndex.Beat]),
  );
  looperRows.forEach((row) =>
    row.setNormalizedTime(state[AudioStateIndex.Beat] / BeatsPerLoop),
  );
  if (
    recordingRow >= 0 &&
    state[AudioStateIndex.Tracks][recordingRow][
      LooperTrackStateIndex.Recording
    ] < 0
  )
    finishRecording();
});

const sequencer = section("Clock", "The worklet owns this musical time.");
sequencer.innerHTML += `<div class="controls">
  <div id="clock"></div>
  <label>BPM <input id="bpm" type="number" min="30" max="240" value="100"></label>
  <label>Click <input id="click" type="checkbox"></label>
</div>`;
const clock = sequencer.querySelector("#clock")!;
let clockLights: HTMLElement[] = [];
const buildClock = () => {
  clock.innerHTML = "";
  clockLights = [];
  for (let measure = 0; measure < 2; measure++) {
    const group = document.createElement("span");
    for (let light = 0; light < BeatsPerMeasure; light++) {
      const dot = document.createElement("i");
      group.append(dot);
      clockLights.push(dot);
    }
    clock.append(group);
  }
};
buildClock();
const bpmInput = sequencer.querySelector<HTMLInputElement>("#bpm")!;
const clickInput = sequencer.querySelector<HTMLInputElement>("#click")!;
bpmInput.onchange = () => setTime(+bpmInput.value);
clickInput.onchange = () => setClick(clickInput.checked);
setTime(+bpmInput.value);

const looper = section(
  "Rolling looper",
  "Choose Live to perform a row, or a cell to play its two-measure loop. Record overwrites the last chosen cell as the head passes.",
);
looper.id = "looper";
const loopNames = [
  "Full kit",
  "Synth bass",
  "Formant choir",
  "Guitar",
  "Effects",
];

const looperRowsDiv = document.createElement("div");
looperRowsDiv.id = "looper-rows";
looper.append(looperRowsDiv);
const looperRows = loopNames.map((name, myrowIndex) => {
  const row = document.createElement("div");
  row.textContent = name;

  const measures: {
    div: HTMLElement;
    actv: boolean;
    setData: (d: [number, number, number][]) => void;
    setEvents: (e: unknown[][]) => void;
    render: (t: number) => void;
  }[] = [];
  for (let i = 0; i < 4; ++i) {
    const myMeasureIndex = i;
    const m = document.createElement("canvas");
    row.appendChild(m);
    m.width = 100;
    m.height = 1;
    let ctx = m.getContext("2d", { willReadFrequently: true })!;
    ctx.fillStyle = "#111";
    ctx.fillRect(0, 0, 100, 2);
    let img = ctx.getImageData(0, 0, m.width, m.height);
    // this is a representation of the music data, where each item is [note, ontime, offtime], where time is given in a 0-1 fraction of the measure
    let noteData: [number, number, number][] = [];
    const me = {
      div: m,
      actv: false,
      setData: (d: [number, number, number][]) => (noteData = d),
      setEvents: (e: unknown[][]) => {
        noteData = e.flatMap((bucket, tick) =>
          bucket.length
            ? [
                [0, tick / e.length, (tick + 1) / e.length] as [
                  number,
                  number,
                  number,
                ],
              ]
            : [],
        );
        me.render(-1);
      },
      render: (t: number) => {
        const w = m.clientWidth;
        if (m.width !== w) {
          m.width = w;
          ctx = m.getContext("2d", { willReadFrequently: true })!;
          img = ctx.getImageData(0, 0, m.width, m.height);
        }
        let bar = Math.round(t * m.width);
        for (let i = 0; i < m.width; ++i) {
          let idx = i * 4;

          // empty
          img.data[idx] = 20;
          img.data[idx + 1] = 0;
          img.data[idx + 2] = 20;

          // look for a note to render here
          for (let di = 0; di < noteData.length; ++di) {
            let item = noteData[di];
            let start = item[1] * m.width;
            if (start < i) {
              let end = item[2] * m.width;
              if (i < end) {
                img.data[idx] = 10;
                img.data[idx + 1] = 100;
                img.data[idx + 2] = 150;
              }
            }
          }
          // time bar on top
          if (Math.abs(i - bar) < 2) {
            img.data[idx] = 255;
            img.data[idx + 1] = 0;
            img.data[idx + 2] = 255;
          }

          img.data[idx + 3] = 255;
        }
        ctx.putImageData(img, 0, 0);
      },
    };
    measures.push(me);
    m.addEventListener("pointerdown", (ev) => {
      selectLooperRow(myrowIndex);
      if (measures[myMeasureIndex].actv) rowLogic.selectLive();
      else rowLogic.selectMeasure(myMeasureIndex);
      ev.preventDefault();
      return false;
    });
    m.addEventListener("contextmenu", (ev) => ev.preventDefault());
  }
  const live = document.createElement("button");
  live.textContent = "Live";
  live.className = "live";
  row.append(live);
  looperRowsDiv.appendChild(row);

  const rowLogic = {
    row,
    measures,
    live,
    selected: 0,
    selectMeasure: (index: number) => {
      stopRecording();
      for (let i = 0; i < measures.length; ++i) {
        const m = measures[i];
        m.actv = i === index;
        m.div.classList.toggle("active", m.actv);
        if (!m.actv) m.render(-1);
      }
      live.classList.remove("active");
      if (liveLooperRow === myrowIndex) liveLooperRow = -1;
      rowLogic.selected = index;
      selectLoop(myrowIndex as LooperTrack, index);
    },
    selectLive: () => {
      stopRecording();
      measures.forEach((measure) => {
        measure.actv = false;
        measure.div.classList.remove("active");
        measure.render(-1);
      });
      setLiveLooperRow(myrowIndex);
      stopLoop(myrowIndex as LooperTrack);
    },
    setNormalizedTime: (t: number) => {
      measures.forEach((m) => {
        if (m.actv) m.render(t);
      });
    },
    setSelected: (s: boolean) => {
      if (s) {
        row.classList.add("selected");
      } else {
        row.classList.remove("selected");
      }
    },
  };
  live.onpointerdown = (event) => {
    selectLooperRow(myrowIndex);
    rowLogic.selectLive();
    event.preventDefault();
  };
  return rowLogic;
});

let selectedLooperRow = -1;
let liveLooperRow = -1;
function selectLooperRow(index: number) {
  selectedLooperRow = index;
  for (let i = 0; i < looperRows.length; ++i) {
    looperRows[i].setSelected(i === index);
  }
}

function setLiveLooperRow(index: number) {
  liveLooperRow = index;
  looperRows.forEach((row, rowIndex) =>
    row.live.classList.toggle("active", rowIndex === index),
  );
}

selectLooperRow(LooperTrack.Choir);
setLiveLooperRow(LooperTrack.Choir);

const looperRecordButton = document.createElement("button");
looperRecordButton.innerText = "Record";
looper.appendChild(looperRecordButton);

let recordingRow = -1;
function stopRecording() {
  releaseKeyboard();
  if (recordingRow < 0) return;
  stopLoop(recordingRow as LooperTrack);
  finishRecording();
}

function finishRecording() {
  looperRows[recordingRow].row.classList.remove("recording");
  recordingRow = -1;
  looperRecordButton.classList.remove("recording");
}

looperRecordButton.addEventListener("click", () => {
  if (recordingRow >= 0) return stopRecording();
  if (selectedLooperRow < 0) return;
  const row = looperRows[selectedLooperRow];
  row.selectMeasure(row.selected);
  recordingRow = selectedLooperRow;
  recordLoop(recordingRow as LooperTrack, row.selected);
  row.row.classList.add("recording");
  looperRecordButton.classList.add("recording");
  const activeEl = document.activeElement;
  if (activeEl instanceof HTMLElement) {
    activeEl.blur();
  }
  window.getSelection()?.removeAllRanges();
});

window.addEventListener("keydown", (ev) => {
  if (ev.key === " ") {
    looperRecordButton.click();
    ev.preventDefault();
    return false;
  }
});

window.addEventListener("keyup", (ev) => {
  if (ev.key === " ") {
    ev.preventDefault();
    return false;
  }
});

const effects = section(
  "Effects Pots",
  "These are effects with 2D scalar inputs that the player can ride to get spacey synthwave vibes.",
);
const grid = document.createElement("div");
grid.className = "effects";
effects.append(grid);

function touchPad(
  title: string,
  xName: string,
  yName: string,
  x: number,
  y: number,
  change: (x: number, y: number) => void,
) {
  const wrapper = document.createElement("div");
  wrapper.innerHTML = `<strong>${title}</strong>`;
  const pad = document.createElement("div");
  pad.className = "pad";
  const cursor = document.createElement("i");
  cursor.className = "cursor";
  const readout = document.createElement("div");
  readout.className = "readout";
  pad.append(cursor);
  wrapper.append(pad, readout);
  grid.append(wrapper);
  const draw = () => {
    cursor.style.left = `${x * 100}%`;
    cursor.style.top = `${(1 - y) * 100}%`;
    readout.innerHTML = `<span>${xName}: ${x.toFixed(2)}</span><span>${yName}: ${y.toFixed(2)}</span>`;
  };
  const move = (event: PointerEvent) => {
    const bounds = pad.getBoundingClientRect();
    x = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
    y = Math.max(
      0,
      Math.min(1, 1 - (event.clientY - bounds.top) / bounds.height),
    );
    draw();
    change(x, y);
  };
  pad.onpointerdown = (event) => {
    pad.setPointerCapture(event.pointerId);
    move(event);
  };
  pad.onpointermove = (event) => event.buttons && move(event);
  draw();
}

touchPad("Low-pass filter", "cutoff", "resonance", 1, 0.3, (x, y) =>
  setEffect(Instrument.Filter, x, y),
);
touchPad("Ping-pong delay", "wet", "feedback", 0.4, 0.6, (x, y) =>
  setEffect(Instrument.Delay, x * 0.6, y * 0.75),
);
touchPad(
  "Flanger",
  "dry ↔ depth / rate",
  "dry ↔ feedback / wet",
  1,
  1,
  (x, y) => setEffect(Instrument.Flanger, x, y),
);

const mixer = section(
  "Mixer",
  "Zero mutes, 1 is the game mix, and values above 1 add gain. Changes are smoothed in the worklet.",
);
const mixerGrid = document.createElement("div");
mixerGrid.className = "mixer";
mixer.append(mixerGrid);
[
  ["Guitar", Instrument.Guitar],
  ["Percussion", Instrument.Percussion],
  ["Kick", Instrument.Kick],
  ["Clap", Instrument.Clap],
  ["Cymbals", Instrument.Cymbal],
  ["Synth bass", Instrument.Bass],
  ["Formant choir", Instrument.Choir],
  ["Wind", Instrument.Wind],
].forEach(([name, instrument]) => {
  const label = document.createElement("label");
  label.innerHTML = `${name}<input type="range" min="0" max="1.5" step=".01" value="1"><output>1.00</output>`;
  const input = label.querySelector("input")!;
  const output = label.querySelector("output")!;
  input.oninput = () => {
    output.value = (+input.value).toFixed(2);
    setVolume(instrument as Instrument, +input.value);
  };
  mixerGrid.append(label);
});

const heldMelodies = new Map<string, Instrument>();
const heldHarmony = new Map<string, number>();
const keyboardChords = [
  chords.Cmaj7,
  chords.Dm7,
  chords.Em7,
  chords.Fmaj7,
  chords.G7,
  chords.Am7,
  chords.E7,
  chords.Dmaj7,
];
const keyboardDrums = [
  playKick,
  playClap,
  () => playCymbal(0),
  () => playCymbal(1),
  () => playCymbal(2),
  playKick,
  playClap,
  () => playCymbal(0),
];
onkeydown = (event) => {
  if (
    event.repeat ||
    event.target instanceof HTMLInputElement ||
    event.target instanceof HTMLSelectElement
  )
    return;
  const degree = "QWERTYUI".indexOf(event.code.slice(3));
  if (degree < 0) return;
  const keyboardRow = recordingRow >= 0 ? recordingRow : liveLooperRow;
  if (keyboardRow < 0) return;
  event.preventDefault();
  if (keyboardRow === LooperTrack.Choir) {
    const chord = keyboardChords[degree];
    const voice = degree % 4;
    playChoir(voice, chord.notes, 2);
    setChord(chord.root, chord.shape);
    heldHarmony.set(event.code, voice);
    return;
  }
  if (keyboardRow === LooperTrack.Percussion) {
    keyboardDrums[degree]();
    return;
  }
  if (keyboardRow !== LooperTrack.Bass && keyboardRow !== LooperTrack.Guitar)
    return;
  const instrument =
    keyboardRow === LooperTrack.Bass ? Instrument.Bass : Instrument.Guitar;
  const octave = melodicVoices.find((voice) => voice[1] === instrument)![2];
  heldMelodies.set(event.code, instrument);
  playDegree(instrument, degree + octave + liveOctave * 6);
};

const melody = section(
  "Melodic instruments",
  "Every note follows the master chord. Click a row, then play its eight degrees with QWERTYUI.",
);
const melodicVoices: [string, Instrument, number][] = [
  ["Guitar", Instrument.Guitar, 0],
  ["Synth bass", Instrument.Bass, 0],
];
let liveOctave = 0;
choiceRow(
  melody,
  "Octave",
  ["−2", "−1", "0", "+1", "+2"],
  (octave) => (liveOctave = octave - 2),
  2,
);
melodicVoices.forEach(([name, instrument, octave]) =>
  buttonRow(
    melody,
    name,
    degreeNames,
    (degree) => {
      playDegree(instrument, degree + octave + liveOctave * 6);
    },
    () => releaseDegree(instrument),
  ),
);

const harmony = section(
  "Master chords",
  "Hold a choir chord to change the harmony.",
);
progressions.forEach((progression) =>
  buttonRow(
    harmony,
    progression.name,
    progression.chords.map((chord) => chord.name),
    (index) => {
      const chord = progression.chords[index];
      playChoir(index % 4, chord.notes, 2);
      setChord(chord.root, chord.shape);
    },
    (index) => releaseChoir(index % 4),
  ),
);
buttonRow(harmony, "Choir vowel target", ["E", "O", "A", "I"], setChoirVowel);

const drums = section(
  "Drums and percussion",
  "Click any sound to audition it.",
);
buttonRow(drums, "Core kit", ["Kick", "Clap"], (index) =>
  [playKick, playClap][index](),
);
buttonRow(drums, "Cymbals", ["Hat", "Open hat", "Crash"], playCymbal);
