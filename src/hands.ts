import { clock } from "./clock";
import { abs, f32, forMap, hypot, len, lerp, max, min, PI, v3 } from "./math";
import { matrix } from "./matrix";

export const hands: number[] = [];
export const handSides: number[] = [];
export const handBlobs: number[] = [];
export const wrist = v3();
export const wristMatrix = f32(16);
if (__DESKTOP__) matrix(wristMatrix, -0.2, 1.5, -0.5, PI / 3, 0, 0);

export interface Button {
  x: number;
  y: number;
  z: number;
  lum: number;
  sat: number;
  hue: number;
  scal: number;
  squeeze: boolean;
  sx: number;
  sy: number;
  plse: number;
  stat: number;
  actv: number;
  heldTime: number;
  held: boolean;
  squareness: number;
  lbl?: string;
  enter: (h: HandMetric) => void;
  inside: (h: HandMetric) => void;
  leave: (h: HandMetric) => void;
}

export const enum HandMetricIndex {
  Side,
  X,
  Y,
  MinX,
  MinY,
  MaxX,
  MaxY,
}
export type HandMetric = number[];

export const textHold = "hold\nme";
export const textTap = "tap\nme";
export const textSqueeze = "squeeze\nme";

export const buttons: Array<Button> = [];
export let buttonAnchor = 1.5;
export const getButtonAnchor = () => {
  return buttonAnchor;
};
export const setButtonAnchor = (b: number, l: number) => {
  buttonAnchor = lerp(buttonAnchor, b, l);
};

export const clearXRInputs = () => {
  hands.length = 0;
  handSides.length = 0;
  handBlobs.length = 0;
  for (const metric of handMetrics)
    metric[HandMetricIndex.X] = metric[HandMetricIndex.Y] = 0;
};

export const button = (btn: Partial<Button>): Button => {
  let full: Button = {
    x: 0,
    y: 0,
    z: 0,
    lum: 5,
    hue: 0,
    sat: 5,
    scal: 2,
    squeeze: false,
    sx: 1,
    sy: 1,
    plse: 1,
    stat: 0,
    actv: 0,
    heldTime: 0,
    held: false,
    squareness: 0.3,
    enter: () => {},
    inside: () => {},
    leave: () => {},
    ...btn,
  };
  buttons.push(full);
  return full;
};

const handMetric = (side: number): HandMetric => [
  side,
  0,
  0,
  0.05,
  0.05,
  0.05,
  0.05,
];

export const handMetrics = [handMetric(0), handMetric(1)] as const;

export const stick = (value: number) => {
  return 0.5 + 0.5 * (abs(value) < 0.1 ? 0 : value);
};

const handDistance = (a: number, b: number) => {
  return hypot(
    hands[a] - hands[b],
    hands[a + 1] - hands[b + 1],
    hands[a + 2] - hands[b + 2],
  );
};

export const updateHandMetric = (hand: number, start: number) => {
  const metric = handMetrics[hand];
  for (let axis = HandMetricIndex.X; axis <= HandMetricIndex.Y; axis++) {
    const value = handDistance(start + axis * 3 - 3, start + axis * 3 + 9);
    const low = axis + 2,
      high = axis + 4;
    if (value > metric[high]) metric[high] += (value - metric[high]) * 0.05;
    if (value < metric[low]) metric[low] += (value - metric[low]) * 0.05;
    metric[axis] = max(
      0,
      min(1, (value - metric[low]) / (metric[high] - metric[low] || 1)),
    );
  }
};

export const holdButton = (b: Button, h: HandMetric) => {
  b.heldTime += clock.dlta;
  b.held = b.heldTime > 2;
  if (b.held) b.lbl = "";
  if (b.squeeze) {
    b.sx = 0.5 + h[HandMetricIndex.X] * 0.5;
    b.sy = 0.5 + h[HandMetricIndex.Y] * 0.5;
  }
  b.inside(h);
};

export const updateButtons = () => {
  buttons.forEach((b) => {
    let state = 0;
    if (b.actv) {
      b.actv = min(1, b.actv + clock.dlta);
      for (let hand = 0; hand < len(hands); hand += 18) {
        const side = handSides[hand / 18];
        const metric = handMetrics[side];
        let touching = false;
        for (let i = hand; i < hand + 18; i += 3) {
          if (handBlobs[hand / 18] || i !== hand + 15) {
            const x = hands[i] - b.x;
            const y = hands[i + 1] - b.y - buttonAnchor;
            const z = hands[i + 2] - b.z;
            const radius = 0.05 * b.scal + 0.025;
            if (x * x + y * y + z * z < radius * radius) {
              touching = true;
              break;
            }
          }
        }
        if (touching) {
          b.plse = 0;
          const bit = 1 << side;
          state |= bit;
          if (b.stat & bit) {
            holdButton(b, metric);
          } else {
            b.enter(metric);
            if (b.lbl === textTap) b.lbl = "";
          }
        }
      }
      forMap(2, (side) => {
        const bit = 1 << side;
        if (b.stat & bit && !(state & bit)) b.leave(handMetrics[side]);
      });
      b.stat = state;
    }
  });
};
