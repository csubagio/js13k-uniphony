import {
  butterflyState,
  hawkStates,
  EnvColor,
  skySet,
  toadState,
  unicornState,
  updateHorseTrails,
  whaleStates,
  Animal,
  AnimalState,
} from "./animate";
import { gl } from "./canvas";
import { GL } from "./gl";
import { clock } from "./clock";
import { hands, handBlobs, buttons, buttonAnchor, wristMatrix } from "./hands";
import {
  abs,
  cos,
  damp,
  f32,
  forIndex,
  len,
  PI,
  pi2 as PI2,
  sin,
} from "./math";
import { modelMatrix } from "./matrix";
import { toad, butterfly, unicorn, hawk, whale } from "./meshes";
import {
  projection,
  view,
  MeshKind,
  setColorOKLCH,
  setColorVec,
  setTransform,
  shape,
  lookAt,
  renderCompound,
  trailUniform,
  label,
  setUniformColorOKLCH,
  shaderDead,
  drawGrid,
  setKind,
} from "./shader";
import { text, textColor, textPos } from "./text";
import { trails, trailLengths, trailCount } from "./trail";
import { audioState } from "./devices";
import { CompoundMesh } from "./compound";

/** The looper indicator on your wrist, as a compound */
const looperIndicator: CompoundMesh = [0.01];
const looperAnimation = f32(11);
const bangleRadius = 7;
const looperPart = (x: number, z: number, radius: number, length: number = 0) =>
  looperIndicator.push(
    MeshKind.Capsulite,
    x,
    0,
    z,
    0,
    0,
    0,
    99,
    length,
    radius,
    radius * 0.5,
    99,
    0,
  );
const looperAngle = (i: number) => i * 4;
looperPart(0, 0, 0.8, 2);
forIndex(9, (i) => {
  let a = looperAngle(i / 8);
  looperPart(-sin(a) * bangleRadius, cos(a) * bangleRadius, i % 4 ? 0.6 : 1);
  a += 0.05;
  if (i < 8)
    forIndex(3, () => {
      a += 0.1;
      looperPart(-sin(a) * bangleRadius, cos(a) * bangleRadius, 0.3);
    });
});

export let isFacingRight = false;
export let isFacingBackwards = false;

const drawAnimal = (
  animals: Animal[],
  compound: CompoundMesh,
  after: (a: Animal, i: number) => void = () => {},
) =>
  animals.forEach((a, i) => {
    if (a.stat == AnimalState.Active) {
      a.grw = damp(a.grw, 1, 0.2);
    }
    if (a.stat == AnimalState.Leaving) {
      a.grw = damp(a.grw, 0, 0.2);
      if (a.grw < 0.0001) a.stat = AnimalState.Inactive;
    }

    if (a.stat) {
      setTransform(
        a.pos.x,
        a.pos.y,
        a.pos.z,
        a.rot.x,
        a.rot.y,
        a.rot.z,
        a.scal * a.grw ** 2,
      );
      renderCompound(compound, a.anim, 20);
    }
    after(a, i);
  });

