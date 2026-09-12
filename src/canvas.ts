export const cvs = document.querySelector("canvas")!;
cvs.width = innerWidth;
cvs.height = innerHeight;
export const gl = cvs.getContext("webgl2")!;
