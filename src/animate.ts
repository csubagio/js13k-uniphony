import { clock } from "./clock";
import { buttonAnchor, wrist } from "./hands";
import {
  v3set,
  v3,
  sub,
  addScaled,
  clamp,
  normalize,
  v3damp,
  damp,
  Vec3,
  randomSignedUnit,
  randomBetween,
  forMap,
  v3copy,
  v3lerp,
  cos,
  PI,
  pi2 as PI2,
  sin,
  abs,
  atan2,
  f32,
  len,
  min,
  angleDamp,
  v3AngleDamp,
} from "./math";
import {
  ButterflyPart,
  HawkPart,
  ToadPart,
  UnicornPart,
  WhalePart,
} from "./meshes";
import { setUniformColorOKLCH, shaderFog, positionCache } from "./shader";
import { updateText } from "./text";
import {
  horseTrailsStart,
  trailLengths,
  trails,
  unicornCount,
  updateTrail,
} from "./trail";

export const unicornAnim = f32(UnicornPart.Count);
export const toadBopAnim = f32(ToadPart.Count);
export const toadSadAnim = f32(ToadPart.Count);

export const enum EnvColor {
  Sky,
  Fog,
  Terrain,
  Wire,
}

type ColorSet = SafeArray<EnvColor, Vec3>;

export const colorSets: Record<string, ColorSet> = {
  blackout: [v3(0, 0), v3(0, 0), v3(0, 0), v3(2, 0)],
  whiteout: [v3(9, 0), v3(9, 0), v3(9, 0), v3(9, 0)],
  toad: [v3(5, 9, 19), v3(9, 4, 22), v3(6, 6, 13), v3(5, 6, 13)],
  whale: [v3(8, 9, 16), v3(9, 4, 23), v3(7, 9, 18), v3(13, 9, 22)],
  hawk: [v3(8, 5, 15), v3(8, 5, 11), v3(6, 6, 9), v3(8, 4, 6)],
  butterfly: [v3(6, 6, 24), v3(4, 2, 20), v3(5, 3, 1), v3(4, 3, 1)],
  unicorn: [v3(2, 6, 22), v3(7, 7, 5), v3(2, 9, 29), v3(5, 9, 30)],
};

export const skySet: ColorSet = [v3(), v3(), v3(), v3()];

let skySetTarget = colorSets.toad;

export const setSkyTarget = (set: ColorSet) => {
  skySetTarget = set;
};

export const enum AnimalState {
  Inactive,
  Active,
  Leaving,
}

export interface Animal {
  stat: AnimalState;
  pos: Vec3;
  rot: Vec3;
  scal: number;
  grw: number;
  anim: Float32Array;
}

export const setAnimalsToState = (animals: Animal[], state: AnimalState) => {
  animals.forEach((a) => (a.stat = state));
};

interface ToadState extends Animal {
  home: Vec3;
  jumpTime: number;
  bounceTime: number;
  pad: number;
  padTarget: number;
  synched: number;
  kick: number;
  clap: number;
}

const makeToadState = (x: number, y: number, z: number): ToadState => {
  let pad = randomBetween(0, PI2);
  return {
    stat: AnimalState.Inactive,
    pos: v3(x, y, z),
    rot: v3(),
    scal: 1,
    grw: 0,
    anim: toadSadAnim,

    home: v3(x, y, z),
    jumpTime: 0,
    bounceTime: 0,
    pad,
    padTarget: pad,
    synched: 0,
    kick: 0,
    clap: 0,
  };
};

export const toadState: ToadState[] = [];
toadState[0] = makeToadState(0, 0, -5);
forMap(8, (i) => {
  let ang = 1 + (i / 7) * (PI - 2);
  let state = makeToadState(-cos(ang) * 9, 0, sin(ang) * -9);
  let dist = randomBetween(2, 4);
  state.pos.x *= dist;
  state.pos.z *= dist;
  toadState[i + 1] = state;
});

toadBopAnim.fill(0);
toadSadAnim.fill(0);

toadSadAnim[ToadPart.head_001] = 0.6;

const animateToad = () => {
  toadBopAnim[ToadPart.head_001] = abs(sin(clock.beatClock)) * 0.6;
  toadState.forEach((t, i) => {
    if (t.stat == AnimalState.Active) t.grw = 1;
    t.pad = damp(t.pad, t.padTarget, 5);
    if (t.jumpTime > 0) {
      t.jumpTime += clock.dlta * 4;
      if (t.jumpTime > PI) t.jumpTime = 0;
    }
    if (t.bounceTime > 0) {
      t.bounceTime += clock.dlta * 4;
      if (t.bounceTime > PI) t.bounceTime = 0;
    }
    t.pos.y = 0.2 * sin(clock.measureClock * PI2 + i) + sin(t.jumpTime);
    if (t.synched === 1) {
      t.anim = i - 1 === clock.beat ? toadBopAnim : toadSadAnim;
    } else {
      t.anim = toadBopAnim;
    }
  });
};

