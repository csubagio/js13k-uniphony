import { startDesktopRenderer } from "./desktop";
import { initializeAudio, setClick, setEffect } from "./audio";
import { Instrument } from "./audio-protocol";
import { enterXR } from "./xr";
import { cvs, gl } from "./canvas";
import { drawView } from "./draw";
import { f32 } from "./math";
import { animate } from "./animate";
import {
  setKind,
  MeshKind,
  setTransform,
  label,
  setColorOKLCH,
} from "./shader";
import { updateClock } from "./clock";
import { GL } from "./gl";
import { showColorPicker } from "./colorPicker";

let once = true;

if (__DESKTOP__) startDesktopRenderer();
else {
  const projection = f32([2, 0, 0, 0, 0, 4, 0, 0, 0, 0, -1, -1, 0, 0, -0.2, 0]);
  const view = f32([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, -1, -3, 1]);
  (onresize = () => {
    cvs.width = innerWidth;
    cvs.height = innerHeight;
    projection[5] = (projection[0] * cvs.width) / cvs.height;
    gl.viewport(0, 0, cvs.width, cvs.height);
  })();
  requestAnimationFrame(function draw(time) {
    updateClock(time);
    gl.clear(GL.COLOR_BUFFER_BIT | GL.DEPTH_BUFFER_BIT);
    animate();
    drawView(projection, view, 0);
    setKind(MeshKind.Label);
    setColorOKLCH(7, 7, 29);
    setTransform(0, 1.3, -2, 0, 0, 0, 0.7);
    label("uniphony", 30);
    setColorOKLCH(5, 7, 29);
    setTransform(0, 0.7, -2, 0, 0, 0, 0.3);
    label("tap to enter XR", 30);
    if (once) requestAnimationFrame(draw);
  });
}

cvs.onclick = () => {
  if (once) {
    once = false;
    initializeAudio();
    // setClick(true);
    setEffect(Instrument.Delay, 0.3, 0.6);
    if (__VR__) enterXR(gl);
  }
};

if (__DEV__) showColorPicker();
