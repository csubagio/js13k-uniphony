import { hands } from "./hands";
import { f32, forIndex, forMap } from "./math";

export const trailSamples = 64;

export const unicornCount = 12;
export const trailCount = 2 /** hands */ + unicornCount;
export const horseTrailsStart = 2;

export const trails: Float32Array[] = [];
export const trailLengths: number[] = [];

forIndex(trailCount, (i) => {
  trails[i] = f32(trailSamples * 6);
  trailLengths[i] = 0;
});

export const updateTrail = (
  index: number,
  source: number[],
  left: number,
  right: number,
  activ: boolean = true,
) => {
  const trail = trails[index];
  let length = trailLengths[index];
  if (activ) {
    if (length == trailSamples) trail.copyWithin(0, 6);
    else trailLengths[index] = ++length;
  } else if (length) {
    trail.copyWithin(0, 12);
    trailLengths[index] = --length;
  }
  if (length) {
    const end = (length - 1) * 6;
    forMap(3, (i) => {
      trail[end + i] = source[left + i];
      trail[end + 3 + i] = source[right + i];
    });
  }
};

export const updateHandTrail = (side: number, start: number) => {
  updateTrail(side, hands, start + 12, start);
};
