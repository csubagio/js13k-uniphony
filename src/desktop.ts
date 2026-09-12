import { isXRRunning } from "./xr";
import { updateClock } from "./clock";
import { animate } from "./animate";
import { gl, cvs } from "./canvas";
import { GL } from "./gl";
import { drawView } from "./draw";
import {
  buttons,
  buttonAnchor,
  handMetrics,
  HandMetricIndex,
  setButtonAnchor,
  type Button,
  textTap,
  holdButton,
} from "./hands";
import { viewer } from "./shader";
import { nextStory, updateStory } from "./story";
import { cos, f32, hypot, max, min, sin } from "./math";

let celv = 0;
let caz = 0;
let kaz = 0;
let kelv = 0;
let wid = 9;
let hei = 9;
let pressed: Button | undefined;
let dragX = 0,
  dragY = 0;
const focal = 1.376;

const desktopView = f32([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, -1.5, -1, 1]);

// prettier-ignore
const desktopProjection = f32([
  focal, 0, 0, 0,
  0, focal, 0, 0,
  0, 0, -700.1 / 699.9, -1,
  0, 0, -140 / 699.9, 0,
]);

const desktopCameraLookat = () => {
  const x = sin(caz),
    y = sin(celv),
    z = cos(caz),
    normal = 1 / hypot(1, y);
  desktopView[0] = z;
  desktopView[1] = -x * y * normal;
  desktopView[2] = -x * normal;
  desktopView[5] = normal;
  desktopView[6] = -y * normal;
  desktopView[8] = x;
  desktopView[9] = z * y * normal;
  desktopView[10] = z * normal;
  desktopView[13] = -1.5 * normal;
  desktopView[14] = 1.5 * y * normal;
};

const hitButton = (event: PointerEvent) => {
  const x = (event.clientX / wid) * 2 - 1;
  const y = 1 - (event.clientY / hei) * 2;
  const sx = x / desktopProjection[0],
    sy = y / desktopProjection[5],
    dx = -desktopView[2] + desktopView[0] * sx + desktopView[1] * sy,
    dy = -desktopView[6] + desktopView[4] * sx + desktopView[5] * sy,
    dz = -desktopView[10] + desktopView[8] * sx + desktopView[9] * sy;
  const length = dx * dx + dy * dy + dz * dz;
  let closest: Button | undefined;
  let distance = 99;
  for (const button of buttons) {
    if (button.actv) {
      const x = button.x - viewer.x;
      const y = button.y + buttonAnchor - viewer.y;
      const z = button.z - viewer.z;
      const t = (x * dx + y * dy + z * dz) / length;
      const radius = 0.05 * button.scal;
      if (
        t > 0 &&
        x * x + y * y + z * z - t * t * length < radius * radius &&
        t < distance
      ) {
        closest = button;
        distance = t;
      }
    }
  }
  return closest;
};

const releaseButton = (event: PointerEvent) => {
  if (pressed) {
    pressed.leave(handMetrics[0]);
    pressed.stat &= ~1;
    if (cvs.hasPointerCapture(event.pointerId))
      cvs.releasePointerCapture(event.pointerId);
    pressed = undefined;
  }
};

const desktopCameraProjection = () => {
  cvs.width = wid = innerWidth;
  cvs.height = hei = innerHeight;
  desktopProjection[0] = (focal * hei) / wid;
  gl.viewport(0, 0, wid, hei);
};

const drawDesktop = (__time: number) => {
  if (!isXRRunning()) {
    updateClock(__time);
    gl.clear(GL.COLOR_BUFFER_BIT | GL.DEPTH_BUFFER_BIT);
    caz += kaz * 0.04;
    celv += kelv * 0.02;
    desktopCameraLookat();
    buttons.forEach((b) => {
      if (b.actv) b.actv = min(1, b.actv + 0.1);
    });
    if (pressed) {
      holdButton(pressed, handMetrics[0]);
    }
    updateStory();
    animate();
    drawView(desktopProjection, desktopView, 1);
    requestAnimationFrame(drawDesktop);
  }
};

export const startDesktopRenderer = () => {
  onresize = desktopCameraProjection;
  desktopCameraProjection();
  setButtonAnchor(viewer.y, 1);

  onkeydown = onkeyup = (ev) => {
    let k = ev.key,
      down = +(ev.type == "keydown");
    if (k == "a") kaz = -down;
    if (k == "d") kaz = down;
    if (k == "w") kelv = down;
    if (k == "s") kelv = -down;
    if (__DEV__ && down && k == "=") nextStory();
  };

  onpointerdown = (event) => {
    if (!event.button) {
      pressed = hitButton(event);
      if (pressed) {
        dragX = event.clientX;
        dragY = event.clientY;
        handMetrics[0][HandMetricIndex.X] = handMetrics[0][HandMetricIndex.Y] =
          0.5;
        pressed.stat |= 1;
        pressed.plse = 0;
        if (pressed.lbl === textTap) pressed.lbl = "";
        pressed.enter(handMetrics[0]);
        cvs.setPointerCapture(event.pointerId);
        event.preventDefault();
      }
    }
  };
  onpointermove = (event) => {
    if (pressed) {
      handMetrics[0][HandMetricIndex.X] = min(
        1,
        max(0, 0.5 + ((event.clientX - dragX) / hei) * 2),
      );
      handMetrics[0][HandMetricIndex.Y] = min(
        1,
        max(0, 0.5 + ((dragY - event.clientY) / hei) * 2),
      );
    }
  };
  onpointerup = onpointercancel = releaseButton;

  requestAnimationFrame(drawDesktop);
};