export const hitToad = (index: number, kick: number, clap: number) => {
  const t = toadState[1 + index];
  console.log(index, kick, clap, t.kick, t.clap);
  if (t.synched > 0) {
    if (kick) {
      t.kick = 1;
      if (!t.jumpTime) t.jumpTime = 0.1;
    }
    if (clap) {
      t.clap = 1;
      if (!t.bounceTime) {
        t.bounceTime = 0.1;
        t.padTarget += randomBetween(0.5, 1.5);
      }
    }
    v3lerp(t.pos, t.home, 0.2);
    if (t.kick && t.clap) {
      t.synched = 2;
      v3copy(t.pos, t.home);
    }
  }
};

interface WhaleState extends Animal {
  heit: number;
  excite: number;
  exciteTarget: number;
}

export const whaleStates: WhaleState[] = forMap(
  3,
  (i): WhaleState => ({
    stat: AnimalState.Inactive,
    pos: v3(27 - i * 6),
    rot: v3(),
    scal: 8,
    grw: 0,
    anim: f32(WhalePart.Count),

    heit: -10,
    excite: 0,
    exciteTarget: 0,
  }),
);

let swimPhase = 0;
let swimScale = 1;
const swim = (scale: number, offset: number) => {
  swimPhase -= offset;
  return sin(swimPhase) * scale * swimScale;
};
const animateWhale = () => {
  whaleStates.forEach((w, i) => {
    swimPhase = clock.loopCycle + i * 2;
    swimScale = 0.3 + w.excite;

    w.excite = damp(w.excite, w.exciteTarget, 3);
    w.heit = damp(w.heit, w.stat ? -4 : -10, 3);
    w.pos.y = w.heit + sin(swimPhase) * w.excite * w.grw * 6;
    w.pos.z = cos(swimPhase) * (1 + w.excite * 5);
    const anim = w.anim;

    anim.fill(0);
    anim[WhalePart.head_006] = swim(0.3, -3);
    anim[WhalePart.whale] = swim(0.3, 1.5);
    anim[WhalePart.tail1_001] = swim(0.3, 1);
    anim[WhalePart.tail2_001] = swim(0.4, 1);
    anim[WhalePart.tail3_001] = swim(0.5, 1);
    anim[WhalePart.r_tail_001] = swim(0.6, 1);
    anim[WhalePart.r_fin1] = anim[WhalePart.l_fin1] = swim(0.8, 3.2);
    anim[WhalePart.r_fin2] = anim[WhalePart.l_fin2] = swim(0.5, 1.2);
  });
};

interface UnicornState extends Animal {
  home: Vec3;
  swing: number;
}

export const unicornState: UnicornState[] = forMap(
  unicornCount,
  (i): UnicornState => ({
    stat: AnimalState.Inactive,
    pos: v3(0),
    rot: v3(0),
    scal: 1,
    grw: 0,
    anim: unicornAnim,

    home: v3(((i % 2) - 0.5) * (9 + (i % 3) * 5), 0, 20 + i),
    swing: randomBetween(0, PI2),
  }),
);

const gait1 = 0;
const gait2 = gait1 + PI * 0.3;
const gait3 = PI * 1.9;
const gait4 = gait3 + PI * 0.3;

/** [part, amplitude, frequency, phase] */
// prettier-ignore
const gait = [
  UnicornPart.unicorn, 0.01, 1, -1,
  UnicornPart.neck, 0.25, 1, 0.8,
  UnicornPart.head, 0.25, 1, 2.5,

  UnicornPart.r_front_shoulder, 0.25, 1, gait1,
  UnicornPart.r_front_leg, 0.5, 1, gait1,
  UnicornPart.r_front_calf, 0.85, 1, gait1 - 1.5,
  UnicornPart.r_front_shin, 0.52, 1, gait1 - 2.1,

  UnicornPart.l_front_shoulder, 0.25, 1, gait2,
  UnicornPart.l_front_leg, 0.5, 1, gait2,
  UnicornPart.l_front_calf, 0.85, 1, gait2 -1.5,
  UnicornPart.l_front_shin, 0.52, 1, gait2 -2.1,

  UnicornPart.r_butt, 0.6, 1, gait3,
  UnicornPart.r_rear_leg, 0.3, 1, gait3 + 1,
  UnicornPart.r_rear_calf, 0.4, 1, gait3 + 2,
  UnicornPart.r_rear_shin, 0.5, 1, gait3 + 2.5,

  UnicornPart.l_butt, 0.6, 1, gait4,
  UnicornPart.l_rear_leg, 0.3, 1, gait4 + 1,
  UnicornPart.l_rear_calf, 0.4, 1, gait4 + 2,
  UnicornPart.l_rear_shin, 0.5, 1, gait4 + 2.5,

  UnicornPart.tail1, 0.2, 1, 0,
  UnicornPart.tail2, 0.3, 1, -1,
  UnicornPart.tail3, 0.4, 1, -2,
  UnicornPart.tail4, 0.5, 1, -3,
];

