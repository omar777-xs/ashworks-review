// The sign-in burn itself (burn-reveal.tsx), with no React and no DOM, so it runs the same in a
// worker (burn-worker.ts, on an OffscreenCanvas: smooth while the page is still busy loading) or,
// where workers cannot draw, on the page.

export const BURN_MS = 2400;
export const END_MS = BURN_MS + 300;

const VERTEX = `attribute vec2 p; varying vec2 uv;
void main(){ uv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;

// Per pixel only two texture reads: the noise is made once in JS (makeNoise), not every frame.
const FRAGMENT = `precision mediump float;
varying vec2 uv;
uniform float t;
uniform sampler2D noise;
uniform vec3 sheet;
uniform vec3 hot;
uniform vec3 ash;
void main(){
  float burn = clamp(t / ${BURN_MS.toFixed(1)}, 0.0, 1.0);
  float d = uv.x * 0.7 + texture2D(noise, uv).r * 0.45 - (burn * 1.6 - 0.3);
  vec4 color = vec4(0.0);
  if (d > 0.0) {
    vec3 c = mix(sheet, ash * 0.35, smoothstep(0.12, 0.0, d) * 0.8);
    color = vec4(mix(c, hot, smoothstep(0.05, 0.0, d)), 1.0);
  }
  // Ash smoke just behind the edge, drifting up, gone by the end.
  float smoke = texture2D(noise, uv * 1.3 + vec2(t * 0.00003, -t * 0.00008)).r
    * smoothstep(0.0, 0.25, -d) * smoothstep(0.5, 0.0, -d) * 0.3
    * (1.0 - smoothstep(${(BURN_MS - 400).toFixed(1)}, ${END_MS.toFixed(1)}, t));
  gl_FragColor = mix(vec4(ash * smoke, smoke), color, color.a);
}`;

/** Tileable value-noise fbm (4 octaves), 256×128, as grey bytes. A few milliseconds, once. */
function makeNoise(): Uint8Array {
  const W = 256;
  const H = 128;
  const out = new Float32Array(W * H);
  let amp = 0.5;
  for (let o = 0, cx = 6, cy = 3; o < 4; o++, cx *= 2, cy *= 2, amp /= 2) {
    const grid = Float32Array.from({ length: cx * cy }, Math.random);
    for (let y = 0; y < H; y++) {
      const gy = (y / H) * cy;
      const y0 = Math.floor(gy);
      const fy = gy - y0;
      const sy = fy * fy * (3 - 2 * fy);
      for (let x = 0; x < W; x++) {
        const gx = (x / W) * cx;
        const x0 = Math.floor(gx);
        const fx = gx - x0;
        const sx = fx * fx * (3 - 2 * fx);
        const at = (i: number, j: number) => grid[(j % cy) * cx + (i % cx)];
        const top = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * sx;
        const bottom =
          at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * sx;
        out[y * W + x] += amp * (top + (bottom - top) * sy);
      }
    }
  }
  return Uint8Array.from(out, (v) => Math.round(Math.min(1, v) * 255));
}

export type BurnOptions = {
  width: number;
  height: number;
  /** Page colour, rim colour and ash colour, each [r, g, b] in 0..1. */
  sheet: number[];
  hot: number[];
  ash: number[];
};

type Canvas = HTMLCanvasElement | OffscreenCanvas;

/** Burns the sheet by the clock (a slow device finishes on time with fewer frames). Calls onStart once
 *  the first frame (the whole sheet) is drawn, onDone(true) at the end, or onDone(false) at once if
 *  WebGL is not available. Returns a stop function. */
export function runBurn(
  canvas: Canvas,
  o: BurnOptions,
  onDone: (burned: boolean) => void,
  onStart: () => void,
) {
  canvas.width = o.width;
  canvas.height = o.height;
  const gl = canvas.getContext("webgl", {
    alpha: true,
    premultipliedAlpha: true,
  }) as WebGLRenderingContext | null;
  const compile = (type: number, source: string) => {
    const shader = gl?.createShader(type);
    if (!gl || !shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
  };
  const vs = gl && compile(gl.VERTEX_SHADER, VERTEX);
  const fs = gl && compile(gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl?.createProgram();
  if (!gl || !vs || !fs || !program) {
    onDone(false);
    return () => {};
  }
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    onDone(false);
    return () => {};
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  );
  const p = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(p);
  gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  // The noise texture (repeats, so the drifting smoke never runs off its edge).
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.LUMINANCE,
    256,
    128,
    0,
    gl.LUMINANCE,
    gl.UNSIGNED_BYTE,
    makeNoise(),
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  gl.uniform1i(gl.getUniformLocation(program, "noise"), 0);
  gl.uniform3fv(gl.getUniformLocation(program, "sheet"), o.sheet);
  gl.uniform3fv(gl.getUniformLocation(program, "hot"), o.hot);
  gl.uniform3fv(gl.getUniformLocation(program, "ash"), o.ash);
  gl.viewport(0, 0, o.width, o.height);
  const time = gl.getUniformLocation(program, "t");

  // Workers that cannot use requestAnimationFrame fall back to a 60 Hz timer.
  const frame =
    typeof requestAnimationFrame === "function"
      ? requestAnimationFrame
      : (cb: (now: number) => void) =>
          setTimeout(() => cb(performance.now()), 16) as unknown as number;
  const cancel =
    typeof cancelAnimationFrame === "function"
      ? cancelAnimationFrame
      : clearTimeout;
  let id = 0;
  const start = performance.now();
  const tick = (now: number) => {
    const t = now - start;
    gl.uniform1f(time, t);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (t >= END_MS) onDone(true);
    else id = frame(tick);
  };
  tick(start);
  onStart();
  return () => cancel(id);
}
