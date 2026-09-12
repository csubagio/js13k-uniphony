import { animate } from "./animate";
import { updateClock } from "./clock";
import { drawView } from "./draw";
import {
  clearXRInputs,
  hands,
  handSides,
  handBlobs,
  updateHandMetric,
  handMetrics,
  HandMetricIndex,
  stick,
  updateButtons,
  setButtonAnchor,
  wrist,
  wristMatrix,
} from "./hands";
import { len, v3copy } from "./math";
import { viewer } from "./shader";
import { updateStory } from "./story";
import { updateHandTrail, trailLengths } from "./trail";
import { GL } from "./gl";

const tips: XRHandJoint[] = [
  "thumb-tip",
  "index-finger-tip",
  "middle-finger-tip",
  "ring-finger-tip",
  "pinky-finger-tip",
];
let session: XRSession | undefined;

export const isXRRunning = () => {
  return !!session;
};

export const enterXR = async (gl: WebGL2RenderingContext) => {
  const xrSession = await navigator.xr!.requestSession("immersive-vr", {
    requiredFeatures: ["local-floor"],
    optionalFeatures: ["hand-tracking"],
  });
  session = xrSession;
  await gl.makeXRCompatible();
  const layer = new XRWebGLLayer(xrSession, gl);
  xrSession.updateRenderState({
    baseLayer: layer,
    depthNear: 0.1,
    depthFar: 700,
  });
  const space = await xrSession.requestReferenceSpace("local-floor");

  if (__DESKTOP__)
    xrSession.onend = () => {
      session = undefined;
    };

  const drawXR = (time: number, frame: XRFrame) => {
    updateClock(time);
    xrSession.requestAnimationFrame(drawXR);
    const pose = frame.getViewerPose(space)!;
    const viewPos = pose.transform.position;
    v3copy(viewer, viewPos);
    setButtonAnchor(viewPos.y, 0.01);
    clearXRInputs();
    let trackedHands = 0;
    for (const input of xrSession.inputSources) {
      const side = input.handedness == "right" ? 1 : 0;
      if (input.hand) {
        trackedHands |= 1 << side;
        const wristPose = frame.getJointPose!(
          input.hand.get("wrist")!,
          space,
        )!.transform;
        if (!side) {
          v3copy(wrist, wristPose.position);
          wristMatrix.set(wristPose.matrix);
        }
        const start = len(hands);
        handSides.push(side);
        handBlobs.push(0);
        for (let i = 0; i < 5; i++) {
          const tip = frame.getJointPose!(input.hand.get(tips[i])!, space)!
            .transform.position;
          hands.push(tip.x, tip.y, tip.z);
        }
        const p = wristPose.position;
        hands.push(p.x, p.y, p.z);
        updateHandMetric(side, start);
        updateHandTrail(side, start);
      } else if (input.gamepad && (input.gripSpace || input.targetRaySpace)) {
        const axes = input.gamepad.axes;
        const offset = len(axes) > 3 && (axes[2] || axes[3]) ? 2 : 0;
        const x = axes[offset],
          y = axes[offset + 1];
        if (!isNaN(x)) {
          const pose = frame.getPose!(
            input.gripSpace || input.targetRaySpace!,
            space,
          )!.transform;
          const p = pose.position;
          if (!side) {
            v3copy(wrist, p);
            wristMatrix.set(pose.matrix);
          }
          const start = len(hands);
          trackedHands |= 1 << side;
          handSides.push(side);
          handBlobs.push(1);
          for (let i = 0; i < 6; i++) hands.push(p.x, p.y, p.z);
          handMetrics[side][HandMetricIndex.X] = stick(x);
          handMetrics[side][HandMetricIndex.Y] = stick(-y);
          updateHandTrail(side, start);
        }
      }
    }
    for (let side = 0; side < 2; side++)
      if (!(trackedHands & (1 << side))) trailLengths[side] = 0;
    updateButtons();
    updateStory();
    animate();
    gl.bindFramebuffer(GL.FRAMEBUFFER, layer.framebuffer);
    gl.depthMask(true);
    gl.clear(GL.COLOR_BUFFER_BIT | GL.DEPTH_BUFFER_BIT);
    let eye = 0;
    for (const view of pose.views) {
      const viewport = layer.getViewport(view)!;
      gl.viewport(viewport.x, viewport.y, viewport.width, viewport.height);
      drawView(view.projectionMatrix, view.transform.inverse.matrix, eye++);
    }
  };
  xrSession.requestAnimationFrame(drawXR);
};
