/**
 * chip.ts: draws a ground's list of triangles onto a canvas.
 *
 * One WebGL 2 context in an OffscreenCanvas serves every ground on the page, because browsers cap active
 * WebGL contexts (often around 16) and a documentation page can mount more grounds than that. Each picture
 * transfers to the target canvas via `transferToImageBitmap()` and a `bitmaprenderer` context.
 *
 * Without WebGL 2 or OffscreenCanvas, `fill()` draws a still picture into a 2D canvas once per size, color,
 * or ground change, scaling down when the pixel count would take longer than about 80 ms.
 */
import { fill } from './fill.js';
import { Shapes, SIZE, type View } from './shapes.js';

export type DrawGround = (shapes: Shapes, view: View) => void;

const GROUND_VERTEX = `#version 300 es
precision highp float;
uniform vec2 pixels;
uniform float dpr;
in vec2 place;
in vec2 tone;
in vec2 near;
out vec2 g;
out vec2 e;
void main() {
  g = tone;
  e = near;
  gl_Position = vec4(place * dpr / pixels * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
}`;

const GROUND_FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 pixels;
uniform float dpr;
uniform vec3 base;
in vec2 g;
in vec2 e;
out vec4 ink;
float dither(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}
void main() {
  float a = g.y * clamp(min(e.x, e.y) * dpr + 0.5, 0.0, 1.0);
  float n = dither(vec2(gl_FragCoord.x, pixels.y - gl_FragCoord.y));
  ink = vec4((base + g.x + (n - 0.5) / 255.0) * a, a);
}`;

const CONTEXT_OPTIONS: WebGLContextAttributes = {
  alpha: false,
  antialias: false,
  depth: false,
  stencil: false,
  powerPreference: 'low-power',
};

/** Pixel budget for the 2D `fill()` fallback so one still stays near 80 ms on large screens while keeping 1x screenshots full resolution. */
const MAX_FILL_PIXELS = 1_400_000;

/** One WebGL 2 program and buffer bound to a canvas (shared OffscreenCanvas or an own HTMLCanvasElement). */
export class GroundPainter {
  readonly surface: OffscreenCanvas | HTMLCanvasElement;
  readonly gl: WebGL2RenderingContext;
  private program: WebGLProgram | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private buffer: WebGLBuffer | null = null;
  private uPixels: WebGLUniformLocation | null = null;
  private uDpr: WebGLUniformLocation | null = null;
  private uBase: WebGLUniformLocation | null = null;
  private lost = false;
  private readonly restoreListeners = new Set<() => void>();

  constructor(surface: OffscreenCanvas | HTMLCanvasElement) {
    this.surface = surface;
    const gl = surface.getContext('webgl2', CONTEXT_OPTIONS);
    if (!gl) throw new Error('WebGL 2 is unavailable');
    this.gl = gl;
    this.compileGroundProgram();
    surface.addEventListener('webglcontextlost', this.onLost);
    surface.addEventListener('webglcontextrestored', this.onRestored);
  }

  get isLost(): boolean {
    return this.lost || this.gl.isContextLost();
  }

  onRestore(listener: () => void): () => void {
    this.restoreListeners.add(listener);
    return () => {
      this.restoreListeners.delete(listener);
    };
  }

  private readonly onLost = (event: Event): void => {
    event.preventDefault();
    this.lost = true;
    this.program = null;
    this.vao = null;
    this.buffer = null;
  };

  private readonly onRestored = (): void => {
    this.lost = false;
    this.compileGroundProgram();
    for (const listener of [...this.restoreListeners]) listener();
  };

  private compileGroundProgram(): void {
    const { gl } = this;
    const program = gl.createProgram();
    const vs = gl.createShader(gl.VERTEX_SHADER);
    const fs = gl.createShader(gl.FRAGMENT_SHADER);
    if (!program || !vs || !fs) {
      this.lost = true;
      return;
    }
    gl.shaderSource(vs, GROUND_VERTEX);
    gl.compileShader(vs);
    gl.shaderSource(fs, GROUND_FRAGMENT);
    gl.compileShader(fs);
    if (!gl.getShaderParameter(vs, gl.COMPILE_STATUS) || !gl.getShaderParameter(fs, gl.COMPILE_STATUS)) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.deleteProgram(program);
      this.lost = true;
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.bindAttribLocation(program, 0, 'place');
    gl.bindAttribLocation(program, 1, 'tone');
    gl.bindAttribLocation(program, 2, 'near');
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      this.lost = true;
      return;
    }

    const vao = gl.createVertexArray();
    const buffer = gl.createBuffer();
    if (!vao || !buffer) {
      gl.deleteProgram(program);
      this.lost = true;
      return;
    }
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    for (let i = 0; i < 3; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 2, gl.FLOAT, false, SIZE * 4, i * 8);
    }

    gl.useProgram(program);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.FUNC_ADD);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    this.program = program;
    this.vao = vao;
    this.buffer = buffer;
    this.uPixels = gl.getUniformLocation(program, 'pixels');
    this.uDpr = gl.getUniformLocation(program, 'dpr');
    this.uBase = gl.getUniformLocation(program, 'base');
  }

  /** Renders `shapes` into the painter's own surface at pixel size `pw x ph`. Returns false while context is lost. */
  render(shapes: Shapes, pw: number, ph: number, dpr: number, base: readonly number[]): boolean {
    if (this.isLost || !this.program || !this.vao || !this.buffer) return false;
    const { gl, surface } = this;
    if (surface.width !== pw || surface.height !== ph) {
      surface.width = pw;
      surface.height = ph;
    }
    gl.viewport(0, 0, pw, ph);
    gl.clearColor(base[0]!, base[1]!, base[2]!, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (shapes.many === 0) return true;
    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.uniform2f(this.uPixels, pw, ph);
    gl.uniform1f(this.uDpr, dpr);
    gl.uniform3f(this.uBase, base[0]!, base[1]!, base[2]!);
    gl.bufferData(gl.ARRAY_BUFFER, shapes.all, gl.STREAM_DRAW, 0, shapes.many * SIZE);
    gl.drawArrays(gl.TRIANGLES, 0, shapes.many);
    return true;
  }

  dispose(): void {
    this.surface.removeEventListener('webglcontextlost', this.onLost);
    this.surface.removeEventListener('webglcontextrestored', this.onRestored);
    this.restoreListeners.clear();
  }
}

const sharedShapes = new Shapes();
const bitmapContexts = new WeakMap<HTMLCanvasElement, ImageBitmapRenderingContext>();
const fallbackContexts = new WeakMap<HTMLCanvasElement, CanvasRenderingContext2D>();

let sharedPainter: GroundPainter | null | undefined;
let sharedOffscreen: OffscreenCanvas | null = null;

function ensureShared(): GroundPainter | null {
  if (sharedPainter !== undefined) return sharedPainter;
  if (typeof OffscreenCanvas !== 'function') {
    sharedPainter = null;
    return null;
  }
  try {
    const surface = new OffscreenCanvas(1, 1);
    const painter = new GroundPainter(surface);
    if (painter.isLost) {
      sharedPainter = null;
      return null;
    }
    sharedOffscreen = surface;
    sharedPainter = painter;
    return painter;
  } catch {
    sharedPainter = null;
    return null;
  }
}

/** Whether the shared WebGL 2 + OffscreenCanvas painter is available in this environment. */
export function hasGroundChip(): boolean {
  return ensureShared() !== null;
}

/** Access to the shared WebGL 2 context for measurements and context-loss tests. */
export function sharedGroundGl(): WebGL2RenderingContext | null {
  return ensureShared()?.gl ?? null;
}

/** Registers a callback to run after a lost shared WebGL context is restored. */
export function onGroundChipRestore(listener: () => void): () => void {
  const painter = ensureShared();
  return painter ? painter.onRestore(listener) : () => {};
}

/** Resets cached chip probing between tests. */
export function resetGroundChip(): void {
  sharedPainter?.dispose();
  sharedPainter = undefined;
  sharedOffscreen = null;
}

function bitmapContextOf(canvas: HTMLCanvasElement): ImageBitmapRenderingContext | null {
  const cached = bitmapContexts.get(canvas);
  if (cached) return cached;
  try {
    const ctx = canvas.getContext('bitmaprenderer', { alpha: false });
    if (ctx) bitmapContexts.set(canvas, ctx);
    return ctx;
  } catch {
    return null;
  }
}

function fallbackContextOf(canvas: HTMLCanvasElement): CanvasRenderingContext2D | null {
  const cached = fallbackContexts.get(canvas);
  if (cached) return cached;
  try {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (ctx) fallbackContexts.set(canvas, ctx);
    return ctx;
  } catch {
    return null;
  }
}

/** Draws `build` into `canvas` via the shared WebGL 2 OffscreenCanvas painter. Returns false if unavailable or context is lost. */
export function drawGroundOnChip(
  canvas: HTMLCanvasElement,
  build: DrawGround,
  pw: number,
  ph: number,
  dpr: number,
  time: number,
  waves: View['waves'],
  base: readonly number[],
): boolean {
  if (pw <= 0 || ph <= 0) return true;
  const painter = ensureShared();
  if (!painter || !sharedOffscreen) return false;
  if (painter.isLost) return true; // Keep the last drawn picture until context returns.
  const target = bitmapContextOf(canvas);
  if (!target) return false;
  const w = pw / dpr;
  const h = ph / dpr;
  sharedShapes.begin(dpr);
  build(sharedShapes, { w, h, dpr, time, waves });
  if (!painter.render(sharedShapes, pw, ph, dpr, base)) return true;
  if (canvas.width !== pw || canvas.height !== ph) {
    canvas.width = pw;
    canvas.height = ph;
  }
  const bitmap = sharedOffscreen.transferToImageBitmap();
  target.transferFromImageBitmap(bitmap);
  return true;
}

/** Fallback without WebGL 2 or OffscreenCanvas: draws one still via `fill()` into a 2D canvas, scaling down above the pixel budget. */
export function drawGroundFallback(
  canvas: HTMLCanvasElement,
  build: DrawGround,
  pw: number,
  ph: number,
  dpr: number,
  time: number,
  waves: View['waves'],
  base: readonly number[],
): boolean {
  if (pw <= 0 || ph <= 0) return true;
  const ctx = fallbackContextOf(canvas);
  if (!ctx) return false;
  const w = pw / dpr;
  const h = ph / dpr;
  const scale = pw * ph > MAX_FILL_PIXELS ? Math.sqrt(MAX_FILL_PIXELS / (pw * ph)) : 1;
  const drawDpr = dpr * scale;
  const fw = Math.max(1, Math.round(w * drawDpr));
  const fh = Math.max(1, Math.round(h * drawDpr));
  sharedShapes.begin(drawDpr);
  build(sharedShapes, { w, h, dpr: drawDpr, time, waves });
  const pixels = fill(sharedShapes, w, h, drawDpr, base);
  if (canvas.width !== fw || canvas.height !== fh) {
    canvas.width = fw;
    canvas.height = fh;
  }
  if (typeof ImageData === 'function') {
    ctx.putImageData(new ImageData(pixels, fw, fh), 0, 0);
  } else {
    const img = ctx.createImageData(fw, fh);
    img.data.set(pixels);
    ctx.putImageData(img, 0, 0);
  }
  return true;
}