export const drawView = (
  projectionMatrix: Float32Array,
  viewMatrix: Float32Array,
  eye: number,
) => {
  isFacingRight = -viewMatrix[2] > 0;
  isFacingBackwards = viewMatrix[10] < -0.5;

  gl.enable(GL.CULL_FACE);
  gl.frontFace(GL.CCW);

  gl.uniformMatrix4fv(projection, false, projectionMatrix);
  gl.uniformMatrix4fv(view, false, viewMatrix);
  setTransform(0, 0, 0);

  // sky
  setKind(MeshKind.Sky);
  setColorVec(skySet[EnvColor.Sky]);
  setUniformColorOKLCH(shaderDead, 0.5, 2, 1);
  gl.depthMask(false);
  drawGrid(1.5, 1);
  gl.depthMask(true);

  // terrain underside
  gl.frontFace(GL.CW);
  setKind(MeshKind.Floor);
  setColorVec(skySet[EnvColor.Terrain]);
  setTransform(0, -4, 0, 0, 0, 0, 1, -1, 1);
  drawGrid(100);

  gl.frontFace(GL.CCW);

  setKind(MeshKind.Carpet);
  setTransform(0, 0, 0, 0, 0, 0, 4, 1, 8);
  setColorOKLCH(5, 5, 1);
  drawGrid(100);

  gl.frontFace(GL.CW);

  // hands
  setKind(MeshKind.Capsulite);
  for (let i = 0; i < len(hands); i += 3) {
    if (!handBlobs[(i / 18) | 0] || i % 18 == 15) {
      shape(0.025, 0.025, 0, 1);
      setTransform(hands[i], hands[i + 1], hands[i + 2]);
      setColorOKLCH(8, 9, 3);
      drawGrid(12);
    }
  }

  // the tower
  shape(15, 20, 100, 0.25);
  setColorOKLCH(9, 0, 0);
  setTransform(0, -4, -460, PI / 2, 0, 0, 1);
  drawGrid();
  setTransform(0, 120, -460, PI / 2, 0, 0, 0.7);
  drawGrid();
  shape(10, 10, 1, 1);
  setTransform(0, 220, -460, 0, 0, 0, 1);
  drawGrid();

  // looper indicator
  //if (devices[Device.Kick].actv) {
  if (audioState?.[0].some((t) => t[0] != -1)) {
    setColorOKLCH(6, 9, 3);
  } else {
    setColorOKLCH(5, 3, 24);
  }
  // first element in the compound is the indicator
  let a = looperAngle(clock.loopClock);
  looperIndicator[2] = -sin(a) * bangleRadius;
  looperIndicator[4] = cos(a) * bangleRadius;
  modelMatrix.set(wristMatrix);
  renderCompound(looperIndicator, looperAnimation, 11);
  //}

  // buttons
  buttons.forEach((b) => {
    if (b.actv) {
      const s = +!!b.stat;
      const plse = abs(sin(clock.beatClock * PI)) * b.plse;
      shape(0.05 + s * 0.01, 0.02, 0, b.squareness);
      const sc = b.actv * b.scal * (1 + 0.2 * plse);
      setTransform(
        b.x,
        buttonAnchor + b.y,
        b.z,
        0,
        0,
        0,
        sc * b.sx,
        sc * b.sy,
        0.01,
      );
      lookAt();
      setColorOKLCH(b.lum + s * 3 + plse, b.sat + s * 2, b.hue);
      drawGrid();
    }
  });

  toadState.forEach((t, i) => {
    if (t.stat) {
      setKind(MeshKind.Capsulite);
      shape(1, 1, 0, 0.9);
      setColorOKLCH(6, 4, 13);
      setTransform(
        t.pos.x,
        t.pos.y - sin(t.bounceTime) - 0.2 * t.grw,
        t.pos.z,
        0,
        t.pad,
        0,
        t.grw,
        t.grw * 0.1,
        t.grw,
      );
      drawGrid(20);
    }
  });

  drawAnimal(unicornState, unicorn, (u, i) => {
    if (eye) updateHorseTrails(i, u.stat == AnimalState.Active);
  });

  drawAnimal(toadState, toad);
  drawAnimal(whaleStates, whale);
  drawAnimal(hawkStates, hawk);
  drawAnimal(butterflyState, butterfly);

  // topside terrain, transparent floor on top of anything before it
  gl.disable(GL.CULL_FACE);

  setKind(MeshKind.Floor);
  gl.blendFunc(GL.SRC_ALPHA, GL.ONE_MINUS_SRC_ALPHA);
  setColorVec(skySet[EnvColor.Terrain]);
  setTransform(0, -4, 0);
  drawGrid(100);
  setColorVec(skySet[EnvColor.Wire]);
  drawGrid(100, 99, GL.LINE_STRIP);

  gl.depthMask(false);

  setKind(MeshKind.Trail);
  shape(1, 0, 0, 0);
  gl.blendFunc(GL.SRC_ALPHA, GL.ONE);
  gl.blendFunc(GL.SRC_ALPHA, GL.ONE_MINUS_SRC_ALPHA);
  setTransform(0, 0, 0);
  forIndex(trailCount, (i) => {
    const length = trailLengths[i];
    if (length > 1) {
      gl.uniform3fv(trailUniform, trails[i], 0, length * 6);
      setColorOKLCH(7, 0, 0);
      drawGrid(length, 1);
    }
  });

  setKind(MeshKind.Label);

  let off = text.tim;
  text.labels.forEach((l, i) => {
    setTransform(textPos.x, textPos.y - i * 0.25, textPos.z, 0, 0, 0, 0.3);
    lookAt();
    setColorVec(textColor);
    label(l, off);
    off -= len(l);
  });

  gl.disable(GL.DEPTH_TEST);
  buttons.forEach((b) => {
    if (b.actv && b.lbl) {
      let s = b.scal / 70;
      setTransform(
        b.x,
        buttonAnchor + b.y,
        b.z,
        0,
        0,
        0,
        s * b.sx,
        s * b.sy,
        s,
      );
      lookAt();
      setColorOKLCH(b.lum - 1, b.sat, b.hue);
      label(b.lbl, 30);
    }
  });
  gl.enable(GL.DEPTH_TEST);
};
