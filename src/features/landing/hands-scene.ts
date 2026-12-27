import {
  BufferGeometry,
  CapsuleGeometry,
  CatmullRomCurve3,
  Color,
  ColorManagement,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  LatheGeometry,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  Scene,
  Shape,
  SphereGeometry,
  SplineCurve,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Material,
  type MeshStandardMaterialParameters,
} from 'three'

import { RAISED, REST, STILL } from './hand-frame'

import { HANDS } from '@/components/cause-hand'
import { CAUSES, type Cause } from '@/lib/causes'

// Same setting as manito-scene.ts, which shares the page: whichever loads first, colours match.
ColorManagement.enabled = false

/** sRGB hex to linear, by hand because colour management is off. */
function linear(hex: string) {
  const n = parseInt(hex.slice(1), 16)
  const channel = (shift: number) => {
    const c = ((n >> shift) & 255) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return new Color(channel(16), channel(8), channel(0))
}

type P3 = [x: number, y: number, z: number]
/** Moves a part on each frame: seconds, and how raised the arm is (0 to 1). */
type Move = (t: number, raised: number) => void

const mat = (hex: string, more?: MeshStandardMaterialParameters) =>
  new MeshStandardMaterial({ color: linear(hex), roughness: 0.62, ...more })

function put(parent: Group | Mesh, geometry: BufferGeometry, m: Material, x = 0, y = 0, z = 0) {
  const mesh = new Mesh(geometry, m)
  mesh.position.set(x, y, z)
  mesh.castShadow = mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

function group(parent: Group | Scene, x = 0, y = 0, z = 0) {
  const g = new Group()
  g.position.set(x, y, z)
  parent.add(g)
  return g
}

/** Round-ended tube through the points. */
function tube(parent: Group, points: [P3, P3, ...P3[]], radius: number, m: Material) {
  const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)))
  put(parent, new TubeGeometry(curve, 36, radius, 20), m)
  for (const p of [points[0], points[points.length - 1] ?? points[1]])
    put(parent, new SphereGeometry(radius, 20, 16), m, ...p)
}

const cylinder = (top: number, bottom: number, height: number) =>
  new CylinderGeometry(top, bottom, height, 40)

/** A flat shape with thickness and a soft edge, centred on z. */
const plate = (shape: Shape, depth: number, bevel = 2) =>
  new ExtrudeGeometry(shape, {
    depth,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 5,
    curveSegments: 28,
  }).translate(0, 0, -depth / 2)

function roundedBox(w: number, h: number, r: number) {
  const x = w / 2 - r
  const y = h / 2 - r
  return new Shape()
    .absarc(x, -y, r, -Math.PI / 2, 0)
    .absarc(x, y, r, 0, Math.PI / 2)
    .absarc(-x, y, r, Math.PI / 2, Math.PI)
    .absarc(-x, -y, r, Math.PI, Math.PI * 1.5)
}