const animateUnicorn = () => {
  let t = clock.measureCycle * 2;
  t += PI;
  unicornAnim.fill(0);
  for (let i = 0; i < len(gait); i += 4) {
    let si = sin(t * gait[i + 2] + gait[i + 3]);
    si = 0.5 + 0.5 * si;
    si = si * si * (3 - 2 * si);
    si = si * 2 - 1;
    unicornAnim[gait[i]] += gait[i + 1] * si;
  }

  t = clock.measureCycle;
  unicornState.forEach((u, i) => {
    let swing = clock.loopCycle + u.swing;
    if (u.stat == AnimalState.Active) u.home.z = damp(u.home.z, i, 0.2);
    else if (u.stat == AnimalState.Leaving)
      u.home.z = damp(u.home.z, -10 + i, 0.2);
    v3copy(u.pos, u.home);
    u.pos.y += u.pos.y + abs(sin(t)) * 0.5 * u.grw + cos(swing);
    u.pos.z += sin(swing - 1) * 1.5;

    v3set(u.rot, cos(swing + 1.5) * -0.3, PI, 0);
  });
};

export const updateHorseTrails = (horse: number, activ: boolean) => {
  const index = horseTrailsStart + horse;
  const trail = trails[index];
  for (let i = 0; i < trailLengths[index]; i++) {
    trail[i * 6 + 0] += 0.02;
    trail[i * 6 + 3] += 0.03;
    trail[i * 6 + 1] += 0.01;
    trail[i * 6 + 4] += 0.01;
    trail[i * 6 + 2] += 0.2;
    trail[i * 6 + 5] += 0.2;
  }

  const left = UnicornPart.horn * 3;
  const right = UnicornPart.unicorn * 3;

  updateTrail(index, positionCache, left, right, activ);
};

interface HawkState extends Animal {
  angl: number;
  dist: number;
  heit: number;
  excite: number;
  tim: number;
}

export const hawkStates: HawkState[] = forMap(
  9,
  (i): HawkState => ({
    stat: AnimalState.Inactive,
    pos: v3(),
    rot: v3(),
    scal: 2,
    grw: 0,
    anim: f32(HawkPart.Count),

    dist: 0,
    angl: randomBetween(-PI, PI),
    heit: 0,
    excite: 0,
    tim: i,
  }),
);

let hawkSummonRot = v3();
let hawkSpin = 0;
let summonedHawk = -1;

export const summonHawk = (i: number) => {
  summonedHawk = i;
};

export const animateHawk = () => {
  if (summonedHawk >= 0) {
    hawkSpin = angleDamp(hawkSpin, (summonedHawk / 9 + 0.25) * -PI2, 3);
  } else {
    hawkSpin = (hawkSpin + clock.dlta / 2) % PI2;
  }

  let anysmn = summonedHawk >= 0;

  hawkStates.forEach((h, i) => {
    let sumn = summonedHawk == i;
    let exct = h.excite >= 1;

    if (sumn || exct) {
      h.angl = angleDamp(h.angl, hawkSpin + (i / 9) * PI2, 3);
    }

    if (sumn) {
      h.excite = min(1, h.excite + clock.dlta / 4);
      h.dist = damp(h.dist, 8, 2);
      if (exct) {
        v3set(hawkSummonRot, -PI / 9, 0);
        h.heit = damp(h.heit, 4, 4);
        h.tim += clock.dlta;
      } else {
        v3set(hawkSummonRot, -PI / 4, 0);
        h.heit = damp(h.heit, 1 + h.excite * 2, 4);
        h.tim += clock.dlta * 12;
      }
    } else {
      h.tim += clock.dlta * (6 + sin(h.tim * 0.51) * 5);
      if (exct) {
        v3set(hawkSummonRot, 0, PI / 2 - h.angl, 0);
        h.dist = damp(h.dist, 10, 2);
        h.heit = damp(h.heit, 1.5 + sin(clock.tim) * 2, 1);
      } else {
        h.dist = damp(h.dist, 45 - i, 1);
        h.heit = damp(h.heit, 3 + i * 2, 1);
        h.angl = (h.angl - clock.dlta / 3) % PI2;
        v3set(hawkSummonRot, 0, -PI / 2 - h.angl, 0);
      }
    }

    if ((exct && anysmn) || sumn) hawkSummonRot.y = -h.angl;

    v3set(h.pos, sin(h.angl) * h.dist, h.heit, -cos(h.angl) * h.dist);
    v3AngleDamp(h.rot, hawkSummonRot, 2);

    let t = h.tim;
    let anim = h.anim;
    anim.fill(0);
    anim[HawkPart.head_004] = abs(sin(clock.measureCycle)) * 0.3;
    anim[HawkPart.r_wing] = anim[HawkPart.l_wing] = sin(t) * 0.9;
    anim[HawkPart.r_wing2] = anim[HawkPart.l_wing2] = sin((t -= 0.5)) * 0.9;
    anim[HawkPart.r_feather5] = anim[HawkPart.l_feather5] =
      sin((t -= 0.5)) * 0.5;
    anim[HawkPart.butt] = sin((t += 0.5)) * 0.2;
    anim[HawkPart.tail] = sin((t -= 0.1)) * 0.3;
    anim[HawkPart.l_tail] = anim[HawkPart.r_tail] = sin((t -= 0.1)) * 0.4;
  });
};

