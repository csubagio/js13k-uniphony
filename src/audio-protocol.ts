export const enum Instrument {
  Kick,
  Clap,
  Cymbal,
  Choir,
  Guitar,
  Bass,
  Filter,
  Delay,
  Flanger,
  Wind,
  Chord,
  Time,
  Volume,
  Live,
  SelectLoop,
  RecordLoop,
  StopLoop,
  Click,
  Bleep,
  Percussion = -1,
}

export const enum LooperTrack {
  Percussion,
  Bass,
  Choir,
  Guitar,
  Effects,
  Count,
}

export const enum AudioStateIndex {
  Tracks,
  Beat,
  BeatDuration,
}

export const enum LooperTrackStateIndex {
  Recording,
  Playing,
  HaveData,
  AllHaveData,
}

export const SlotsPerLooperTrack = 3;
export const BeatsPerMeasure = 4;
export const MeasuresPerLoop = 2;
export const BeatsPerLoop = BeatsPerMeasure * MeasuresPerLoop;
export const TicksPerBeat = 8;
export const TicksPerLoop = BeatsPerLoop * TicksPerBeat;
export const PostRollBeats = 1;
export const BassDescentGoal = 6;

/** recording, playing, per-slot data, all slots have data */
export type LooperTrackState = [number, number, boolean[], boolean];
/** tracks, beat, milliseconds per beat */
export type AudioState = [LooperTrackState[], number, number];

export type GeneratorMessage =
  | [Instrument.Kick, number]
  | [Instrument.Clap, number]
  | [Instrument.Cymbal, number, number]
  | [Instrument.Choir, number, number[], number, number]
  | [Instrument.Filter | Instrument.Delay | Instrument.Flanger, number, number]
  | [Instrument.Chord, number, number[]]
  | [Instrument.Time, number]
  | [Instrument.Volume, Instrument, number]
  | [Instrument.Live, Instrument, number, number]
  | [Instrument.SelectLoop, LooperTrack, number]
  | [Instrument.RecordLoop, LooperTrack, number]
  | [Instrument.StopLoop, LooperTrack]
  | [Instrument.Click, number]
  | [Instrument.Bleep, number];