/** What each hand holds, around the centre of the fist. Same objects as `CauseHand`. */
const OBJECTS: Record<Cause, (g: Group) => Move[]> = {
  environment(g) {
    tube(g, [[0, -50, 0], [0, 10, 0], [3, 62, 0], [0, 92, 0]], 5, mat('#1d6b35')) // prettier-ignore
    const leaf = new Shape()
    leaf.moveTo(0, 0)
    leaf.bezierCurveTo(16, 40, 40, 58, 78, 62)
    leaf.bezierCurveTo(74, 22, 44, -4, 0, 0)
    return (
      [
        [84, 0, '#1d6b35'],
        [58, 1, '#35a653'],
      ] as const
    ).map(([y, left, color]) => {
      // prettier-ignore
      const h = group(g, 0, y)
      h.rotation.y = left ? Math.PI - 0.35 : -0.35
      h.scale.setScalar(0.8)
      put(h, plate(leaf, 2, 2.5), mat(color))
      tube(h, [[2, 1, 4], [30, 24, 5], [58, 47, 4]], 1.3, mat('#a9e08d')) // prettier-ignore
      return (t: number) => {
        h.rotation.z = Math.sin(t * 1.7 + left * 2) * 0.07 - 0.05
      }
    })
  },
  animals(g) {
    const red = mat('#d8321c')
    const blue = mat('#1673c9')
    const yellow = mat('#ffc21a')
    const black = mat('#22101c', { roughness: 0.3 })
    const white = mat('#ffffff')
    const bird = group(g, 0, 44)
    bird.rotation.y = 0.5
    put(bird, new SphereGeometry(25, 36, 28), red, 0, 32).scale.set(0.95, 1.4, 0.95)
    const head = group(bird, 0, 74, 3)
    put(head, new SphereGeometry(21, 36, 28), red)
    for (const s of [-1, 1]) {
      put(head, new SphereGeometry(10, 24, 18), white, s * 12.5, 1, 11).scale.z = 0.75
      put(head, new SphereGeometry(4, 16, 12), black, s * 14.5, 2, 18.5)
      const wing = put(bird, new SphereGeometry(22, 28, 20), blue, s * 21, 28, -4)
      wing.scale.set(0.34, 1.45, 0.8)
      wing.rotation.z = s * 0.14
      put(bird, new SphereGeometry(16, 28, 20), yellow, s * 23, 45, -2).scale.set(0.42, 0.75, 0.9)
      tube(bird, [[s * 9, 0, 8], [s * 9, -6, 16], [s * 9, -13, 20]], 3.2, black) // prettier-ignore
    }
    put(head, new ConeGeometry(8.5, 25, 28), black, 0, -6, 23).rotation.x = 2.45
    for (const [x, m, length] of [
      [-6, blue, 74],
      [6, blue, 74],
      [0, red, 92],
    ] as const) {
      // prettier-ignore
      const feather = put(bird, new CapsuleGeometry(6, length, 8, 18), m, x, -18, -30)
      feather.rotation.x = 0.35
      feather.scale.z = 0.45
    }
    return [
      (t) => {
        head.rotation.y = Math.sin(t * 0.9) * 0.5
        head.rotation.z = Math.sin(t * 1.3) * 0.13
      },
    ]
  },
  education(g) {
    const pencil = group(g)
    pencil.rotation.y = 0.3
    const hex = (top: number, bottom: number, h: number) => new CylinderGeometry(top, bottom, h, 6)
    put(pencil, hex(15, 15, 150), mat('#ffc21a', { flatShading: true }), 0, 13)
    put(pencil, hex(5, 15, 27), mat('#f7dfb8', { flatShading: true }), 0, 101.5)
    put(pencil, hex(0.4, 5, 13), mat('#2a0a22', { flatShading: true }), 0, 121)
    put(pencil, cylinder(15, 15, 16), mat('#c9ced8', { metalness: 0.4, roughness: 0.35 }), 0, -66)
    put(pencil, cylinder(14, 14, 14), mat('#ff7fb0'), 0, -80)
    return []
  },
  health(g) {
    const white = mat('#ffffff')
    const kit = group(g, 0, 88)
    kit.rotation.y = -0.22
    put(kit, plate(roundedBox(98, 68, 13), 30, 5), mat('#e0245e'))
    const cross = [[-7, 20], [7, 20], [7, 7], [20, 7], [20, -7], [7, -7], [7, -20], [-7, -20], [-7, -7], [-20, -7], [-20, 7], [-7, 7]] as const // prettier-ignore
    put(kit, plate(new Shape(cross.map(([x, y]) => new Vector2(x, y))), 4, 1.5), white, 0, 0, 22)
    for (const x of [-30, 30]) put(kit, plate(roundedBox(12, 11, 3), 3, 1), white, x, 36, 14)
    tube(g, [[-32, 50, 0], [-29, 18, 0], [0, 4, 0], [29, 18, 0], [32, 50, 0]], 6.5, mat('#2a0a22')) // prettier-ignore
    return []
  },
  hunger_poverty(g) {
    const dark = mat('#c9590d')
    const profile = ([[0.1, -78], [4, -72], [9, -40], [14, 0], [21, 44], [23, 58], [18, 67], [0.1, 69]] as const).map(([x, y]) => new Vector2(x, y)) // prettier-ignore
    put(g, new LatheGeometry(new SplineCurve(profile).getPoints(50), 40), mat('#f0761c'))
    for (const [y, radius, turn] of [
      [56, 22, 0.2],
      [48, 21, 2.2],
      [-54, 6.6, 0.4],
    ] as const)
      // prettier-ignore
      put(g, new TorusGeometry(radius, 1.3, 8, 24, 1.3), dark, 0, y).rotation.set(
        Math.PI / 2,
        0,
        turn,
      )
    return [-1, 0, 1].map((k) => {
      const stalk = group(g, k * 5, 66, k ? 3 : -3)
      const green = mat(k ? '#35a653' : '#1d6b35')
      tube(stalk, [[0, -6, 0], [k * 7, 14, 0], [k * 12, 24, 0]], 4, green) // prettier-ignore
      // The leaf: balls that shrink towards the tip.
      for (const [d, radius] of [
        [24, 9],
        [36, 11],
        [48, 9.5],
        [58, 7],
        [66, 4.5],
      ] as const) {
        // prettier-ignore
        const far = d * (k ? 0.92 : 1.08)
        put(stalk, new SphereGeometry(radius, 20, 16), green, k * (4 + far * 0.42), far)
      }
      return (t: number) => {
        stalk.rotation.z = Math.sin(t * 2 + k) * 0.06
      }
    })
  },
  equality_inclusion(g) {
    put(g, cylinder(6.5, 6.5, 130), mat('#f7dfb8'), 0, -8)
    const sign = group(g, 0, 92)
    put(sign, cylinder(43, 43, 13), mat('#5b2bb5')).rotation.x = Math.PI / 2
    for (const z of [-1, 1]) {
      put(sign, new TorusGeometry(41, 4, 14, 60), mat('#ffc21a'), 0, 0, z * 5)
      for (const y of [-11, 11])
        put(sign, new CapsuleGeometry(5.5, 32, 8, 18), mat('#ffffff'), 0, y, z * 7).rotation.z =
          Math.PI / 2
    }
    return [
      (t) => {
        sign.rotation.y = Math.sin(t * 1.1) * 0.45
      },
    ]
  },
  children_elderly(g) {
    put(g, cylinder(4.5, 4.5, 150), mat('#fff3e0'), 0, 8, -4)
    const wheel = group(g, 0, 84, 10)
    const blade = new Shape()
    blade.moveTo(0, 0)
    blade.lineTo(0, 50)
    blade.quadraticCurveTo(34, 46, 34, 24)
    blade.closePath()
    for (let i = 0; i < 4; i++) {
      const arm = group(wheel)
      arm.rotation.z = (i * Math.PI) / 2
      const m = mat(i % 2 ? '#7cc4f5' : '#1673c9', { side: DoubleSide })
      put(arm, plate(blade, 1.5, 1.5), m).rotation.y = -0.5
    }
    put(wheel, new SphereGeometry(8, 24, 18), mat('#ffc21a'), 0, 0, 5)
    return [
      (t, raised) => {
        wheel.rotation.z = -t * 0.9 - raised * Math.PI * 2 // whole turns: raised, it looks like its still
      },
    ]
  },
  emergencies(g) {
    put(g, cylinder(13, 13, 126), mat('#2a0a22', { roughness: 0.4 }), 0, -12)
    put(g, cylinder(32, 14, 32), mat('#d52b1e'), 0, 66)
    put(g, cylinder(34, 34, 13), mat('#d52b1e'), 0, 87)
    const lens = mat('#fff3a8', { emissive: linear('#ffe777'), emissiveIntensity: 0.7 })
    put(g, cylinder(28, 28, 3), lens, 0, 94)
    put(g, new SphereGeometry(4.5, 18, 14), mat('#ffc21a'), 0, 54, 20)
    const glow = new MeshBasicMaterial({
      color: linear('#fff9cf'),
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      side: DoubleSide,
    })
    const beam = put(g, new CylinderGeometry(54, 29, 66, 40, 1, true), glow, 0, 128)
    beam.castShadow = beam.receiveShadow = false
    let lit = 0 // starts dim, like its still
    let before = Infinity
    return [
      (t, raised) => {
        lit += (raised - lit) * (1 - Math.exp(-Math.max(0, t - before) * 5))
        before = t
        glow.opacity = 0.28 + 0.3 * lit + Math.sin(t * 3) * 0.05
      },
    ]
  },
}

