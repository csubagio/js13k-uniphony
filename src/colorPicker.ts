import { round, pow, pi2, cos, sin, min, max } from "./math";

export const showColorPicker = () => {
  // add a color palette that lets us pick number to use in the colorChroma func
  const picker = document.createElement("canvas");
  const res = 8;
  const columns = 32;
  const rows = 10;
  const luminanceCells = 16;
  picker.width = (columns + rows) * res;
  picker.height = (rows + 1) * res;

  const s = picker.style;
  s.position = "absolute";
  s.top = "0";
  s.left = "0";
  s.height = "auto";
  s.width = "auto";
  s.zIndex = "1000";

  const ctx = picker.getContext("2d")!;
  let luminance = 6;
  let pickedX = 0;
  let pickedY = 0;
  const css = (l: number, a: number, b: number) => {
    let x = l + 0.3963 * a + 0.2158 * b;
    let y = l - 0.1056 * a - 0.0639 * b;
    let z = l - 0.0895 * a - 1.29 * b;
    x *= x * x;
    y *= y * y;
    z *= z * z;
    return `rgb(${[4.077 * x - 3.308 * y + 0.23 * z, -1.268 * x + 2.6 * y - 0.3413 * z, -0.0042 * x - 0.7034 * y + 1.708 * z].map((c) => round(255 * (c < 0.0031308 ? 12.92 * c : 1.055 * pow(c, 1 / 2.4) - 0.055)))})`;
  };
  const drawPalette = () => {
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < columns; x++) {
        const sat = (y * 0.3) / 9;
        const hue = (x * pi2) / 32;
        const lum = luminance / 9;
        ctx.fillStyle = css(lum, sat * cos(hue), sat * sin(hue));
        ctx.fillRect(x * res, y * res, res, res);
      }
    const sat = (pickedY * 0.3) / 9;
    const hue = (pickedX * pi2) / 32;
    for (let x = 0; x < luminanceCells; x++) {
      ctx.fillStyle = css(x / 9, sat * cos(hue), sat * sin(hue));
      ctx.fillRect(
        (x * columns * res) / luminanceCells,
        rows * res,
        (columns * res) / luminanceCells,
        res,
      );
    }
    ctx.fillStyle = css(luminance / 9, sat * cos(hue), sat * sin(hue));
    ctx.fillRect(columns * res, 0, rows * res, rows * res);
  };

  let pointerDown = false;
  const mouse = (event: PointerEvent) => {
    if (!pointerDown) return;
    if (event.shiftKey) luminance = min(15, luminance + 1);
    if (event.ctrlKey) luminance = max(0, luminance - 1);
    const bounds = picker.getBoundingClientRect();
    const x =
      (((event.clientX - bounds.left) * picker.width) / bounds.width / res) | 0;
    const y =
      (((event.clientY - bounds.top) * picker.height) / bounds.height / res) |
      0;
    if (y == rows && x < columns) {
      luminance = ((x * luminanceCells) / columns) | 0;
    } else if (x < columns && y < rows) {
      pickedX = x;
      pickedY = y;
    }
    let line;
    //line = `setColorOKLCH(${luminance}, ${pickedY}, ${pickedX});`;
    //line = `v3set(textColor, ${luminance}, ${pickedY}, ${pickedX});`;
    line = `${luminance}, ${pickedY}, ${pickedX}`;
    // console.log(line);
    navigator.clipboard.writeText(line);

    drawPalette();
    event.preventDefault();
    return false;
  };

  picker.onpointerdown = (ev) => {
    pointerDown = true;
    mouse(ev);
  };
  picker.onpointermove = mouse;
  picker.onpointerup = () => (pointerDown = false);
  picker.oncontextmenu = (ev) => ev.preventDefault();
  drawPalette();

  document.body.appendChild(picker);
};
