/** Draws the Fight Club picture, one moment at a time, on a see-through canvas. */
import { BODIES, FIRES, PIECES, SHEET, TALL, WIDE, blinking, burning, glintsAt, heat, moved, sparksAt, type Piece, type Who } from "./motion";

/** The canvas is this much bigger than the picture, so nobody bobs out of it. */
export const ROOM = 1.06;
const CELLS = 14, SIZE = 9, MOST = 30000;
const ORDER: Who[] = ["soldier", "shark", "molten", "lilac", "meemoo", "orb", "mac"];

const VERTEX = `#version 300 es
in vec2 at; in vec2 uv; in vec4 tint; in float kind; out vec2 vUv; out vec4 vTint; flat out int vKind;
void main() { vUv = uv; vTint = tint; vKind = int(kind);
  vec2 p = (at - vec2(${WIDE / 2}., ${TALL / 2})) / (vec2(${WIDE}., ${TALL}.) * ${ROOM / 2});
  gl_Position = vec4(p.x, -p.y, 0., 1.); }`;
// Kinds: 0 a piece of the picture, 1 heat added on top, 2 a streak, 3 a soft glow, 4 a star.
const FRAGMENT = `#version 300 es
precision highp float; uniform sampler2D sheet; in vec2 vUv; in vec4 vTint; flat in int vKind; out vec4 colour;
void main() {
  if (vKind == 0) { colour = texture(sheet, vUv) * vTint.a; return; }
  if (vKind == 1) { colour = vec4(texture(sheet, vUv).rgb * vTint.a, 0.); return; }
  float a;
  if (vKind == 2) { float side = 1. - abs(vUv.y); a = side * smoothstep(-1., .7, vUv.x) * smoothstep(1., .8, vUv.x); }
  else if (vKind == 3) { a = max(0., 1. - length(vUv)); a *= a; }
  else { vec2 q = abs(vUv); a = max(0., 1. - (q.x + q.y + 14. * q.x * q.y)); a = min(1., a * a * 2.2); }
  a *= vTint.a;
  colour = vec4(mix(vTint.rgb, vec3(1., .98, .9), a * a) * a, a * .85);
}`;

export function fightClub(canvas: HTMLCanvasElement, sheet: TexImageSource) {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: true });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, code] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(program, s);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  const data = new Float32Array(MOST * SIZE), buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  let offset = 0;
  for (const [name, n] of [["at", 2], ["uv", 2], ["tint", 4], ["kind", 1]] as const) {
    const place = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(place);
    gl.vertexAttribPointer(place, n, gl.FLOAT, false, SIZE * 4, offset * 4);
    offset += n;
  }
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  let n = 0;
  type Rgb = [number, number, number];
  const point = (x: number, y: number, u: number, v: number, [r, g, b]: Rgb, a: number, kind: number) => {
    if (n < MOST) data.set([x, y, u, v, r, g, b, a, kind], n++ * SIZE);
  };
  const WHITE: Rgb = [1, 1, 1];
  const piece = (name: Piece, alpha: number, kind: number, cells: number, place: (x: number, y: number) => [number, number]) => {
    const [x0, y0, w, h, sx, sy] = PIECES[name];
    const spots = Array.from({ length: (cells + 1) ** 2 }, (_, i) => place(x0 + ((i % (cells + 1)) / cells) * w, y0 + (Math.floor(i / (cells + 1)) / cells) * h));
    const corner = (i: number, j: number) => {
      const [x, y] = spots[j * (cells + 1) + i];
      point(x, y, (sx + (i / cells) * w) / SHEET[0], (sy + (j / cells) * h) / SHEET[1], WHITE, alpha, kind);
    };
    for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) {
      corner(i, j); corner(i + 1, j); corner(i, j + 1); corner(i + 1, j); corner(i + 1, j + 1); corner(i, j + 1);
    }
  };
  /** A box around x, y pointing along `turn`. */
  const box = (x: number, y: number, long: number, wide: number, turn: number, colour: Rgb, alpha: number, kind: number) => {
    const c = Math.cos(turn), s = Math.sin(turn);
    for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, -1], [1, 1], [-1, 1]]) point(x + u * long * c - v * wide * s, y + u * long * s + v * wide * c, u, v, colour, alpha, kind);
  };

  return {
    draw(t: number) {
      n = 0;
      FIRES.forEach(([x, y], i) => {
        const b = burning(i, t);
        box(x, y, 130 * b, 130 * b, 0, [1, 0.72, 0.36], 0.4 * b, 3);
        // The drawn sparks breathe out from their fire a little.
        const grow = 1 + (b - 0.84) * 0.22;
        piece(`burst${i}` as Piece, Math.min(1, b + 0.05), 0, 1, (px, py) => [x + (px - x) * grow, y + (py - y) * grow]);
      });
      for (const s of sparksAt(t)) {
        const dx = s.x - s.fromX, dy = s.y - s.fromY, long = Math.hypot(dx, dy) / 2 + 1.5;
        box((s.x + s.fromX) / 2, (s.y + s.fromY) / 2, long, s.size * 1.5, Math.atan2(dy, dx), [1, 0.55, 0.14], s.bright, 2);
        if (s.crackle) box(s.x, s.y, 18 * Math.sin(Math.PI * s.crackle), 18 * Math.sin(Math.PI * s.crackle), s.fromX, [1, 0.72, 0.3], 0.9, 4);
      }
      for (const who of ORDER) {
        const place = (x: number, y: number) => moved(who, x, y, t);
        piece(who, 1, 0, CELLS, place);
        if (BODIES[who].blinks.length && blinking(who, t)) piece(`${who}-blink` as Piece, 1, 0, 6, place);
        if (who === "molten") piece("molten-heat", heat(t) * 0.75, 1, CELLS, place);
      }
      for (const g of glintsAt(t)) box(g.x, g.y, g.size, g.size, g.turn, [1, 0.95, 0.75], 1, 4);

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, n * SIZE));
      gl.drawArrays(gl.TRIANGLES, 0, n);
    },
    stop() {
      gl.deleteTexture(texture); gl.deleteBuffer(buffer); gl.deleteProgram(program);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