// The hand: bones with thickness, melted into one skin. It grips a vertical axis at the origin, with
// the fingers in front and the thumb over them.
interface Digit {
  /** Knuckle, joint, last joint and tip. */
  p: [P3, P3, P3, P3]
  /** The radius at each one. */
  r: [number, number, number, number]
}
const FINGERS: Digit[] = [
  { p: [[-20, 31, -22], [-35, 30, 3], [-14, 29, 25], [11, 27, 24]], r: [10.5, 10.6, 9.9, 8.8] }, // prettier-ignore
  { p: [[-21, 11, -22], [-38, 10.5, 4], [-15, 10, 27], [15, 9, 25]], r: [10.5, 10.8, 10.1, 9] }, // prettier-ignore
  { p: [[-20, -8, -22], [-36, -8.5, 3], [-14, -8.5, 25.5], [12, -8, 24]], r: [10, 10.3, 9.6, 8.6] }, // prettier-ignore
  { p: [[-18, -25, -21], [-31, -26, 1], [-13, -25.5, 21], [6, -24, 21]], r: [9, 9, 8.3, 7.4] }, // prettier-ignore
]
const THUMB: Digit = {
  p: [[22, -30, -8], [33, -7, 5], [31, 17, 23], [9, 30, 37]], // prettier-ignore
  r: [14, 11.6, 10.6, 8.9],
}

