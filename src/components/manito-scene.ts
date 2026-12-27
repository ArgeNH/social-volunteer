import {
  AmbientLight,
  BackSide,
  CapsuleGeometry,
  CircleGeometry,
  ColorManagement,
  DataTexture,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  LinearSRGBColorSpace,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshToonMaterial,
  type BufferGeometry,
  type Material,
  PerspectiveCamera,
  QuadraticBezierCurve3,
  RedFormat,
  Scene,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'

import { INK, POSES, SUN, type ManitoPose } from './manito'

// The brand's hex values reach the screen as written, like the flat drawing's.
ColorManagement.enabled = false

/** The canvas is this much larger than the drawing's box, so a jump or a turn is never cut. */
const BLEED = 1.4
const GESTURE_MS: Record<ManitoPose, number> = { saluda: 1600, senala: 1400, celebra: 1200 }
const PALM_FRONT = 22

// The drawing's coordinates (300x260, y down) to the scene's: the origin is the wrist (150,200).
const X = (x: number) => x - 150
const Y = (y: number) => 200 - y
const rad = (deg: number) => (-deg * Math.PI) / 180

type Keys = [time: number, value: number][]
/** globals.css keyframes: eases between the stops around `t` (0 to 1). */
function track(keys: Keys, t: number) {
  let [from, value] = keys[0] ?? [0, 0]
  for (const [to, next] of keys) {
    if (t <= to) return value + (next - value) * MathUtils.smoothstep(t, from, to)
    ;[from, value] = [to, next]
  }
  return value
}
const WAVE: Keys = [[0, 0], [0.15, -12], [0.35, 9], [0.55, -12], [0.75, 9], [1, 0]] // prettier-ignore
const TAP: Keys = [[0, 0], [0.2, 1], [0.4, 0], [0.6, 1], [0.8, 0], [1, 0]] // prettier-ignore
const JUMP: Keys = [[0, 0], [0.12, -4], [0.4, 34], [0.62, 0], [0.74, -2], [1, 0]] // prettier-ignore
const SQUASH: Keys = [[0, 0], [0.12, 1], [0.4, 0], [0.62, 0], [0.74, 0.6], [1, 0]] // prettier-ignore

/** Rounded slab, inflated by `i`: a rounded rectangle swept by a ball of radius `b`. */
const slab = (w: number, h: number, r: number, d: number, b: number) => (i: number) => {
  const x = w / 2 - r
  const y = h / 2 - r
  const k = r - b
  const core = d / 2 - b
  // Arcs only: they join themselves, and a repeated corner point breaks the bevel.
  const shape = new Shape()
    .absarc(x, -y, k, -Math.PI / 2, 0)
    .absarc(x, y, k, 0, Math.PI / 2)
    .absarc(-x, y, k, Math.PI / 2, Math.PI)
    .absarc(-x, -y, k, Math.PI, Math.PI * 1.5)
  const geometry = new ExtrudeGeometry(shape, {
    depth: core * 2,
    bevelSize: b + i,
    bevelThickness: b + i,
    bevelSegments: 10,
    curveSegments: 20,
  }).translate(0, 0, -core)
  // Extruded normals are faceted; the exact one points away from the nearest point of the core.
  const position = geometry.getAttribute('position')
  const normal = geometry.getAttribute('normal')
  const v = new Vector3()
  const near = new Vector2()
  for (let j = 0; j < position.count; j++) {
    v.fromBufferAttribute(position, j)
    v.x -= MathUtils.clamp(v.x, -x, x)
    v.y -= MathUtils.clamp(v.y, -y, y)
    v.z -= MathUtils.clamp(v.z, -core, core)
    near.set(v.x, v.y).clampLength(0, k)
    v.set(v.x - near.x, v.y - near.y, v.z).normalize()
    normal.setXYZ(j, v.x, v.y, v.z)
  }
  return geometry
}

function starShape(r: number, depth: number) {
  const k = r * 0.3
  const points = [[0, r], [k, k], [r, 0], [k, -k], [0, -r], [-k, -k], [-r, 0], [-k, k]] as const // prettier-ignore
  const shape = new Shape(points.map(([x, y]) => new Vector2(x, y)))
  return new ExtrudeGeometry(shape, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2)
}

/**
 * Manito in 3D (DESIGN.md › Mascota), over the flat drawing's box. Throws without WebGL.
 * `onReady` runs after the first frame and `onLost` if the browser drops the context.
 * Returns the cleanup.
 */
export function mountManito(
  host: HTMLElement,
  base: ManitoPose,
  { onReady, onLost }: { onReady: () => void; onLost: () => void },
): () => void {
  const canvas = document.createElement('canvas')
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.outputColorSpace = LinearSRGBColorSpace
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  // Larger than its box, so it must not take the clicks of what surrounds Manito.
  const inset = `${String(((1 - BLEED) / 2) * 100)}%`
  const size = `${String(BLEED * 100)}%`
  canvas.style.cssText = `position:absolute;left:${inset};top:${inset};width:${size};height:${size};max-width:none;pointer-events:none`
  host.append(canvas)

  const scene = new Scene()
  const camera = new PerspectiveCamera(28, 300 / 260, 100, 3000)
  camera.position.set(0, 70, (130 * BLEED) / Math.tan((14 * Math.PI) / 180))
  // Lights add up to one (times π, three's unit), so a lit face shows the exact brand colour.
  const sun = new DirectionalLight('#fff', 0.26 * Math.PI)
  sun.position.set(-0.6, 0.9, 1)
  scene.add(new AmbientLight('#fff', 0.74 * Math.PI), sun)

  const steps = new DataTexture(new Uint8Array([0, 150, 255]), 3, 1, RedFormat)
  steps.needsUpdate = true
  const toon = (color: string) => new MeshToonMaterial({ color, gradientMap: steps })
  const flat = (color: string) => new MeshBasicMaterial({ color })
  const skin = toon(SUN)
  const band = toon(SUN)
  const ink = flat(INK)
  const edge = new MeshBasicMaterial({ color: INK, side: BackSide })
  const shine = new MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.55 })
  const crease = new MeshBasicMaterial({ color: INK, transparent: true, opacity: 0.35 })
  const white = flat('#fff')
  const sunFlat = flat(SUN)
  const danger = flat(SUN)
  const link = flat(SUN)
  const cheek = new MeshBasicMaterial({ transparent: true, opacity: 0.5 })
  const marks = flat(SUN)
  const shade = new MeshBasicMaterial({ transparent: true, opacity: 0.14 })

  // The same tokens the flat drawing uses, again when the colour scheme changes.
  const paint = () => {
    const css = getComputedStyle(host)
    for (const m of [band, link]) m.color.set(css.getPropertyValue('--link').trim())
    for (const m of [danger, cheek]) m.color.set(css.getPropertyValue('--danger').trim())
    for (const m of [marks, shade]) m.color.set(css.color)
  }

  const add = (
    parent: Group | Mesh,
    geometry: BufferGeometry,
    m: Material,
    x = 0,
    y = 0,
    z = 0,
  ) => {
    const mesh = new Mesh(geometry, m)
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
  }
  const group = (parent: Group | Scene, x = 0, y = 0) => {
    const g = new Group()
    g.position.set(x, y, 0)
    parent.add(g)
    return g
  }
  /** Sticker edge: the same shape inflated in ink, showing only its back faces. */
  const solid = (parent: Group, shape: (i: number) => BufferGeometry, m: Material, y = 0) => {
    const mesh = add(parent, shape(0), m, 0, y)
    add(mesh, shape(3), edge)
    return mesh
  }
  type Curve = [x: number, y: number, cx: number, cy: number, dx: number, dy: number]
  /** Round-ended stroke along the drawing's `M x y q cx cy dx dy`. */
  const stroke = (parent: Group, [x, y, cx, cy, dx, dy]: Curve, r: number, m: Material, z = 0) => {
    const point = (a: number, b: number) => new Vector3(X(x + a), Y(y + b), z)
    const start = point(0, 0)
    const end = point(dx, dy)
    const g = group(parent)
    add(g, new TubeGeometry(new QuadraticBezierCurve3(start, point(cx, cy), end), 20, r, 8), m)
    for (const p of [start, end]) add(g, new SphereGeometry(r, 10, 8), m, p.x, p.y, p.z)
    return g
  }

  const pet = group(scene)
  const gesture = group(pet)
  const tilt = group(gesture)
  const body = group(tilt, 0, -40) // breathes and squashes from the base of the wrist
  const hand = group(body, 0, 40)

  const poseFingers = (pose: ManitoPose) => [...POSES[pose].fingers, POSES[pose].thumb]
  const fingers = poseFingers(base).map(([len, deg], i) => {
    const thumb = i === 4
    const r = thumb ? 9 : 8
    const long = thumb ? 70 : 92
    const pivot = group(hand, X(thumb ? 104 : 118 + 18 * i), Y(thumb ? 166 : 128))
    const bone = solid(pivot, (k) => new CapsuleGeometry(r + k, long - 2 * r, 10, 28), skin)
    add(bone, new CapsuleGeometry(1.4, 15, 4, 8), shine, -3.5, long / 2 - 17, r - 0.9)
    const knuckle = add(pivot, new TorusGeometry(r, 0.9, 6, 20, 1.5), crease)
    knuckle.rotation.set(Math.PI / 2, 0, (Math.PI - 1.5) / 2)
    return { pivot, bone, knuckle, long, len, deg }
  })

  solid(hand, slab(96, 92, 36, 2 * PALM_FRONT, 13), skin, Y(150))
  solid(hand, slab(52, 30, 6, 32, 5), band, Y(227))
  solid(hand, slab(76, 24, 10, 52, 8), band, Y(202))
  for (let i = -2; i <= 2; i++)
    add(hand, new CapsuleGeometry(1.4, 4, 4, 8), white, i * 11, Y(202), 26).rotation.z = Math.PI / 2
  stroke(hand, [128, 118, 12, -4, 26, -3], 2, shine, PALM_FRONT - 1)

  const eyes = [-15, 15].map((x) => {
    const eye = group(hand, x, Y(146))
    eye.position.z = PALM_FRONT
    add(eye, new SphereGeometry(6, 24, 18), ink).scale.z = 0.5
    add(eye, new SphereGeometry(2, 12, 10), white, 2, 2, 2.4).scale.z = 0.5
    return eye
  })
  for (const x of [-27, 27])
    add(hand, new CircleGeometry(6.5, 28), cheek, x, Y(161), PALM_FRONT + 0.3)

  const mouths = { saluda: group(hand), senala: group(hand), celebra: group(hand) }
  stroke(mouths.saluda, [138, 163, 12, 11, 24, 0], 1.75, ink, PALM_FRONT)
  stroke(mouths.senala, [140, 162, 10, 8, 20, 0], 1.75, ink, PALM_FRONT)
  stroke(mouths.senala, [128, 138, 7, -5, 14, -1], 1.5, ink, PALM_FRONT) // raised eyebrow
  const open = new Shape()
  open.moveTo(-13, 0).lineTo(13, 0)
  open.quadraticCurveTo(11, -15, 0, -15).quadraticCurveTo(-11, -15, -13, 0)
  add(mouths.celebra, new ShapeGeometry(open, 16), ink, 0, Y(160), PALM_FRONT + 0.4)
  stroke(mouths.celebra, [143, 169, 7, 5, 14, 0], 1.5, danger, PALM_FRONT + 0.4)

  // Motion marks: around the hand, outside its gesture, each growing from its own centre.
  const effects = { saluda: group(pet), senala: group(pet), celebra: group(pet) }
  const mark = (pose: ManitoPose, curve: Curve) => {
    const [x, y, , , dx, dy] = curve
    const cx = X(x + dx / 2)
    const cy = Y(y + dy / 2)
    stroke(group(effects[pose], cx, cy), curve, 1.75, marks).position.set(-cx, -cy, 0)
  }
  mark('saluda', [62, 76, -14, 24, 0, 48])
  mark('saluda', [44, 64, -20, 36, 0, 72])
  mark('saluda', [238, 76, 14, 24, 0, 48])
  mark('saluda', [256, 64, 20, 36, 0, 72])
  mark('senala', [236, 56, 9, -6, 18, -12])
  mark('senala', [244, 80, 11, -1, 22, -2])
  mark('senala', [226, 34, 3, -10, 6, -20])
  const star = (x: number, y: number, r: number, m: Material) => {
    const g = group(effects.celebra, X(x), Y(y))
    add(g, starShape(r, 6), m)
    add(g, starShape(r + 5, 3), marks)
  }
  star(58, 64, 16, danger)
  star(244, 54, 13, link)
  star(250, 150, 10, sunFlat)
  star(42, 204, 9, sunFlat) // lower than in the drawing: the 3D thumb would cross it
  add(effects.celebra, new SphereGeometry(5, 16, 12), danger, X(86), Y(34))
  add(effects.celebra, new SphereGeometry(4.5, 16, 12), link, X(216), Y(96))

  const shadow = add(pet, new CircleGeometry(1, 48), shade, 0, Y(248), -30)
  scene.attach(shadow) // stays on the ground while the hand turns

  let pose = base
  let started = 0
  let last = 0
  let request = 0
  let backToBase: ReturnType<typeof setTimeout> | undefined
  let tilted = POSES[base].tilt
  const turn = { yaw: 0, pitch: 0 }
  const target = { yaw: 0, pitch: 0 }
  const look = { x: 0, y: 0 }
  const lookTarget = { x: 0, y: 0 }

  const play = (next: ManitoPose) => {
    clearTimeout(backToBase)
    // A tap makes it jump, and then it goes back to the pose of its place.
    if (next !== base) backToBase = setTimeout(play, 2200, base)
    pose = next
    started = performance.now()
    target.yaw = Math.round(turn.yaw / (2 * Math.PI)) * 2 * Math.PI // face forward again
    target.pitch = 0
    for (const p of ['saluda', 'senala', 'celebra'] as const)
      mouths[p].visible = effects[p].visible = p === next
  }

  const frame = (now: number) => {
    request = requestAnimationFrame(frame)
    const ms = Math.max(0, now - started)
    const t = Math.min(ms / GESTURE_MS[pose], 1)
    const ease = 1 - Math.exp(-Math.min(now - last, 50) / 90)
    last = now
    turn.yaw += (target.yaw - turn.yaw) * ease
    turn.pitch += (target.pitch - turn.pitch) * ease
    look.x += (lookTarget.x - look.x) * ease
    look.y += (lookTarget.y - look.y) * ease
    pet.rotation.set(turn.pitch + look.y, turn.yaw + look.x, 0)

    tilted += (POSES[pose].tilt - tilted) * ease
    tilt.rotation.z = rad(tilted)
    const goals = poseFingers(pose)
    fingers.forEach((f, i) => {
      const [len, deg] = goals[i] ?? [f.len, f.deg]
      f.len += (len - f.len) * ease
      f.deg += (deg - f.deg) * ease
      f.pivot.rotation.z = rad(f.deg)
      f.bone.position.y = f.len + 16 - f.long / 2 // slides into the palm instead of squashing
      f.knuckle.position.y = f.len / 2 - 2
      f.knuckle.visible = f.len > 30
    })

    const jumping = pose === 'celebra'
    const tap = pose === 'senala' ? track(TAP, t) : 0
    const height = jumping ? track(JUMP, t) : 0
    const squash = jumping ? track(SQUASH, t) : 0
    gesture.position.set(tap * 10, tap * 6 + height, 0)
    gesture.rotation.z = pose === 'saluda' ? rad(track(WAVE, t)) : 0
    gesture.rotation.y = jumping ? MathUtils.smoothstep(t, 0.12, 0.62) * 2 * Math.PI : 0
    const breath = ((1 - Math.cos((now / 3200) * 2 * Math.PI)) / 2) * 0.015
    const wide = 1 + squash * 0.04 + breath
    body.scale.set(wide, 1 - squash * 0.06 - breath, wide)
    const ground = 1 - 0.4 * Math.max(0, height / 34)
    shadow.scale.set(58 * ground, 7 * ground, 1)

    const blink = (now % 4600) / 4600
    for (const eye of eyes)
      eye.scale.y = blink < 0.92 ? 1 : Math.max(0.1, Math.abs(blink - 0.96) / 0.04)
    effects[pose].children.forEach((m, i) => {
      const u = MathUtils.clamp((ms - (i % 3) * 120) / 900, 0.001, 1)
      m.scale.setScalar(u < 0.45 ? (u / 0.45) * 1.25 : 1.25 - ((u - 0.45) / 0.55) * 0.25)
    })
    renderer.render(scene, camera)
  }

  const fit = () => {
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false)
    if (canvas.clientHeight) camera.aspect = canvas.clientWidth / canvas.clientHeight
    camera.updateProjectionMatrix()
    renderer.render(scene, camera) // resizing clears the canvas, and this runs after the frame
  }

  let drag: {
    id: number
    x: number
    y: number
    yaw: number
    pitch: number
    moved: boolean
  } | null = null
  const listeners = new AbortController()
  const { signal } = listeners
  host.addEventListener(
    'pointerdown',
    (e) => {
      if (!e.isPrimary || e.button !== 0) return
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, ...target, moved: false }
      host.setPointerCapture(e.pointerId)
    },
    { signal },
  )
  window.addEventListener(
    'pointermove',
    (e) => {
      if (drag) {
        if (e.pointerId !== drag.id) return
        const dx = e.clientX - drag.x
        const dy = e.clientY - drag.y
        drag.moved ||= Math.hypot(dx, dy) > 6
        if (!drag.moved) return
        target.yaw = drag.yaw + dx * 0.011
        target.pitch = MathUtils.clamp(drag.pitch + dy * 0.006, -0.5, 0.5)
      } else if (request && e.pointerType === 'mouse') {
        const box = host.getBoundingClientRect()
        const near = (v: number) => MathUtils.clamp(v / 500, -1, 1)
        lookTarget.x = near(e.clientX - box.x - box.width / 2) * 0.5
        lookTarget.y = near(e.clientY - box.y - box.height / 2) * 0.25
      }
    },
    { signal },
  )
  host.addEventListener(
    'pointerup',
    () => {
      if (drag && !drag.moved) play('celebra')
      drag = null
    },
    { signal },
  )
  host.addEventListener('pointercancel', () => (drag = null), { signal })
  canvas.addEventListener('webglcontextlost', onLost, { signal })
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', paint, { signal })

  const resized = new ResizeObserver(fit)
  resized.observe(canvas)
  // Draws only while it is on screen, and greets each time it comes into view.
  const seen = new IntersectionObserver((entries) => {
    const visible = entries.at(-1)?.isIntersecting ?? false
    if (visible === request > 0) return
    if (visible) {
      play(base)
      request = requestAnimationFrame(frame)
    } else {
      cancelAnimationFrame(request)
      request = 0
    }
  })
  seen.observe(host)

  paint()
  fit()
  play(base)
  frame(performance.now())
  onReady()

  return () => {
    cancelAnimationFrame(request)
    clearTimeout(backToBase)
    listeners.abort()
    resized.disconnect()
    seen.disconnect()
    // Dropping the context frees every geometry, texture and program with it.
    renderer.dispose()
    renderer.forceContextLoss()
    canvas.remove()
  }
}
