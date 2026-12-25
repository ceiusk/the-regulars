import * as THREE from 'three'
import type { Scene3D, Item } from './scene3d'

// Big-moment cuts, staged like a manga page in real 3D: slanted panels slide in one by one (attacker close-up, victim close-up,
// the dash), then the page cuts to one full-screen impact shot. Each panel is the live scene seen from its own camera,
// rendered into one shared render target and drawn into a slanted polygon over a speed-line backdrop.
// Learned from how Action Chess paces its cuts (how many panels, what gets a close-up); the code and look are our own.

export type CutKind = 'capture' | 'solo' | 'check' | 'promo' | 'mate'
export interface CutSpec { id: number; kind: CutKind; panels: 1 | 2 | 3; mover: 'w' | 'b'; from: string; to: string }

const FILES = 'abcdefgh'
const INK = new THREE.Color('#111111'), PAPER = new THREE.Color('#f4f1ea'), RED = new THREE.Color('#d92323')
const sqPos = (sq: string) => new THREE.Vector3(FILES.indexOf(sq[0]) - 3.5, 0, 3.5 - (Number(sq[1]) - 1))
const ease = (k: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 3)
// standing height of each piece on the stage board
const HEIGHT: Record<string, number> = { p: 0.82, n: 1.1, b: 1.26, r: 0.9, q: 1.57, k: 1.76 }

/** shared by the 3D stage and the DOM overlay so words and flashes land on the same beat (ms) */
export function cutTimeline(spec: Pick<CutSpec, 'kind' | 'panels'>) {
  const k = spec.kind
  if (k === 'promo') return { tF: 0, hit: 820, total: 1700, at: [] as number[] }
  if (k === 'solo' || k === 'check') return { tF: 560, hit: 600, total: 1250, at: [0] }
  if (k === 'mate') return { tF: 820, hit: 980, total: 3000, at: [0, 360] }
  return spec.panels === 3 ? { tF: 1060, hit: 1210, total: 2250, at: [0, 340, 680] } : { tF: 780, hit: 930, total: 1650, at: [0, 340] }
}

// panel outlines as fractions of the stage (x right, y down); the gutters between them are paper
const LAYOUT: Record<number, number[][][]> = {
  1: [[[0, 0.27], [1, 0.19], [1, 0.73], [0, 0.81]]],
  2: [[[0, 0], [1, 0], [1, 0.47], [0, 0.55]], [[0, 0.58], [1, 0.5], [1, 1], [0, 1]]],
  3: [[[0, 0], [1, 0], [1, 0.3], [0, 0.37]], [[0, 0.395], [1, 0.325], [1, 0.665], [0, 0.72]], [[0, 0.745], [1, 0.69], [1, 1], [0, 1]]],
}

const COMP_V = `varying vec2 vUv; varying vec2 vPx; attribute vec2 loc; void main(){ vUv = uv; vPx = loc; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`
const COMP_F = `precision highp float; varying vec2 vUv; varying vec2 vPx; uniform sampler2D uTex; uniform vec3 uBg; uniform vec3 uLn; uniform vec2 uCen; uniform vec2 uSize; uniform float uSeed;
float h1(float n){ return fract(sin(n*91.3458+uSeed*7.13)*43758.5453); }
void main(){
  vec4 t = texture2D(uTex, vUv);
  vec2 d = vPx - uCen; float r = length(d)/uSize.y; float a = atan(d.y, d.x)/6.2831853 + 0.5;
  float n = 72.0; float id = floor(a*n); float cell = fract(a*n);
  float hh = h1(id); float wid = 0.10 + 0.55*hh*hh;
  float spoke = step(abs(cell-0.5), wid*0.5) * step(0.16 + 0.35*h1(id+17.0), r);
  vec2 q = vPx/(uSize.y/42.0); q.x += floor(q.y)*0.5; float dt = step(length(fract(q)-0.5), clamp((r-0.35)*0.55, 0.0, 0.5));
  vec3 bg = mix(uBg, uLn, max(spoke, dt));
  gl_FragColor = vec4(t.rgb + bg*(1.0-t.a), 1.0);
}`
const BACK_F = `precision highp float; varying vec2 vUv; varying vec2 vPx; uniform vec3 uBg; uniform vec3 uLn; uniform vec2 uSize;
void main(){ vec2 q = vPx/(uSize.y/60.0); q.x += floor(q.y)*0.5; float d = step(length(fract(q)-0.5), 0.2); gl_FragColor = vec4(mix(uBg, uLn, d*0.9), 1.0); }`