function bone(x: number, y: number, z: number, a: P3, b: P3, ra: number, rb: number) {
  const bx = b[0] - a[0]
  const by = b[1] - a[1]
  const bz = b[2] - a[2]
  const px = x - a[0]
  const py = y - a[1]
  const pz = z - a[2]
  const along = (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)
  const h = Math.min(1, Math.max(0, along))
  return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - ra - (rb - ra) * h
}

/** Union of two distances with a soft joint of width `k`. */
function melt(a: number, b: number, k: number) {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.min(a, b) - (h * h * k) / 4
}

function digit(x: number, y: number, z: number, { p, r }: Digit) {
  const first = bone(x, y, z, p[0], p[1], r[0], r[1])
  const middle = bone(x, y, z, p[1], p[2], r[1], r[2])
  return melt(melt(first, middle, 2.5), bone(x, y, z, p[2], p[3], r[2], r[3]), 2.5)
}

/** Distance from a point to the skin; negative inside. */
function skinDistance(x: number, y: number, z: number) {
  const qx = Math.abs(x - 2) - 14
  const qy = Math.abs(y - 1) - 22
  const qz = Math.abs(z + 20) - 1
  let d =
    Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) +
    Math.min(Math.max(qx, qy, qz), 0) -
    12
  d = melt(d, bone(x, y, z, [1, -34, -20], [0, -66, -25], 19, 17), 16)
  d = melt(d, bone(x, y, z, [0, -66, -25], [0, -150, -25], 17, 21), 6)
  if (y < -60) return d // no fingers below the wrist
  let fingers = 1e9
  for (const f of FINGERS) fingers = melt(fingers, digit(x, y, z, f), 1.6)
  d = melt(d, fingers, 5)
  d = melt(d, bone(x, y, z, THUMB.p[0], THUMB.p[1], 14, 11.6), 12)
  return melt(d, digit(x, y, z, THUMB), 1.8)
}

