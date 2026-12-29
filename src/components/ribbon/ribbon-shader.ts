/** Squares of 4.5px. The curve repeats every 256 of them, so its still can tile. */
export const CELL = 4.5
export const TILE = 256

/** In squares: the box's height, the band's, and how far its two waves go up and down. */
export const SHAPES = {
  home: { rows: 96, band: 66, big: 11, small: 3.5 },
  page: { rows: 36, band: 30, big: 3, small: 1.2 },
}

const VERTEX = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }'

// One pixel per square. Its place across the band picks two neighbours of the colour list, and the
// Bayer pattern, which never moves, one of the two.
const FRAGMENT = `precision highp float;
uniform float rows, band, big, small, phase;
uniform vec3 list[6];
float bayer2(vec2 a) { a = floor(a); return fract(a.x / 2. + a.y * a.y * .75); }
float bayer8(vec2 a) { return bayer2(a * .25) * .0625 + bayer2(a * .5) * .25 + bayer2(a); }
void main() {
  vec2 cell = vec2(floor(gl_FragCoord.x), rows - 1. - floor(gl_FragCoord.y));
  float turn = (cell.x + .5) / ${TILE.toFixed(1)} * 6.283185;
  float middle = rows * .5 + big * sin(turn - phase) + small * sin(turn * 2. - phase * 2. + 1.);
  float place = clamp((cell.y + .5 - middle) / band + .5, 0., 1.) * 5.;
  float index = min(5., floor(place + fract(bayer8(cell)) * .984 + .008));
  vec3 color = list[0];
  for (int i = 1; i < 6; i++) if (index > float(i) - .5) color = list[i];
  gl_FragColor = vec4(color, 1.);
}`

/** Draws the ribbon on a canvas of one pixel per square. Throws without WebGL. */
export function ribbonPainter(canvas: HTMLCanvasElement, shape: keyof typeof SHAPES) {
  const gl = canvas.getContext('webgl', { antialias: false, preserveDrawingBuffer: true })
  if (!gl) throw new Error('No WebGL')
  const program = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)
    if (!shader) throw new Error('No shader')
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('Ribbon shader failed')
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const corner = gl.getAttribLocation(program, 'p')
  gl.enableVertexAttribArray(corner)
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0)
  const at = (name: string) => gl.getUniformLocation(program, name)
  const { rows, ...sizes } = SHAPES[shape]
  gl.uniform1f(at('rows'), rows)
  for (const [name, value] of Object.entries(sizes)) gl.uniform1f(at(name), value)
  const phase = at('phase')
  const list = at('list')
  return {
    /** The page's colour, the ribbon's four, and the page's again, as #rrggbb. */
    colors: (hex: string[]) => {
      gl.uniform3fv(
        list,
        hex.flatMap((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)),
      )
    },
    /** `turn`: how much of a wave has gone by. */
    draw: (columns: number, turn: number) => {
      if (canvas.width !== columns || canvas.height !== rows) {
        canvas.width = columns
        canvas.height = rows
        gl.viewport(0, 0, columns, rows)
      }
      gl.uniform1f(phase, turn * 2 * Math.PI)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    lose: () => gl.getExtension('WEBGL_lose_context')?.loseContext(),
  }
}