interface Panel { bbox: [number, number, number, number]; border: THREE.Mesh; face: THREE.Mesh; mat: THREE.ShaderMaterial }

export class CutDirector {
  active = false
  spec: CutSpec | null = null
  private t0 = 0
  private tl = cutTimeline({ kind: 'capture', panels: 2 })
  private atk: Item | null = null
  private vic: Item | null = null
  private pawn: Item | null = null
  private A = new THREE.Vector3()
  private T = new THREE.Vector3()
  private F = new THREE.Vector3() // where the impact shot looks (the king for a check, the target square otherwise)
  private dir = new THREE.Vector3()
  private perp = new THREE.Vector3()
  private hit = false
  private cam = new THREE.PerspectiveCamera(40, 1, 0.1, 100)
  private ortho = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1)
  private compScene = new THREE.Scene()
  private backScene = new THREE.Scene()
  private backMat: THREE.ShaderMaterial | null = null
  private backMesh: THREE.Mesh | null = null
  private panels: Panel[] = []
  private rt: THREE.WebGLRenderTarget | null = null
  private size = ''
  private ring: THREE.Mesh | null = null
  private ringAt = -1

  constructor(private sc: Scene3D) {}

  private wh() { return [this.sc.canvas.clientWidth, this.sc.canvas.clientHeight] as const }

  /** (re)build the render target and the panel meshes when the stage size or the layout changes; all GPU objects are reused between cuts */
  private build(panelsN: number) {
    const [w, h] = this.wh(), px = this.sc.px
    const key = `${w}x${h}@${px}|${panelsN}`
    if (key === this.size) return
    this.dropPanels()
    this.size = key
    if (!this.rt || this.rt.width !== Math.round(w * px) || this.rt.height !== Math.round(h * 0.62 * px)) {
      this.rt?.dispose()
      this.rt = new THREE.WebGLRenderTarget(Math.round(w * px), Math.round(h * 0.62 * px), { samples: 4, depthBuffer: true })
    }
    const rt = this.rt
    this.ortho.left = 0; this.ortho.right = w; this.ortho.bottom = 0; this.ortho.top = h; this.ortho.updateProjectionMatrix()
    const geo = (P: number[][], bbox: number[]) => {
      const pos: number[] = [], uv: number[] = [], loc: number[] = []
      for (const [x, y] of P) {
        pos.push(x, y, 0); loc.push(x - bbox[0], y - bbox[1])
        uv.push((x - bbox[0]) / (rt.width / px), (y - bbox[1]) / (rt.height / px))
      }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('loc', new THREE.Float32BufferAttribute(loc, 2))
      g.setIndex([0, 1, 2, 0, 2, 3])
      return g
    }
    this.panels = (LAYOUT[panelsN] ?? LAYOUT[2]).map((frac) => {
      const poly = frac.map(([fx, fy]) => [fx * w, (1 - fy) * h])
      const ys = poly.map((p) => p[1]), bbox: [number, number, number, number] = [0, Math.min(...ys), w, Math.max(...ys)]
      const c = poly.reduce((a, p) => [a[0] + p[0] / 4, a[1] + p[1] / 4], [0, 0])
      const inner = poly.map((p) => { const dx = c[0] - p[0], dy = c[1] - p[1], l = Math.hypot(dx, dy) || 1; return [p[0] + (dx / l) * 3.4, p[1] + (dy / l) * 3.4] })
      const mat = new THREE.ShaderMaterial({ vertexShader: COMP_V, fragmentShader: COMP_F, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTex: { value: rt.texture }, uBg: { value: new THREE.Color() }, uLn: { value: new THREE.Color() }, uCen: { value: new THREE.Vector2() }, uSize: { value: new THREE.Vector2(w, bbox[3] - bbox[1]) }, uSeed: { value: 0 } } })
      const border = new THREE.Mesh(geo(poly, bbox), new THREE.MeshBasicMaterial({ color: INK, depthTest: false, side: THREE.DoubleSide }))
      const face = new THREE.Mesh(geo(inner, bbox), mat)
      border.renderOrder = 1; face.renderOrder = 2
      this.compScene.add(border, face)
      return { bbox, border, face, mat }
    })
    if (!this.backMat) {
      this.backMat = new THREE.ShaderMaterial({ vertexShader: COMP_V, fragmentShader: BACK_F, depthTest: false, depthWrite: false, uniforms: { uBg: { value: PAPER.clone() }, uLn: { value: new THREE.Color('#bdb8ab') }, uSize: { value: new THREE.Vector2(w, h) } } })
      const g = new THREE.PlaneGeometry(1, 1); g.setAttribute('loc', new THREE.BufferAttribute(new Float32Array(8), 2))
      this.backMesh = new THREE.Mesh(g, this.backMat); this.backScene.add(this.backMesh)
    }
    const bm = this.backMesh!
    bm.scale.set(w, h, 1); bm.position.set(w / 2, h / 2, 0)
    const L = bm.geometry.getAttribute('loc') as THREE.BufferAttribute // plane vertex order: tl, tr, bl, br
    L.setXY(0, 0, h); L.setXY(1, w, h); L.setXY(2, 0, 0); L.setXY(3, w, 0); L.needsUpdate = true
    this.backMat.uniforms.uSize.value.set(w, h)
  }
  private dropPanels() {
    for (const p of this.panels) { this.compScene.remove(p.border, p.face); p.border.geometry.dispose(); (p.border.material as THREE.Material).dispose(); p.face.geometry.dispose(); p.mat.dispose() }
    this.panels = []
    this.size = ''
  }
  dispose() {
    this.dropPanels(); this.rt?.dispose(); this.rt = null
    this.backMat?.dispose(); this.backMesh?.geometry.dispose()
    if (this.ring) { this.ring.geometry.dispose(); (this.ring.material as THREE.Material).dispose() }
  }

  // ------------------------------------------------------------------ start / stop
  start(spec: CutSpec) {
    const sc = this.sc
    if (this.active) this.stop()
    this.spec = spec; this.tl = cutTimeline(spec); this.hit = false; this.active = true; this.ringAt = -1
    if (spec.kind !== 'capture' && sc.dying) sc.flushDying()
    sc.tweens.length = 0
    for (const it of sc.items.values()) it.mesh.scale.set(1, 1, 1) // a move tween cut short must not leave a piece half-grown
    this.A = sqPos(spec.from); this.T = sqPos(spec.to); this.F.copy(this.T)
    this.dir = this.T.clone().sub(this.A).setY(0)
    if (this.dir.lengthSq() < 1e-4) this.dir.set(0, 0, -1)
    this.dir.normalize()
    const s = sc.flipped ? -1 : 1
    this.perp = new THREE.Vector3(-this.dir.z, 0, this.dir.x)
    if (this.perp.z * s < 0) this.perp.negate() // the camera stays on the player's side of the line
    const enemy = spec.mover === 'w' ? 'b' : 'w'
    this.atk = sc.items.get(spec.to) ?? null
    this.vic = null
    if (spec.kind === 'capture' && sc.dying) { this.atk = sc.dying.atk; this.vic = sc.dying.victim; this.F.copy(sc.dying.victim.mesh.position) }
    else if (spec.kind === 'mate' || spec.kind === 'check') { this.vic = [...sc.items.values()].find((i) => i.type === 'k' && i.color === enemy) ?? null; if (this.vic) this.F.copy(this.vic.mesh.position) }
    if (this.atk) { this.atk.mesh.position.copy(this.A); this.atk.mesh.position.y = 0 }
    if (spec.kind === 'promo') { // charge up as a pawn, the new piece appears at the strike
      const m = sc.makePiece('p', spec.mover); m.position.copy(this.T); sc.root.add(m)
      this.pawn = { mesh: m, type: 'p', color: spec.mover, sq: spec.to }
    }
    sc.labels.visible = false; sc.overlays.visible = false
    sc.darkShards = spec.kind === 'mate'
    this.build(spec.kind === 'promo' ? 1 : spec.panels)
    this.t0 = performance.now()
    if (!this.ring) {
      const g = new THREE.RingGeometry(0.86, 1, 56); g.rotateX(-Math.PI / 2)
      this.ring = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: INK, transparent: true, depthTest: false, depthWrite: false }))
      this.ring.renderOrder = 30
    }
    if (!this.ring.parent) sc.scene.add(this.ring)
    this.ring.visible = false
    sc.renderer.autoClear = false
    sc.dirty = true
    this.render(performance.now()) // draw the first panel before the browser paints, so the stage never flashes its idle view
  }

  /** compile the compositing shaders and allocate the render target ahead of the first cut, so it does not hitch or flash black */
  warm() {
    const [w, h] = this.wh()
    if (!w || !h) return
    this.build(3)
    const r = this.sc.renderer
    this.compScene.children.forEach((c) => { c.visible = true })
    const was = r.autoClear
    r.autoClear = true
    r.render(this.backScene, this.ortho); r.render(this.compScene, this.ortho)
    r.autoClear = was
    this.compScene.children.forEach((c) => { c.visible = false })
    this.size = ''
  }

  /** end the cut (finished or tapped away): leave the board as the move left it */
  stop() {
    if (!this.active) return
    const sc = this.sc, r = sc.renderer
    this.active = false
    r.autoClear = true
    r.setRenderTarget(null); r.setScissorTest(false)
    r.setViewport(0, 0, sc.canvas.clientWidth, sc.canvas.clientHeight)
    r.setClearColor(PAPER, 1)
    if (this.pawn) { sc.root.remove(this.pawn.mesh); this.pawn = null }
    if (sc.dying) sc.flushDying()
    else if (this.atk) { this.atk.mesh.position.copy(this.T); this.atk.mesh.position.y = 0 }
    if (this.spec?.kind === 'capture' && this.vic && !this.hit) sc.root.remove(this.vic.mesh)
    for (const it of sc.items.values()) it.mesh.visible = true
    if (this.ring) this.ring.visible = false
    sc.labels.visible = true; sc.overlays.visible = true; sc.darkShards = false
    this.spec = null; this.atk = null; this.vic = null
    sc.dirty = true
  }

  // ------------------------------------------------------------------ helpers
  private focus(pos: THREE.Vector3, look: THREE.Vector3, fov: number, aspect: number, shake = 0) {
    const c = this.cam
    c.fov = fov; c.aspect = aspect; c.updateProjectionMatrix()
    c.position.copy(pos)
    if (shake) c.position.add(new THREE.Vector3((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake))
    c.lookAt(look)
    this.lookAt.copy(look)
  }
  private lookAt = new THREE.Vector3()
  /** hide bystanders standing between the camera and what it looks at, so nothing blocks the actors */
  private clearSightline() {
    const a = this.cam.position, b = this.lookAt, abx = b.x - a.x, abz = b.z - a.z, l2 = abx * abx + abz * abz || 1
    for (const it of this.sc.items.values()) {
      if (it === this.atk || it === this.vic || !it.mesh.visible) continue
      const p = it.mesh.position, k = Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.z - a.z) * abz) / l2))
      if (Math.hypot(p.x - (a.x + abx * k), p.z - (a.z + abz * k)) < 0.85 && k < 0.97) it.mesh.visible = false
    }
  }
  /** pieces in shot: the actors and whatever stands within r squares of the action */
  private show(at: THREE.Vector3, r: number) {
    for (const it of this.sc.items.values()) {
      const p = it.mesh.position
      it.mesh.visible = (it === this.atk && !(this.pawn && !this.hit)) || it === this.vic || (it !== this.atk && Math.hypot(p.x - at.x, p.z - at.z) < r)
    }
  }

  /** where the attacker is at time t (ms into the cut) */
  private place(t: number) {
    const { A, T, dir, atk } = this
    const spec = this.spec!, tl = this.tl
    if (!atk || spec.kind === 'promo') return
    const dist = A.distanceTo(T)
    const p = new THREE.Vector3()
    if (spec.kind === 'capture' || spec.kind === 'mate') {
      const run = tl.at[tl.at.length - 1] + 140
      if (t < run) p.copy(A).addScaledVector(dir, 0.05 * (t / run))
      else if (t < tl.tF) p.copy(A).addScaledVector(dir, dist * 0.3 * ease((t - run) / Math.max(1, tl.tF - run)))
      else { // new page: a short run-up, then the lunge
        const start = T.clone().addScaledVector(dir, -Math.min(2.0, Math.max(1.3, dist * 0.6)))
        p.copy(start).lerp(T.clone().addScaledVector(dir, spec.kind === 'capture' ? -0.85 : -0.95), ease((t - tl.tF) / 150))
        if (t > tl.hit) p.lerp(T, ease((t - tl.hit) / 160))
      }
    } else p.copy(A).lerp(T, ease(t / Math.max(1, tl.tF - 80))) // solo / check: one dash across the board during the panel
    atk.mesh.position.set(p.x, atk.type === 'n' ? 0.45 * Math.sin(Math.PI * Math.min(1, t / Math.max(1, tl.hit))) : 0, p.z)
  }

  // ------------------------------------------------------------------ frame
  render(now: number) {
    if (!this.active || !this.spec) return
    const sc = this.sc, r = sc.renderer, spec = this.spec, tl = this.tl
    const [w, h] = this.wh()
    if (!w || !h) return
    this.build(spec.kind === 'promo' ? 1 : spec.panels)
    let t = now - this.t0
    this.place(t)
    if (!this.hit && t >= tl.hit) { // the strike lands: hit-stop, shake, the victim bursts
      this.hit = true
      const add = spec.kind === 'mate' ? 220 : 130
      if (spec.kind === 'promo') this.promoteBurst()
      else if ((spec.kind === 'capture' || spec.kind === 'mate') && this.vic) { sc.root.remove(this.vic.mesh); sc.shatter(this.vic, true); if (spec.kind === 'capture') sc.dying = null }
      sc.freezeUntil = now + add; sc.shake = spec.kind === 'mate' ? 1.6 : 1.1
      this.t0 += add; t -= add
      for (const tw of sc.tweens) tw.t0 += add
      for (const sh of sc.shards) sh.born += add
      this.ringAt = now
    }
    r.setRenderTarget(null); r.setScissorTest(false); r.setViewport(0, 0, w, h)
    r.setClearColor(spec.kind === 'mate' && t >= tl.tF ? INK : PAPER, 1)
    r.clear()

    if (spec.kind !== 'promo' && t < tl.tF) {
      this.compScene.children.forEach((c) => { c.visible = false })
      r.render(this.backScene, this.ortho)
      this.panels.forEach((p, i) => {
        const at = tl.at[i] ?? 0
        if (t < at) return
        const [bx, by, bx2, by2] = p.bbox, bw = bx2 - bx, bh = by2 - by
        const shot = this.shot(spec.kind === 'solo' || spec.kind === 'check' ? 'dash' : i === 0 ? 'hero' : i === 1 ? 'victim' : 'dash', (t - at) / 1000, bw / bh)
        this.show(shot.near, 2.7); this.clearSightline()
        const rw = Math.round(bw * sc.px), rh = Math.round(bh * sc.px)
        r.setRenderTarget(this.rt)
        this.rt!.viewport.set(0, 0, rw, rh); this.rt!.scissor.set(0, 0, rw, rh); this.rt!.scissorTest = true
        r.setClearColor(0x000000, 0); r.clear()
        r.render(sc.scene, this.cam)
        r.setRenderTarget(null); r.setViewport(0, 0, w, h)
        const off = (i % 2 === 0 ? -1 : 1) * (1 - ease((t - at) / 210)) * w * 1.08 // panels alternate sliding in from the left and the right
        const u = p.mat.uniforms
        u.uBg.value.copy(shot.ink ? INK : PAPER); u.uLn.value.copy(shot.ink ? PAPER : INK)
        u.uCen.value.set(shot.cen[0] * bw, (1 - shot.cen[1]) * bh); u.uSeed.value = Math.floor(now / 70) % 97
        this.compScene.children.forEach((c) => { c.visible = c === p.border || c === p.face })
        p.border.position.x = off; p.face.position.x = off
        r.render(this.compScene, this.ortho)
        void by
      })
    } else { // the full-screen impact page
      this.fin(Math.max(0, t - tl.tF) / 1000, w / h)
      this.show(this.F, spec.kind === 'mate' ? 2.6 : 3.6); this.clearSightline()
      r.render(sc.scene, this.cam)
      this.tickRing(now)
    }
    sc.shake *= 0.9
  }

  /** camera for one panel at local time lt (s); returns the background polarity, the speed-line centre (0..1 in the panel) and a point to keep in shot */
  private shot(kind: 'hero' | 'victim' | 'dash', lt: number, aspect: number) {
    const { A, T, dir, perp, atk, vic } = this
    const spec = this.spec!
    const push = 1.12 - 0.2 * Math.min(1, lt / 0.7)
    if (kind === 'hero') { // low, close, looking up at the attacker
      const hg = atk ? HEIGHT[atk.type] : 1, c = atk ? atk.mesh.position.clone() : A.clone()
      const pos = c.clone().addScaledVector(perp, (1.25 + hg * 0.95) * push).addScaledVector(dir, -0.3); pos.y = 0.2 + hg * 0.15
      this.focus(pos, c.clone().setY(hg * 0.6), 48, aspect)
      return { ink: false, cen: [0.5, 0.5], near: c }
    }
    if (kind === 'victim') { // high, looking down at the one about to be hit; white pieces get a black panel so they pop
      const hg = vic ? HEIGHT[vic.type] : 1, c = vic ? vic.mesh.position.clone() : T.clone()
      const pos = c.clone().addScaledVector(dir, -(0.75 + hg * 0.35) * push).addScaledVector(perp, 0.55); pos.y = hg * 0.9 + 1.0
      this.focus(pos, c.clone().setY(hg * 0.42), 46, aspect)
      return { ink: (vic?.color ?? 'w') === 'w', cen: [0.5, 0.45], near: c }
    }
    const c = atk ? atk.mesh.position.clone() : A.clone() // the dash: low behind the runner, the target dead ahead
    const pos = c.clone().addScaledVector(dir, -1.15 * push).addScaledVector(perp, 0.4); pos.y = 0.5
    this.focus(pos, T.clone().setY(0.55), spec.kind === 'solo' || spec.kind === 'check' ? 60 : 66, aspect)
    return { ink: false, cen: [0.5, 0.52], near: c.clone().lerp(T, 0.5) }
  }

  private fin(lt: number, aspect: number) {
    const spec = this.spec!, { F, dir, perp } = this
    const jit = this.sc.shake * 0.22
    if (spec.kind === 'promo') {
      const k = ease((lt * 1000) / 760)
      const pos = F.clone().addScaledVector(perp, 5.0 - 1.8 * k); pos.y = 2.8 - 1.3 * k
      this.focus(pos, F.clone().setY(0.6 + 0.2 * k), 40, aspect, this.hit ? jit : 0)
      const ms = lt * 1000, m = this.ring!.material as THREE.MeshBasicMaterial
      if (ms < 780) { this.ring!.visible = true; this.ring!.scale.setScalar(1.35 - 0.4 * ((ms % 260) / 260)); this.ring!.position.set(F.x, 0.03, F.z); m.color.copy(Math.floor(ms / 260) % 2 ? RED : INK); m.opacity = 1 }
      return
    }
    const mid = F.clone(); if (spec.kind === 'mate' || spec.kind === 'check') mid.lerp(this.T, 0.45) // keep the piece that struck in frame beside its target
    const side = perp.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), spec.kind === 'mate' ? 0.3 * lt : 0)
    const dist = spec.kind === 'mate' ? 6.0 - 0.7 * Math.min(1, lt) : spec.kind === 'check' ? 5.8 : 6.2
    const pos = mid.clone().addScaledVector(side, dist).addScaledVector(dir, -0.2); pos.y = spec.kind === 'mate' ? 1.7 : 2.2
    this.focus(pos, mid.clone().setY(0.6), 40, aspect, jit)
  }

  private promoteBurst() {
    const sc = this.sc
    if (this.pawn) { sc.root.remove(this.pawn.mesh); sc.darkShards = false; sc.shatter(this.pawn, true); this.pawn = null }
    if (this.atk) { const m = this.atk.mesh, s1 = m.scale.clone(); m.scale.multiplyScalar(0.3); const s0 = m.scale.clone(); sc.tween(300, (k) => m.scale.lerpVectors(s0, s1, ease(k))) }
  }

  private tickRing(now: number) {
    const ring = this.ring!, spec = this.spec!, m = ring.material as THREE.MeshBasicMaterial
    if (this.ringAt < 0) return
    const k = (now - this.ringAt) / (spec.kind === 'promo' ? 520 : 560)
    ring.visible = k < 1
    ring.position.set(this.F.x, 0.03, this.F.z); ring.scale.setScalar(spec.kind === 'promo' ? 1 + 1.6 * ease(k) : 0.4 + 1.9 * ease(k))
    m.color.copy(spec.kind === 'capture' ? INK : RED); m.opacity = 1 - k * k
  }
}