/** The mesh where the distance is zero (surface nets), darker in the creases. Slow: build it apart. */
export function handGeometry() {
  // A finer step only costs time: every vertex is moved onto the exact surface below.
  const STEP = 2
  const MIN = [-54, -130, -50] as const
  const cells = (size: number) => Math.ceil(size / STEP)
  const N = [cells(104), cells(180), cells(102)] as const
  const at = (i: number, j: number, k: number) => i + N[0] * (j + N[1] * k)
  const values = new Float32Array(N[0] * N[1] * N[2])
  const value = (index: number) => values[index] ?? 0
  /** Too far from the skin for it to cross this cell. */
  const empty = (index: number) => Math.abs(value(index)) > 4 * STEP
  for (let k = 0; k < N[2]; k++)
    for (let j = 0; j < N[1]; j++)
      for (let i = 0; i < N[0];) {
        const d = skinDistance(MIN[0] + i * STEP, MIN[1] + j * STEP, MIN[2] + k * STEP)
        // Far from the skin the sign cannot change: skip those cells.
        const end = Math.min(N[0], i + Math.max(1, Math.floor((Math.abs(d) / STEP) * 0.8)))
        while (i < end) values[at(i++, j, k)] = d
      }

  const vertex = new Int32Array(values.length).fill(-1)
  const positions: number[] = []
  const normals: number[] = []
  const colors: number[] = []
  const E = 0.4
  for (let k = 0; k < N[2] - 1; k++)
    for (let j = 0; j < N[1] - 1; j++)
      for (let i = 0; i < N[0] - 1; i++) {
        if (empty(at(i, j, k))) continue
        let sx = 0
        let sy = 0
        let sz = 0
        let crossings = 0
        const corner = (q: number) => value(at(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2)))
        for (let q = 0; q < 8; q++)
          for (const axis of [1, 2, 4]) {
            if (q & axis) continue
            const from = corner(q)
            const to = corner(q | axis)
            if (from < 0 === to < 0) continue
            const s = from / (from - to)
            sx += (q & 1) + (axis === 1 ? s : 0)
            sy += ((q >> 1) & 1) + (axis === 2 ? s : 0)
            sz += (q >> 2) + (axis === 4 ? s : 0)
            crossings++
          }
        if (!crossings) continue
        const x = MIN[0] + (i + sx / crossings) * STEP
        const y = MIN[1] + (j + sy / crossings) * STEP
        const z = MIN[2] + (k + sz / crossings) * STEP
        const v = new Vector3(
          skinDistance(x + E, y, z) - skinDistance(x - E, y, z),
          skinDistance(x, y + E, z) - skinDistance(x, y - E, z),
          skinDistance(x, y, z + E) - skinDistance(x, y, z - E),
        ).normalize()
        const p = new Vector3(x, y, z).addScaledVector(v, -skinDistance(x, y, z))
        const open = skinDistance(p.x + v.x * 5, p.y + v.y * 5, p.z + v.z * 5) / 5
        const light = MathUtils.clamp(open, 0, 1)
        vertex[at(i, j, k)] = positions.length / 3
        positions.push(p.x, p.y, p.z)
        normals.push(v.x, v.y, v.z)
        colors.push(0.62 + 0.38 * light, 0.42 + 0.58 * light, 0.38 + 0.62 * light)
      }

  const faces: number[] = []
  for (let k = 1; k < N[2] - 1; k++)
    for (let j = 1; j < N[1] - 1; j++)
      for (let i = 1; i < N[0] - 1; i++) {
        if (empty(at(i, j, k))) continue
        const inside = value(at(i, j, k)) < 0
        const face = (other: number, a: number, b: number, c: number, d: number) => {
          if (value(other) < 0 === inside) return
          const quad = inside ? [a, b, c, a, c, d] : [d, c, b, d, b, a]
          faces.push(...quad.map((q) => vertex[q] ?? 0))
        }
        const here = at(i, j, k)
        face(at(i + 1, j, k), at(i, j - 1, k - 1), at(i, j, k - 1), here, at(i, j - 1, k))
        face(at(i, j + 1, k), at(i - 1, j, k - 1), at(i - 1, j, k), here, at(i, j, k - 1))
        face(at(i, j, k + 1), at(i - 1, j - 1, k), at(i, j - 1, k), here, at(i - 1, j, k))
      }

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  return geometry.setIndex(faces)
}

/** Nails: on the tip of each finger, facing out. */
const nails = () =>
  [...FINGERS, THUMB].map(({ p, r }, i) => {
    const tip = new Vector3(...p[3])
    const along = tip
      .clone()
      .sub(new Vector3(...p[2]))
      .normalize()
    const out = i === 4 ? new Vector3(0.25, 0.45, 1) : new Vector3(0.15, 0, 1)
    out.addScaledVector(along, -out.dot(along)).normalize()
    const side = new Vector3().crossVectors(out, along)
    const size = r[3]
    return new Matrix4()
      .makeBasis(along, side, out)
      .scale(new Vector3(size * 0.62, size * 0.58, size * 0.24))
      .setPosition(tip.addScaledVector(out, size * 0.84).addScaledVector(along, size * 0.18))
  })

/** The canvas starts this far above the arms, so a raised object is not cut (also in `.arms`). */
const HEADROOM = 60

export interface Hands {
  choose: (index: number) => void
  unmount: () => void
}

