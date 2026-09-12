import { gl } from "./canvas";
import { GL } from "./gl";
import { floor, forMap, len, randomBetween, v3 } from "./math";
import { playTextBleep } from "./audio";
import { labelCharWidths } from "./shader";
import { clock } from "./clock";

const labelCanvas = document.createElement("canvas");
labelCanvas.width = 2048;
labelCanvas.height = 2048;
const context = labelCanvas.getContext("2d")!;
context.font = "italic bold 104px serif";
context.lineWidth = 4;
context.textAlign = "center";
context.textBaseline = "middle";
forMap(256, (i) => {
  let c = String.fromCharCode(i);
  labelCharWidths[i] = context.measureText(c).width / 110;
  let y = floor(i / 16);
  let x = i - y * 16;
  x = x * 128 + 64;
  y = y * 128 + 64;
  context.fillStyle = context.strokeStyle = "#fff";
  context.strokeText(c, x, y);
  context.fillText(c, x, y);
  context.fillStyle = "#444";
  context.fillText(c, x - 4, y - 4);
});
gl.bindTexture(GL.TEXTURE_2D, gl.createTexture());
gl.texParameteri(GL.TEXTURE_2D, GL.TEXTURE_MAG_FILTER, GL.NEAREST);
gl.texParameteri(GL.TEXTURE_2D, GL.TEXTURE_MIN_FILTER, GL.NEAREST);

gl.texImage2D(GL.TEXTURE_2D, 0, GL.R8, GL.RED, GL.UNSIGNED_BYTE, labelCanvas);

export const text = {
  tim: 0,
  len: 0,
  labels: [] as string[],
};

const textTimeTail = 10;
export const textPos = v3(0);
export const textColor = v3(0);
export const textIsDone = () => text.tim >= text.len + textTimeTail;
export const playText = (t: string) => {
  text.labels = t.split("\n");
  text.tim = 0;
  text.len = len(t);
};

let lastIndex = 0;
export const updateText = () => {
  if (!textIsDone()) {
    text.tim += clock.dlta * 22;
    let index = floor(text.tim);
    if (index !== lastIndex && index < text.len)
      playTextBleep(randomBetween(0, 1));
    lastIndex = index;
  }
};