const butterflyCount = 21;
const butterflyAnimCount = 5;
export const butterflyAnims = forMap(butterflyAnimCount, () =>
  f32(ButterflyPart.Count),
);

interface ButterflyState extends Animal {
  dir: Vec3;
  offset: Vec3;
  target: Vec3;
  turnSpeed: number;
  flySpeed: number;
  anim: Float32Array;
}
export const butterflyState: ButterflyState[] = [];

let targetButterfly = 0;
let activeButterflies = butterflyCount;
export const loneButterfly = () => {
  butterflyState[0].stat = AnimalState.Active;
  activeButterflies = 1;
};
export const sendButterfly = (p: Vec3) => {
  targetButterfly = (targetButterfly + 1) % activeButterflies;
  const b = butterflyState[targetButterfly].target;
  v3copy(b, p);
  b.x += randomBetween(-0.1, 0.1);
  b.y += (activeButterflies == 1 ? 0 : buttonAnchor) + randomBetween(-0.1, 0.1);
  b.z += randomBetween(-0.1, 0.1);
};

forMap(butterflyCount, (i) => {
  butterflyState[i] = {
    stat: AnimalState.Inactive,
    pos: v3(3, 2, 1 + randomSignedUnit()),
    rot: v3(PI / 5, 0),
    scal: 0.03,
    grw: 0,
    anim: butterflyAnims[i % butterflyAnimCount],

    offset: v3(randomSignedUnit(), randomSignedUnit(), randomSignedUnit()),
    dir: v3(0),
    target: v3(3, 2, 1),
    turnSpeed: randomBetween(6, 9),
    flySpeed: randomBetween(0.3, 1),
  };
});

const animateButerfly = () => {
  if (activeButterflies == 1) sendButterfly(wrist);
  butterflyAnims.forEach((anim, i) => {
    let lean = sin(i + clock.tim * 1.7);
    let flap = i + clock.tim * 13.7 + lean * 3.5;
    anim.fill(0);
    anim[ButterflyPart.r_wing1] = anim[ButterflyPart.l_wing1] = sin(flap) * 0.9;
    flap -= 1;
    anim[ButterflyPart.r_wing2_001] = anim[ButterflyPart.l_wing2_001] =
      sin(flap) * 0.7;
  });

  let v = v3(0);
  butterflyState.forEach((b, i) => {
    sub(v, b.target, b.pos);
    addScaled(v, v, b.offset, 0.1);
    let speed = clamp(normalize(v), 0.3, 1);
    v3damp(b.dir, v, b.turnSpeed);
    normalize(b.dir);
    addScaled(b.pos, b.pos, b.dir, b.flySpeed * speed * clock.dlta);
    b.rot.y = damp(b.rot.y, PI + atan2(b.dir.x, b.dir.z), 2);
  });
};

export const animate = () => {
  updateText();

  animateButerfly();
  animateUnicorn();
  animateWhale();
  animateHawk();
  animateToad();

  for (let i = 0; i < 4; i++)
    v3damp(skySet[i as EnvColor], skySetTarget[i as EnvColor], 0.2);

  const fog = skySet[EnvColor.Fog];
  setUniformColorOKLCH(shaderFog, fog.x, fog.y, fog.z);
};