/** The renderer, the lights and the eight arms. scripts/hand-stills.ts draws the stills with them. */
export function buildHands(skinGeometry: BufferGeometry) {
  const canvas = document.createElement('canvas')
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.autoClear = false
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap

  const scene = new Scene()
  const camera = new PerspectiveCamera(20, 1, 50, 4000)
  const sun = new DirectionalLight('#ffffff', 2.25)
  sun.position.set(-160, 330, 300)
  sun.target.position.set(0, 90, 0)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.radius = 5
  sun.shadow.normalBias = 2.5
  Object.assign(sun.shadow.camera, { left: -130, right: 130, top: 190, bottom: -190, near: 50, far: 900 }) // prettier-ignore
  const back = new DirectionalLight('#ffd0e6', 1.1)
  back.position.set(260, 60, -120)
  scene.add(sun, sun.target, back, new HemisphereLight('#ffffff', '#ff9ec8', 1.75))

  const nailGeometry = new SphereGeometry(1, 24, 18)
  const nailPlaces = nails()
  const arms = CAUSES.map((cause, i) => {
    const { skin, sleeve } = HANDS[cause]
    const root = group(scene)
    const turn = group(root)
    const arm = group(turn)
    if (i % 2) arm.scale.x = -1 // a left hand
    put(arm, skinGeometry, mat(skin, { vertexColors: true }))
    const nail = mat(skin, { roughness: 0.35 })
    nail.color.lerp(new Color(1, 0.72, 0.7), 0.3)
    for (const place of nailPlaces) {
      const mesh = put(arm, nailGeometry, nail)
      mesh.applyMatrix4(place)
      mesh.castShadow = false
    }
    const cloth = mat(sleeve, { roughness: 0.85 })
    put(arm, new CylinderGeometry(33, 37, 260, 44, 1), cloth, 0, -240, -24)
    put(arm, new TorusGeometry(29, 8.5, 18, 48), cloth, 0, -108, -24).rotation.x = Math.PI / 2
    const moves = OBJECTS[cause](group(turn))
    return {
      root,
      turn,
      moves,
      raised: 0,
      goal: 0,
      speed: 0,
      hover: 0,
      spin: 0,
      yaw: 0,
      pitch: 0,
      phase: i * 1.9,
      rest: REST[i] ?? 100,
    }
  })
  return { canvas, renderer, scene, camera, arms }
}
type Arm = ReturnType<typeof buildHands>['arms'][number]

/** Puts the camera where `height` units fit from the floor up. */
export function aimCamera(camera: PerspectiveCamera, height: number) {
  camera.position.set(0, height / 2, height / 2 / Math.tan((10 * Math.PI) / 180))
}

/** Swings an arm and moves its object, `clock` seconds after the start. */
export function poseArm(a: Arm, clock: number) {
  const t = clock + a.phase
  a.turn.rotation.set(
    0.08 + a.pitch,
    a.yaw + a.spin + Math.sin(t * 0.8) * 0.14,
    Math.sin(t * 1.15) * 0.035 + Math.sin(clock * 11) * 0.06 * a.hover,
  )
  for (const move of a.moves) move(t, a.raised)
}

/** How raised the still of a cell is right now: it may be on its way when the 3D arrives. */
function stillRaised(cell: HTMLElement | undefined, rest: number) {
  const still = cell?.querySelector('img')
  if (!still?.offsetWidth) return undefined
  const sunk = new DOMMatrix(getComputedStyle(still).transform).m42
  const height = -STILL.bottom - (sunk * STILL.width) / still.offsetWidth
  return (height - rest) / (RAISED - rest)
}

/**
 * The eight arms of the home in one canvas, each drawn over the box of its button (`cells`, in
 * `CAUSES` order). `host` is the layer the canvas fills, and `skinGeometry` comes from `handGeometry`.
 */
export function mountHands(
  host: HTMLElement,
  cells: HTMLElement[],
  chosen: number,
  skinGeometry: BufferGeometry,
  { onReady, onLost }: { onReady: () => void; onLost: () => void },
): Hands {
  const { canvas, renderer, scene, camera, arms } = buildHands(skinGeometry)
  arms.forEach((a, i) => {
    a.goal = i === chosen ? 1 : 0
    a.raised = stillRaised(cells[i], a.rest) ?? a.goal
  })
  canvas.style.cssText = 'display:block;width:100%;height:100%'
  host.append(canvas)

  const mouse = { x: 0, y: 0, inside: false }
  let request = 0
  let last = 0
  let clock = 0

  const draw = () => {
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    if (!width || !height) return
    renderer.setScissorTest(false)
    renderer.clear()
    renderer.setScissorTest(true)
    const base = canvas.getBoundingClientRect()
    arms.forEach((a, i) => {
      const box = cells[i]?.getBoundingClientRect()
      if (!box) return
      const w = box.width
      const h = box.height
      const x = box.left - base.left
      const y = box.top - base.top
      if (x > width + w * 0.35 || x + w < -w * 0.35) return // off screen, in the carousel
      const units = Math.max(305, (152 * h) / w) / h // per pixel
      const side = w * 0.35
      const W = w + side * 2
      const H = h + Math.min(HEADROOM, y)
      const bottom = height - y - h
      renderer.setViewport(x - side, bottom, W, H)
      renderer.setScissor(Math.max(0, x - side), bottom, W, H)
      camera.aspect = W / H
      aimCamera(camera, H * units)
      camera.updateProjectionMatrix()
      for (const other of arms) other.root.visible = other === a
      a.root.position.y = a.rest + (RAISED - a.rest) * a.raised + a.hover * 12
      renderer.clearDepth()
      renderer.render(scene, camera)
    })
  }

  const frame = (now: number) => {
    request = requestAnimationFrame(frame)
    const dt = Math.min(Math.max(0, now - last) / 1000, 0.04)
    last = now
    clock += dt
    const base = canvas.getBoundingClientRect()
    arms.forEach((a, i) => {
      const box = cells[i]?.getBoundingClientRect()
      if (!box) return
      // A spring: the chosen arm goes up, a little too far, and settles.
      a.speed += ((a.goal - a.raised) * 130 - a.speed * 13) * dt
      a.raised += a.speed * dt
      a.spin -= a.spin * (1 - Math.exp(-dt * 4.2))
      const centre = box.left + box.width / 2
      // In the carousel, the arms at the sides face the middle one.
      const aside = box.width > base.width * 0.4 ? (centre - base.left) / base.width - 0.5 : 0
      const dx = mouse.x - centre
      const dy = mouse.y - box.top - box.height / 2
      const over =
        mouse.inside &&
        Math.abs(dx) < box.width / 2 &&
        mouse.y > box.top &&
        mouse.y < box.bottom + 78
      a.hover += ((over ? 1 : 0) - a.hover) * (1 - Math.exp(-dt * 10))
      const ease = 1 - Math.exp(-dt * 6)
      const look = mouse.inside ? 1 : 0
      const yaw = look * MathUtils.clamp(dx / (base.width * 0.45), -1, 1) * 0.6 - aside * 0.9
      a.yaw += (yaw - a.yaw) * ease
      a.pitch += (look * MathUtils.clamp(dy / 500, -1, 1) * 0.16 - a.pitch) * ease
      poseArm(a, clock)
    })
    draw()
  }

  const listeners = new AbortController()
  const { signal } = listeners
  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'mouse')
        Object.assign(mouse, { x: e.clientX, y: e.clientY, inside: true })
    },
    { signal },
  )
  document.documentElement.addEventListener('pointerleave', () => (mouse.inside = false), {
    signal,
  })
  canvas.addEventListener('webglcontextlost', onLost, { signal })

  const resized = new ResizeObserver(() => {
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false)
    draw() // resizing clears the canvas, and this runs after the frame
  })
  resized.observe(canvas)
  // Draws only while it is on screen.
  const seen = new IntersectionObserver((entries) => {
    const visible = entries.at(-1)?.isIntersecting ?? false
    if (visible === request > 0) return
    if (visible) {
      last = performance.now()
      request = requestAnimationFrame(frame)
    } else {
      cancelAnimationFrame(request)
      request = 0
    }
  })
  seen.observe(canvas)

  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false)
  last = performance.now()
  frame(last)
  onReady()

  let current = chosen
  return {
    choose(index) {
      if (index === current) return
      current = index
      arms.forEach((a, i) => {
        a.goal = i === index ? 1 : 0
        if (i === index) a.spin = -Math.PI * 2 // a full turn on the way up
      })
    },
    unmount() {
      cancelAnimationFrame(request)
      listeners.abort()
      resized.disconnect()
      seen.disconnect()
      // Dropping the context frees every geometry, texture and program with it.
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    },
  }
}
