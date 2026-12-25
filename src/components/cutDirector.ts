import { paintLettering, inkBounds, BIG_WORDS, WORD_STYLE, type WordStyle, type WordLook } from './lettering'
import * as THREE from 'three'
import { invertInk, setPaper } from './scene3d'
import type { Scene3D, Item } from './scene3d'

// Big-moment cuts, staged like a manga page in real 3D: slanted panels slide in one by one (attacker close-up, victim close-up,
// the dash), then the page cuts to one full-screen impact shot. Each panel is the live scene seen from its own camera,
// rendered into one shared render target and drawn into a slanted polygon over a speed-line backdrop.
// Learned from how Action Chess paces its cuts (how many panels, what gets a close-up); the code and look are our own.

export type CutKind = 'capture' | 'solo' | 'check' | 'promo' | 'mate'
export interface CutSpec { id: number; kind: CutKind; panels: 1 | 2 | 3; mover: 'w' | 'b'; from: string; to: string; word?: string }
/** local-space clip planes of a broken piece's chunk; the default never clips */
export const noClip = () => [0, 1, 2].map(() => new THREE.Vector4(0, 0, 0, -1e3))
/** the full treatment: a queen-sized capture is staged as its own sequence (anticipation, the blow, the break, the aftermath) */
export const isBig = (s: Pick<CutSpec, 'kind' | 'panels'>) => (s.kind === 'capture' && s.panels === 3) || s.kind === 'mate' || s.kind === 'check' // checkmate is the biggest blow of the game: the mating piece strikes the king with its own attack
/** painted words are kept: each is drawn, measured and uploaded once (ahead of the first cut when the board is idle), and the same texture is reused */
interface WordArt { tex: THREE.CanvasTexture; box: [number, number, number, number] }
const wordArts = new Map<string, WordArt>()
const wordArt = (word: string, style: WordStyle): WordArt => {
  const look = (globalThis as { __cutLook?: WordLook }).__cutLook ?? 'ink' // two looks are on trial; the default is the first
  const key = word + '|' + (style ?? '') + '|' + look
  let a = wordArts.get(key)
  if (!a) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512
    paintLettering(c, word, style, [...word].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 97, 7), look)
    a = { tex: new THREE.CanvasTexture(c), box: inkBounds(c) }; wordArts.set(key, a)
  }
  return a
}
const lastVar: Record<string, number> = {} // which of a piece's two attacks it used last: never the same twice in a row
const HOLD = 240 // ms the inverted frame is held on the blow

const FILES = 'abcdefgh'
const WHITE = new THREE.Color('#ffffff'), INK = new THREE.Color('#111111'), PAPER = new THREE.Color('#f4f1ea'), RED = new THREE.Color('#d92323')
const sqPos = (sq: string) => new THREE.Vector3(FILES.indexOf(sq[0]) - 3.5, 0, 3.5 - (Number(sq[1]) - 1))
const ease = (k: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 3)
// standing height of each piece on the stage board
const HEIGHT: Record<string, number> = { p: 0.82, n: 1.1, b: 1.26, r: 0.9, q: 1.57, k: 1.76 }

/** shared by the 3D stage and the DOM overlay so words and flashes land on the same beat (ms) */
export function cutTimeline(spec: Pick<CutSpec, 'kind' | 'panels'>) {
  const k = spec.kind
  if (isBig(spec)) return k === 'mate' ? { tF: 640, hit: 1000, total: 4300, at: [0, 70, 140] } : k === 'check' ? { tF: 0, hit: 560, total: 1150, at: [0] } : { tF: 520, hit: 840, total: 1550, at: [0, 70, 140] } // the mate leaves room for its name and the chapter card
  if (k === 'promo') return { tF: 0, hit: 820, total: 2500, at: [] as number[] }
  if (k === 'solo' || k === 'check') return { tF: 560, hit: 600, total: 1250, at: [0] }
  if (k === 'mate') return { tF: 820, hit: 980, total: 3000, at: [0, 360] }
  return spec.panels === 3 ? { tF: 1060, hit: 1210, total: 2250, at: [0, 340, 680] } : { tF: 780, hit: 930, total: 1650, at: [0, 340] }
}

// panel outlines as fractions of the stage (x right, y down); the gutters between them are paper
const LAYOUT: Record<number, number[][][]> = {
  1: [[[0, 0.27], [1, 0.19], [1, 0.73], [0, 0.81]]],
  2: [[[0, 0], [1, 0], [1, 0.47], [0, 0.55]], [[0, 0.58], [1, 0.5], [1, 1], [0, 1]]],
  4: [[[0, 0], [1, 0], [1, 0.5], [0, 0.6]], [[0, 0.63], [0.56, 0.615], [0.5, 1], [0, 1]], [[0.585, 0.613], [1, 0.6], [1, 1], [0.535, 1]]], // the big cut: one tall panel, two narrow ones under it
  5: [[[0, 0], [0.64, 0], [0.58, 1], [0, 1]], [[0.675, 0], [1, 0], [1, 1], [0.615, 1]]], // knight: one tall panel looking up at it, a narrow one for the victim
  6: [[[0, 0], [1, 0], [1, 0.36], [0, 0.43]], [[0, 0.46], [1, 0.39], [1, 1], [0, 1]]], // rook: a wide low panel straight down the file
  7: [[[0.05, 0.92], [0.9, 0.05], [1, 0.12], [0.12, 1]], [[0, 0], [0.87, 0], [0, 0.9], [0, 0.9]], [[1, 0.18], [1, 1], [0.18, 1], [0.18, 1]]], // bishop: a thin diagonal slit, then the page cut in two triangles along it
  8: [[[0, 0], [1, 0], [1, 1], [0, 1]]], // pawn: one full panel, a tiny pawn in front of the towering victim
  9: [[[0, 0.02], [1, 0], [1, 0.3], [0, 0.38]], [[0, 0.34], [1, 0.42], [1, 0.68], [0, 0.62]], [[0, 0.66], [1, 0.72], [1, 1], [0, 1]]], // queen: three wide diagonal bands stacked down the page, flashing in one after another
  10: [[[0, 0], [1, 0], [1, 1], [0, 1]]], // king: one full-screen low angle
  3: [[[0, 0], [1, 0], [1, 0.3], [0, 0.37]], [[0, 0.395], [1, 0.325], [1, 0.665], [0, 0.72]], [[0, 0.745], [1, 0.69], [1, 1], [0, 1]]],
}

const COMP_V = `varying vec2 vUv; varying vec2 vPx; attribute vec2 loc; void main(){ vUv = uv; vPx = loc; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`
const COMP_F = `precision highp float; varying vec2 vUv; varying vec2 vPx; uniform sampler2D uTex; uniform vec3 uBg; uniform vec3 uLn; uniform vec2 uCen; uniform vec2 uSize; uniform float uSeed; uniform float uSil;
float h1(float n){ return fract(sin(n*91.3458+uSeed*7.13)*43758.5453); }
void main(){
  vec4 t = texture2D(uTex, vUv);
  if(uSil > 0.5 && t.a > 0.5 && !(t.r > 0.55 && t.g < 0.35)){ vec2 sq = vPx/(uSize.y/90.0); sq.x += floor(sq.y)*0.5; t.rgb = vec3(mix(1.0, 0.1, step(length(fract(sq)-0.5), 0.34))); } // the hero as a tone-only silhouette, only the eye stays red
  vec2 d = vPx - uCen; float r = length(d)/uSize.y; float a = atan(d.y, d.x)/6.2831853 + 0.5;
  float n = 140.0; float id = floor(a*n); float cell = fract(a*n);
  float hh = h1(id); float wid = 0.10 + 0.55*hh*hh;
  float spoke = step(abs(cell-0.5), wid*0.5) * step(0.16 + 0.35*h1(id+17.0), r);
  vec2 q = vPx/(uSize.y/100.0); q.x += floor(q.y)*0.5; float dt = step(length(fract(q)-0.5), clamp((r-0.3)*0.6, 0.0, 0.46));
  vec3 bg = mix(uBg, uLn, max(spoke, dt));
  gl_FragColor = vec4(t.rgb + bg*(1.0-t.a), 1.0);
}`
const FIN_F = `precision highp float; varying vec2 vUv; varying vec2 vPx; uniform vec3 uBg; uniform vec3 uLn; uniform vec2 uCen; uniform vec2 uSize; uniform float uSeed; uniform float uK;
float h1(float n){ return fract(sin(n*91.3458+uSeed*7.13)*43758.5453); }
void main(){
  vec2 d = vPx - uCen; float r = length(d)/uSize.y; float a = atan(d.y, d.x)/6.2831853 + 0.5;
  float n = 150.0; float id = floor(a*n); float cell = fract(a*n);
  float hh = h1(id); float wid = 0.1 + 0.5*hh*hh;
  float spoke = step(abs(cell-0.5), wid*0.5*clamp((r-0.15)*1.8, 0.15, 1.0)) * step(0.22 + 0.3*h1(id+17.0), r) * step(h1(id+3.0), uK);
  vec2 q = vPx/(uSize.y/120.0); q.x += floor(q.y)*0.5; float dt = step(length(fract(q)-0.5), 0.46*clamp((r-0.25)*1.6, 0.0, 1.0)*clamp((vPx.y/uSize.y-0.3)*2.0, 0.0, 1.0)); // very fine tone that thins to blank white around the hit
  gl_FragColor = vec4(mix(uBg, uLn, max(spoke, dt)), 1.0);
}`
const OVL_F = `precision highp float; varying vec2 vUv; varying vec2 vPx; uniform vec3 uLn; uniform vec2 uCen; uniform vec2 uSize; uniform float uSeed;
float h1(float n){ return fract(sin(n*91.3458+uSeed*7.13)*43758.5453); }
void main(){
  vec2 d = vPx - uCen; float r = length(d)/uSize.y; float a = atan(d.y, d.x)/6.2831853 + 0.5;
  float n = 90.0; float id = floor(a*n); float cell = fract(a*n);
  float wid = 0.1 + 0.55*h1(id)*h1(id);
  float low = smoothstep(0.62, 0.05, vPx.y/uSize.y); // lines thrown into the lower corners, thin at the tip and heavy at the edge
  float spoke = step(abs(cell-0.5), wid*0.5*clamp((r-0.45)*1.6, 0.0, 1.0)) * step(0.5 + 0.25*h1(id+5.0), r);
  if (spoke*low < 0.5) discard;
  gl_FragColor = vec4(uLn, 1.0);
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
  // the big cut
  private big = false
  private holdEnd = 0
  private impactAt = 0
  private broke = false
  private lastNow = 0
  private finMat: THREE.ShaderMaterial | null = null
  private finScene = new THREE.Scene()
  private ovlScene = new THREE.Scene()
  private ovlMat: THREE.ShaderMaterial | null = null
  private chunks: { p: THREE.Group; v: THREE.Vector3; w: THREE.Vector3; mats: THREE.ShaderMaterial[] }[] = []
  private wordSpr: THREE.Sprite | null = null
  private inv = false
  private burst = false
  private variant = 0
  private dest = new THREE.Vector3() // where the attacker really ends up (the victim's square in a capture, its own square in a mate)
  private warmTimers: number[] = [] // the timers that warm up the words
  private ghosts: THREE.Object3D[] = []
  private cracks: THREE.Object3D[] = []
  private crackMats: THREE.Material[] = []
  private crackGeos: THREE.BufferGeometry[] = []
  private crackAt = -1
  private rookF = 0
  private crackTex: THREE.Texture[] = []
  private pathLen() { return Math.min(6.5, Math.max(1.8, this.A.distanceTo(this.T))) }
  private flat: { m: THREE.Object3D; v: THREE.Vector3; w: THREE.Vector3; rest: boolean; solid?: boolean }[] = []
  private chunkInk = new THREE.Color('#111111')
  private chunkPaper = new THREE.Color('#ffffff')
  private chunkCrown = new THREE.Color('#ea4f86')
  private chunkLine = new THREE.Color('#111111')
  private wordBox = [0, 0, 0, 0]
  private roll = 0
  private eyes: THREE.Group | null = null
  private eyeGeo: THREE.SphereGeometry | null = null
  private eyeBox: THREE.BoxGeometry | null = null
  private eyeMats: THREE.MeshBasicMaterial[] = []

  constructor(private sc: Scene3D) {}

  private pn() { const s = this.spec!; return s.kind === 'promo' ? 1 : this.big ? ({ n: 5, r: 6, b: 7, p: 8, q: 9, k: 10 } as Record<string, number>)[this.atk?.type ?? ''] ?? 3 : s.panels }
  private wh() { return [this.sc.canvas.clientWidth, this.sc.canvas.clientHeight] as const }

  /** (re)build the render target and the panel meshes when the stage size or the layout changes; all GPU objects are reused between cuts */
  private build(panelsN: number) {
    const [w, h] = this.wh(), px = this.sc.px
    const key = `${w}x${h}@${px}|${panelsN}`
    if (key === this.size) return
    this.dropPanels()
    this.size = key
    if (!this.rt || this.rt.width !== Math.round(w * px) || this.rt.height !== Math.round(h * px)) {
      this.rt?.dispose()
      this.rt = new THREE.WebGLRenderTarget(Math.round(w * px), Math.round(h * px), { samples: 4, depthBuffer: true })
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
      const ys = poly.map((p) => p[1]), xs = poly.map((p) => p[0]), bbox: [number, number, number, number] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
      const c = poly.reduce((a, p) => [a[0] + p[0] / 4, a[1] + p[1] / 4], [0, 0])
      const inner = poly.map((p) => { const dx = c[0] - p[0], dy = c[1] - p[1], l = Math.hypot(dx, dy) || 1; return [p[0] + (dx / l) * 3.4, p[1] + (dy / l) * 3.4] })
      const mat = new THREE.ShaderMaterial({ vertexShader: COMP_V, fragmentShader: COMP_F, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTex: { value: rt.texture }, uBg: { value: new THREE.Color() }, uLn: { value: new THREE.Color() }, uCen: { value: new THREE.Vector2() }, uSize: { value: new THREE.Vector2(bbox[2] - bbox[0], bbox[3] - bbox[1]) }, uSeed: { value: 0 } } })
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
    this.abortRehearsal()
    this.flatGeo?.forEach((g) => g.dispose()); this.flatMat?.forEach((m) => m.dispose()); this.flatEdge?.forEach((m) => m.dispose()); this.flatGeo = this.flatMat = null; this.flatEdge = null; this.dropPanels(); this.dropChunks(); this.removeEyes(); this.eyeGeo?.dispose(); this.eyeBox?.dispose(); this.eyeMats.forEach((m) => m.dispose()); this.rt?.dispose(); this.rt = null
    this.finMat?.dispose(); (this.wordSpr?.material as THREE.Material | undefined)?.dispose()
    this.backMat?.dispose(); this.backMesh?.geometry.dispose()
    if (this.ring) { this.ring.geometry.dispose(); (this.ring.material as THREE.Material).dispose() }
  }

  // ------------------------------------------------------------------ start / stop
  start(spec: CutSpec) {
    const sc = this.sc
    if (this.active) this.stop()
    this.spec = spec; this.tl = cutTimeline(spec); this.hit = false; this.active = true; this.ringAt = -1
    this.dropCracks(); this.crackAt = -1
    this.big = isBig(spec); this.broke = false; this.burst = false; this.holdEnd = 0; this.lastNow = 0; this.roll = 0
    if (spec.kind !== 'capture' && sc.dying) sc.flushDying()
    sc.tweens.length = 0
    for (const it of sc.items.values()) it.mesh.scale.set(1, 1, 1) // a move tween cut short must not leave a piece half-grown
    this.A = sqPos(spec.from); this.T = sqPos(spec.to); this.dest = this.T.clone()
    if (spec.kind === 'mate' || spec.kind === 'check') { const kg = [...sc.items.values()].find((i) => i.type === 'k' && i.color !== spec.mover); if (kg) this.T = kg.mesh.position.clone().setY(0) } // the mating piece strikes the king where it stands, then goes back to its own square
    this.F.copy(this.T)
    this.dir = this.T.clone().sub(this.A).setY(0)
    if (this.dir.lengthSq() < 1e-4) this.dir.set(0, 0, -1)
    this.dir.normalize()
    const s = sc.flipped ? -1 : 1
    this.perp = new THREE.Vector3(-this.dir.z, 0, this.dir.x)
    if (this.perp.z * s < 0) this.perp.negate() // the camera stays on the player's side of the line
    const enemy = spec.mover === 'w' ? 'b' : 'w'
    this.atk = sc.items.get(spec.to) ?? null
    this.vic = null
    if (spec.kind === 'capture' && sc.dying) { this.atk = sc.dying.atk; this.vic = sc.dying.victim; this.F.copy(sc.dying.victim.mesh.position); if (this.big) { clearTimeout(sc.dying.timer); sc.dying = null } } // the big cut owns the strike
    else if (spec.kind === 'mate' || spec.kind === 'check') { this.vic = [...sc.items.values()].find((i) => i.type === 'k' && i.color === enemy) ?? null; if (this.vic) this.F.copy(this.vic.mesh.position) }
    if (this.atk) { this.atk.mesh.position.copy(this.A); this.atk.mesh.position.y = 0 }
    if (spec.kind === 'promo') { // charge up as a pawn, the new piece appears at the strike
      const m = sc.makePiece('p', spec.mover); m.position.copy(this.T); sc.root.add(m)
      this.pawn = { mesh: m, type: 'p', color: spec.mover, sq: spec.to }
    }
    const lt0 = this.atk?.type ?? '', ov = (globalThis as { __cutVariant?: number }).__cutVariant
    this.variant = !this.big ? 0 : ov ?? (lastVar[lt0] = 1 - (lastVar[lt0] ?? 1))
    sc.labels.visible = false; sc.overlays.visible = false
    sc.darkShards = spec.kind === 'mate'
    sc.tileMats.forEach((m) => { m.uniforms.uTone.value = this.big ? 2 : 0 })
    if (sc.bgMat) sc.bgMat.uniforms.uMin.value = this.big ? 0.3 : 0
    const inked = this.big || spec.kind === 'promo'
    setPaper(inked); PAPER.set(inked ? '#ffffff' : '#f4f1ea')
    if (spec.kind === 'promo') { for (const sh of sc.shards) sc.fx.remove(sh.m); sc.shards.length = 0 } // nothing left over from the move itself
    if (this.big && this.atk?.type === 'n') this.addEyes()
    if (inked) sc.whiteTone(true)
    this.build(this.pn())
    if (this.backMat) { this.backMat.uniforms.uBg.value.copy(PAPER); this.backMat.uniforms.uLn.value.set(this.big ? '#ffffff' : '#bdb8ab') }
    this.t0 = performance.now()
    if (!this.ring) {
      const g = new THREE.RingGeometry(0.985, 1, 56); g.rotateX(-Math.PI / 2)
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

  /** paint, measure and upload every impact word while the board is idle, so the first cut does not stall on them */
  rehearse() {
    const sc = this.sc, timers = this.warmTimers
    let i = 0
    for (const [k, ws] of Object.entries(BIG_WORDS)) for (const w of ws) timers.push(window.setTimeout(() => sc.renderer.initTexture(wordArt(w.normalize('NFC').toUpperCase(), WORD_STYLE[k]).tex), 500 + 120 * i++))
  }
  private abortRehearsal() {
    this.warmTimers.forEach((t) => clearTimeout(t))
    this.warmTimers = []
  }

  /** end the cut (finished or tapped away): leave the board as the move left it */
  stop() {
    if (!this.active) return
    const sc = this.sc, r = sc.renderer
    this.active = false
    this.inv = false; setPaper(false); PAPER.set('#f4f1ea'); sc.cutPage(false); sc.cutLines(1)
    r.autoClear = true
    r.setRenderTarget(null); r.setScissorTest(false)
    r.setViewport(0, 0, sc.canvas.clientWidth, sc.canvas.clientHeight)
    r.setClearColor(PAPER, 1)
    if (this.pawn) { sc.root.remove(this.pawn.mesh); this.pawn = null }
    if (this.spec?.kind === 'promo') { sc.whiteTone(false); this.dropFlat() }
    if (this.crackSpr) { sc.scene.remove(this.crackSpr); (this.crackSpr.material as THREE.SpriteMaterial).map?.dispose(); this.crackSpr.material.dispose(); this.crackSpr = null }
    if (this.beam) { sc.scene.remove(this.beam); this.beam.geometry.dispose(); (this.beam.material as THREE.Material).dispose(); this.beam = null }
    if (this.big) {
      this.dropChunks(); this.removeEyes(); this.dropCracks(); this.ghosts.forEach((g) => g.parent?.remove(g)); this.ghosts = []; sc.whiteTone(false)
      if (this.spec?.kind === 'mate' || this.spec?.kind === 'check') { if (this.vic) { this.vic.mesh.visible = true; if (!this.vic.mesh.parent) sc.root.add(this.vic.mesh) } } // the king stands again for the board behind the result
      else if (this.vic?.mesh.parent) sc.root.remove(this.vic.mesh)
      if (this.atk) { this.atk.mesh.position.copy(this.dest); this.atk.mesh.position.y = 0; this.atk.mesh.quaternion.identity(); this.atk.mesh.scale.set(1, 1, 1) }
      if (this.wordSpr) this.wordSpr.visible = false
      this.hit = true
    } else if (sc.dying) sc.flushDying()
    else if (this.atk) { this.atk.mesh.position.copy(this.T); this.atk.mesh.position.y = 0 }
    if (this.spec?.kind === 'capture' && this.vic && !this.hit) sc.root.remove(this.vic.mesh)
    for (const it of sc.items.values()) it.mesh.visible = true
    if (this.ring) this.ring.visible = false
    sc.labels.visible = true; sc.overlays.visible = true; sc.darkShards = false
    sc.tileMats.forEach((m) => { m.uniforms.uTone.value = 0 })
    if (sc.bgMat) sc.bgMat.uniforms.uMin.value = 0
    this.spec = null; this.atk = null; this.vic = null
    sc.dirty = true
  }


  // ------------------------------------------------------------------ the big cut: a queen taken
  /** an inked red eye on each side of the knight's head, for the cut only: it is what makes the silhouette read as a horse */
  private addEyes() {
    const it = this.atk
    if (!it || it.type !== 'n') return
    let inner: THREE.Object3D | null = null
    it.mesh.traverse((o) => { if (!inner && (o as THREE.Mesh).isMesh && o.userData.pick) inner = o.parent })
    if (!inner) return
    this.eyeGeo ??= new THREE.SphereGeometry(1, 14, 10)
    if (!this.eyeMats.length) this.eyeMats = [new THREE.MeshBasicMaterial({ color: INK }), new THREE.MeshBasicMaterial({ color: RED })]
    const g = new THREE.Group()
    for (const z of [-1, 1]) { // a narrow slit slanting down toward the muzzle, under a heavy brow: menacing, not startled
      const rot = -0.42 * z
      const brow = new THREE.Mesh(this.eyeBox ??= new THREE.BoxGeometry(1, 1, 1), this.eyeMats[0]); brow.scale.set(0.2, 0.034, 0.05); brow.position.set(0.1, 1.325, z * 0.215); brow.rotation.z = rot * 1.15
      const ring = new THREE.Mesh(this.eyeGeo, this.eyeMats[0]); ring.scale.set(0.105, 0.05, 0.05); ring.position.set(0.1, 1.265, z * 0.225); ring.rotation.z = rot
      const iris = new THREE.Mesh(this.eyeGeo, this.eyeMats[1]); iris.scale.set(0.088, 0.03, 0.05); iris.position.set(0.1, 1.265, z * 0.238); iris.rotation.z = rot
      g.add(brow, ring, iris)
    }
    ;(inner as THREE.Object3D).add(g); this.eyes = g
  }
  private removeEyes() { this.eyes?.parent?.remove(this.eyes); this.eyes = null }
  /** a knight's profile runs along its local x; turn it to face the target so the camera beside the line sees a horse in profile */
  private facing() {
    const f0x = this.atk?.color === 'w' ? -1 : 1
    return new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(this.dir.x, this.dir.z) - Math.atan2(f0x, 0))
  }
  private bigAxis() { return new THREE.Vector3(-this.dir.z, 0, this.dir.x) } // +angle about it tips a piece's head backwards, away from the target

  /** poses the knight and the queen for time t (ms into the cut; frozen while the blow is held) */
  private poseBig(t: number, now: number) {
    const { A, T, dir, atk, vic, tl } = this
    const dd = Math.min(2.4, A.distanceTo(T)), S = T.clone().addScaledVector(dir, -dd), Kp = T.clone().addScaledVector(dir, -1.0)
    const ax = this.bigAxis(), since = this.hit ? now - this.impactAt : 0, post = Math.max(0, since - HOLD)
    if (atk) {
      const ty = atk.type, pos = A.clone(), far = T.clone().addScaledVector(dir, -(ty === 'r' || ty === 'b' ? this.pathLen() : ty === 'p' ? 1.8 : ty === 'k' ? (this.variant === 1 ? 1.8 : 3.2) : 2.7))
      let th = 0, sx = 1, sy = 1, y = 0, tr = 0, spin = 0, lay = false // tr: how much of a speed trail to draw
      const sm = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k) }
      if (t < tl.tF) { // wind-up, away from the target
        pos.lerpVectors(A, far, ease((t - 150) / (tl.tF - 150)))
        th = 0.42 * ease((t - 40) / 260)
        if (ty === 'n') y = 1.0 * ease((t - 300) / 300)
      } else if (t < tl.hit) { // the attack: one continuous move that ends on the victim's square
        const u = Math.min(1, (t - tl.tF) / (tl.hit - tl.tF))
        if (ty === 'n') { // hangs at the top for a beat, then comes straight down
          pos.lerpVectors(far, T, sm(0.4, 1, u)); y = (1 - sm(0.45, 1, u)) * (1 + 0.7 * Math.sin(Math.PI * Math.min(1, u / 0.45)))
          th = 0.42 * (1 - sm(0, 0.3, u)) - 0.95 * sm(0.55, 1, u); sy = 1 + 0.34 * sm(0.78, 1, u); sx = 1 - 0.14 * sm(0.78, 1, u)
        } else if (ty === 'r') { // straight, heavy, gaining speed
          pos.lerpVectors(far, T, Math.pow(u, 1.8)); this.rookF = Math.pow(u, 1.8); th = 0.42 * (1 - sm(0, 0.25, u)) - 0.14 * u; sy = 1 + 0.12 * u; sx = 1 - 0.05 * u; tr = sm(0.4, 0.7, u)
        } else if (ty === 'b') { // a held crouch, then the diagonal dash straight through
          const d = sm(0.5, 1, u); this.rookF = d; pos.lerpVectors(far, T, d); th = 0.42 * (1 - sm(0.3, 0.6, u)) + 0.04 * Math.sin(u * 30) - 0.3 * d; sy = 0.9 + 0.3 * d; sx = 1 - 0.1 * d; tr = sm(0.55, 0.8, u)
        } else if (ty === 'p') { // a small quick rising uppercut
          pos.lerpVectors(far, T, sm(0.35, 1, u)); y = 0.5 * Math.sin(Math.PI * sm(0.45, 1, u)); th = 0.3 * (1 - sm(0, 0.4, u)) - 0.8 * sm(0.6, 1, u); sy = 1 + 0.3 * sm(0.7, 1, u); sx = 1 - 0.1 * sm(0.7, 1, u)
        } else if (ty === 'q') { // a flurry: hits from three sides in quick afterimages, then the finisher on the square
          const strikes = [-1, 1, 0.4].map((a) => T.clone().addScaledVector(dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), a * 0.9), -0.95)), ks = [far, ...strikes, T], ts = [0, 0.14, 0.4, 0.64, 0.88]
          let i = 0; while (i < 3 && u > ts[i + 1]) i++
          pos.lerpVectors(ks[i], ks[i + 1], sm(ts[i], ts[i] + 0.1, u) * (i === 0 ? 1 : 1) + (i > 0 ? 0 : 0)); if (i > 0) pos.copy(ks[i]).lerp(ks[i + 1], sm(ts[i + 1] - 0.1, ts[i + 1], u))
          th = 0.3 * Math.sin(u * 40) - 0.3 * sm(0.8, 1, u); tr = u > 0.1 ? 1 : 0
        } else if (ty === 'k') { // slow, long wind-up, one heavy blow
          pos.lerpVectors(far, T, Math.pow(u, 4)); th = 0.5 * (1 - sm(0, 0.75, u)) - 0.6 * sm(0.85, 1, u); sy = 1 + 0.2 * sm(0.85, 1, u); sx = 1 - 0.08 * sm(0.85, 1, u)
        } else { pos.lerpVectors(far, T, Math.pow(u, 1.8)); th = 0.42 * (1 - sm(0, 0.3, u)) - 0.3 * u; tr = sm(0.5, 0.8, u) }
        if (this.variant === 1) { // the second attack of each piece: a different move, not the first one with another crack
          if (ty === 'n') { // runs in, turns its back on the victim, and kicks it with both hind legs
            const stop = T.clone().addScaledVector(dir, -1.5)
            pos.lerpVectors(far, stop, sm(0, 0.45, u)); pos.lerp(T, sm(0.7, 1, u)); y = 0.45 * Math.sin(Math.PI * sm(0.4, 0.75, u)) + 0.35 * sm(0.7, 1, u) * (1 - sm(0.9, 1, u))
            spin = Math.PI * sm(0.4, 0.68, u); th = -0.9 * sm(0.68, 0.92, u); tr = sm(0.7, 0.9, u)
          } else if (ty === 'r') { // lies down and spins like a bar, sliding through the victim along the rank
            pos.lerpVectors(far, T, sm(0, 1, u)); y = 0.62; spin = 18 * u; lay = true; tr = 1; this.rookF = 0
          } else if (ty === 'b') { pos.lerpVectors(far, T, sm(0.2, 1, u)); y = 1.3 * Math.sin(Math.PI * sm(0.2, 1, u)); spin = 12.57 * sm(0.3, 0.9, u); th = 0; tr = sm(0.3, 0.7, u); this.rookF = 0 } // a leaping spin
          else if (ty === 'p') { // a flurry of quick jabs, then the last one lands
            const jab = u < 0.78 ? Math.abs(Math.sin(u * 22)) : 0
            pos.lerpVectors(far, T, 0.5 * sm(0, 0.78, u) + 0.28 * jab + 0.5 * sm(0.8, 1, u) * (1 - 0.5 * sm(0, 0.78, u)))
            y = 0.18 * jab; th = -0.45 * jab - 0.5 * sm(0.85, 1, u); tr = u > 0.1 ? 1 : 0
          } else if (ty === 'q') { // she rises over the victim, hangs, and drops straight down
            pos.lerpVectors(far, T, sm(0, 0.4, u)); const d = sm(0.6, 0.97, u); y = 3.8 * sm(0, 0.4, u) * (1 - d * d); th = 0.12 * (1 - sm(0.4, 0.6, u)); tr = sm(0.62, 0.9, u)
          } else if (ty === 'k') { // walks straight into the victim at an even pace, not slowing
            pos.lerpVectors(far, T, u); th = 0.07 * Math.sin(u * 26) - 0.08; y = 0.05 * Math.abs(Math.sin(u * 13))
          }
        }
      } else {
        pos.copy(T); this.rookF = 1
        const u = ease(post / 240)
        if (ty === 'n' && this.variant !== 1) { sx = 1.14 - 0.14 * u; sy = 0.78 + 0.22 * u; th = -0.2 * (1 - u) } // lands squashed on the victim's square
        else if (ty === 'r' && this.variant === 1) { pos.addScaledVector(dir, 2.2 * ease(post / 700)); y = 0.62; spin = 18 + 5 * ease(post / 700); lay = true; sx = 1 }
        else if (ty === 'k' && this.variant === 1) { pos.addScaledVector(dir, 3 * ease(post / 1500)); th = 0.07 * Math.sin(post / 40) - 0.08; sx = sy = 1 }
        else if (ty === 'n' && this.variant === 1) { spin = Math.PI; sx = 1.1 - 0.1 * u; sy = 0.85 + 0.15 * u; th = -0.9 * (1 - u * 0.6) }
        else if (ty === 'q' && this.variant === 1) { sx = 1.1 - 0.1 * u; sy = 0.8 + 0.2 * u }
        else if (ty === 'r') { pos.addScaledVector(dir, 0.5 * ease(post / 500)); sx = 1.06 - 0.06 * u; sy = 0.94 + 0.06 * u; th = -0.12 * (1 - u) }
        else if (ty === 'b') { pos.addScaledVector(dir, 0.9 * ease(post / 260)); sy = 1.2 - 0.2 * u }
        else { sx = 1.06 - 0.06 * u; sy = 0.94 + 0.06 * u }
      }
      if (this.spec?.kind === 'check' && this.hit) pos.copy(T).addScaledVector(dir, -1.15 * ease(post / 350))
      if (this.spec?.kind === 'mate' && this.hit) pos.copy(T).addScaledVector(dir, -1.15 * ease(post / 350)) // the winner stands over the fallen king, not on him
      atk.mesh.position.set(pos.x, y, pos.z)
      atk.mesh.quaternion.setFromAxisAngle(ax, th); if (ty === 'n') atk.mesh.quaternion.multiply(this.facing())
      if (lay) atk.mesh.quaternion.setFromAxisAngle(this.dir, 1.5708) // on its side
      if (spin) atk.mesh.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), spin))
      atk.mesh.scale.set(sx, sy, sx)
      for (let i = 0; i < 2; i++) { // afterimages: the same piece left behind along the line of the run
        let g = this.ghosts[i]
        if (tr > 0.01 && !g) { g = atk.mesh.clone(true); this.sc.root.add(g); this.ghosts[i] = g }
        if (g) { g.visible = tr > 0.01; if (g.visible) { g.position.set(pos.x - dir.x * 0.55 * (i + 1) * tr, y, pos.z - dir.z * 0.55 * (i + 1) * tr); g.quaternion.copy(atk.mesh.quaternion); g.scale.copy(atk.mesh.scale) } }
      }
    }
    if (vic && this.broke && this.spec?.kind === 'mate') { // the king does not burst: he is knocked flat and lies there with his cross
      const f = Math.min(1, post / 520), th = 1.5 * ease(f) + (f >= 1 ? 0.07 * Math.exp(-(post - 520) / 160) * Math.sin((post - 520) / 50) : 0)
      const fall = new THREE.Vector3(0, 1, 0).cross(dir).normalize()
      vic.mesh.quaternion.setFromAxisAngle(fall, th); vic.mesh.scale.set(1, 1, 1)
      vic.mesh.position.set(T.x + dir.x * 0.6 * ease(f), 0.36 * Math.sin(th), T.z + dir.z * 0.6 * ease(f))
    }
    if (vic && this.broke && this.spec?.kind === 'check') { // the king reels back from the blow and rights himself: check, not mate
      const th = 0.45 * Math.sin(Math.min(1, post / 700) * Math.PI) * Math.exp(-post / 900)
      vic.mesh.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0).cross(dir).normalize(), th); vic.mesh.scale.set(1, 1, 1)
      vic.mesh.position.set(T.x + dir.x * 0.3 * th, 0, T.z + dir.z * 0.3 * th)
    }
    if (vic && vic.mesh.parent && !this.broke) {
      let amp = 0, th = 0, sx = 1, sy = 1
      if (this.hit) { amp = 0.014; th = 0.26; sx = 1.08; sy = 0.9 }
      else if (t > 250) { amp = 0.016 * ease((t - 250) / 900); th = t > tl.tF ? 0.1 * ease((t - tl.tF) / 300) : 0 }
      vic.mesh.position.set(T.x + (Math.random() - 0.5) * amp * 2, 0, T.z + (Math.random() - 0.5) * amp * 2)
      vic.mesh.quaternion.setFromAxisAngle(ax, th)
      vic.mesh.scale.set(sx, sy, sx)
    }
  }

  /** cameras of the opening panels, one set per attacker */
  private bigShot(i: number, lt: number, aspect: number): { ink: boolean; cen: [number, number]; solo: boolean } {
    const { dir, perp, atk, vic, T } = this
    const ap = atk ? atk.mesh.position : this.A, vp = vic ? vic.mesh.position : T, ty = atk?.type
    const crown = () => { // the victim's crown, filling the frame
      const pos = vp.clone().addScaledVector(dir, -1.5).addScaledVector(perp, 1.3); pos.y = 0.8
      this.focus(pos, vp.clone().setY(0.95), 42, aspect, 0.012); this.roll = 0.13
      return { ink: vic?.color === 'w', cen: [0.5, 0.45] as [number, number], solo: false }
    }
    if (ty === 'p') { // a tiny pawn seen from behind, low, facing the towering victim
      const pos = ap.clone().addScaledVector(dir, -1.9).addScaledVector(perp, 1.4); pos.y = 0.04 // small at the bottom, the victim towering to the top edge
      this.focus(pos, vp.clone().addScaledVector(dir, -0.6).setY(1.5), 72, aspect); this.roll = 0.08
      return { ink: atk?.color === 'w', cen: [0.5, 0.35], solo: false }
    }
    if (ty === 'k') { // one slow low angle: the king's shadow falls over the victim
      const pos = ap.clone().addScaledVector(dir, -2.6).addScaledVector(perp, 0.9); pos.y = 0.15 // the king's back huge in the foreground, the victim ahead of him
      this.focus(pos, vp.clone().setY(0.9), 64, aspect); this.roll = -0.06
      return { ink: atk?.color === 'w', cen: [0.5, 0.3], solo: false }
    }
    if (ty === 'q') { // three bands: the whole white queen dashes left to right, right to left, then at the viewer
      const cam = T.clone().addScaledVector(perp, 3.1), R = new THREE.Vector3(perp.z, 0, -perp.x), e = ease(lt / 0.32)
      const from = i === 0 ? T.clone().addScaledVector(R, -1.4) : i === 1 ? T.clone().addScaledVector(R, 1.4) : T.clone().addScaledVector(perp, -0.8)
      const to = i === 0 ? T.clone().addScaledVector(R, 1.4) : i === 1 ? T.clone().addScaledVector(R, -1.4) : T.clone().addScaledVector(perp, 1.2)
      const q = from.lerp(to, e)
      if (atk) { atk.mesh.position.set(q.x, 0, q.z); atk.mesh.quaternion.setFromAxisAngle(this.bigAxis(), i === 0 ? 0.45 : i === 1 ? -0.45 : 0.1); atk.mesh.scale.set(1, 1, 1) }
      const pos = cam.clone(); pos.y = 0.8
      this.focus(pos, T.clone().setY(0.75), 46, aspect); this.roll = (i - 1) * 0.08
      return { ink: true, cen: [0.5, 0.5], solo: true }
    }
    if (ty === 'n') {
      if (i === 1) return crown()
      const pos = ap.clone().addScaledVector(perp, 2.7); pos.y = 0.1 // from the floor, looking up at it in the air
      this.focus(pos, ap.clone().setY(0.95 + 0.2 * Math.min(1, lt)), 62, aspect); this.roll = -0.12
      return { ink: atk?.color === 'w', cen: [0.5, 0.35], solo: true }
    }
    if (ty === 'r') {
      if (i === 0) return crown()
      const pos = ap.clone().addScaledVector(dir, -1.3).addScaledVector(perp, 0.35); pos.y = 0.4 // low on the file, behind the rook
      this.focus(pos, ap.clone().addScaledVector(dir, 1.8).setY(0.55), 62, aspect); this.roll = -0.1
      return { ink: atk?.color === 'w', cen: [0.5, 0.5], solo: false }
    }
    if (ty === 'b') {
      if (i === 1) return crown()
      if (i === 0) { const pos = ap.clone().addScaledVector(perp, 1.2); pos.y = 1.05; this.focus(pos, ap.clone().setY(1.15), 30, aspect); this.roll = -0.3; return { ink: atk?.color === 'w', cen: [0.5, 0.5], solo: true } }
      const pos = ap.clone().addScaledVector(perp, 1.8); pos.y = 0.25; this.focus(pos, ap.clone().addScaledVector(dir, 0.5).setY(0.4), 50, aspect); this.roll = -0.25
      return { ink: atk?.color === 'w', cen: [0.7, 0.5], solo: true }
    }
    if (i === 0) {
      const d = 1.9 - 0.35 * Math.min(1, lt / 0.45)
      const pos = ap.clone().addScaledVector(perp, d); pos.y = 0.3
      this.focus(pos, ap.clone().setY(0.82), 50, aspect); this.roll = -0.1
      return { ink: atk?.color === 'w', cen: [0.5, 0.45], solo: true }
    }
    if (i === 1) return crown()
    const mid = ap.clone().addScaledVector(dir, 0.25)
    const pos = mid.clone().addScaledVector(perp, 1.75); pos.y = 0.35
    this.focus(pos, mid.clone().setY(0.55), 52, aspect); this.roll = -0.07
    return { ink: true, cen: [0.72, 0.5], solo: true }
  }

  /** the page before the burst: the camera rides with the attacker, then the blow fills the frame */
  private chaseCam(t: number, now: number, aspect: number) {
    const { T, dir, perp, atk, tl } = this
    const ap = atk ? atk.mesh.position : this.A, ty = atk?.type
    const u = Math.min(1, Math.max(0, (t - tl.tF) / (tl.hit - tl.tF)))
    let pos: THREE.Vector3, look: THREE.Vector3, fov = 48, roll = 0, shake = 0
    if (this.hit) { // contact: both pieces fill the frame, a tiny tremble during the hold
      const C = T.clone().addScaledVector(dir, -0.3)
      pos = C.clone().addScaledVector(perp, 3.5).addScaledVector(dir, -0.6); pos.y = ty === 'n' ? 1.6 : 1.1
      look = C.clone().setY(0.8); fov = 44; roll = 0.12 + (Math.random() - 0.5) * 0.02; shake = 0.012
    } else if (ty === 'q' && this.variant === 1) { // she drops from above: the camera stays low and looks up at her
      pos = this.T.clone().addScaledVector(perp, 3.6); pos.y = 0.9
      look = this.T.clone().setY(0.4 + ap.y * 0.45); fov = 56; roll = 0.1
    } else if (ty === 'n') {
      pos = ap.clone().addScaledVector(perp, 3.0).addScaledVector(dir, -0.3); pos.y = 1.0 + ap.y * 0.7
      look = ap.clone().addScaledVector(dir, 0.6).setY(0.75 + ap.y * 0.5); fov = 46 - 6 * u; roll = 0.1
    } else if (ty === 'r') {
      pos = ap.clone().addScaledVector(perp, 2.0).addScaledVector(dir, -2.2); pos.y = 0.55
      look = ap.clone().addScaledVector(dir, 1.5).setY(0.5); fov = 54 + 12 * u; roll = -0.08
    } else {
      pos = ap.clone().addScaledVector(perp, 3.2).addScaledVector(dir, -1.2); pos.y = 1.0
      look = ap.clone().addScaledVector(dir, 0.3).setY(0.7); fov = 48; roll = -0.3
    }
    this.focus(pos, look, fov, aspect, shake)
    this.roll = roll
  }

  private bigFinCam(t: number, now: number, aspect: number) {
    const { T, dir, perp, tl } = this
    const lt = t - tl.tF, since = this.hit ? now - this.impactAt : 0, post = Math.max(0, since - HOLD)
    const push = this.hit ? 1 : Math.max(0, lt / (tl.hit - tl.tF)), out = this.spec?.kind === 'mate' ? 0 : ease((post - 150) / 300)
    // the page looks down at the board from a three-quarter height; it creeps in on the blow, shakes on the break, then backs off
    const M = T.clone().addScaledVector(dir, -0.5).lerp(this.atk ? this.atk.mesh.position : T, out) // the pair, then the winner alone dead centre
    if (this.spec?.kind === 'mate') M.copy(T).addScaledVector(dir, 0.1) // the king ends lying beyond the square: keep him and the winner both in frame
    const k = 1.42 - 0.08 * push - 0.4 * out + (this.spec?.kind === 'mate' ? 0.3 : 0)
    const pos = M.clone().addScaledVector(perp, 4.0 * k).addScaledVector(dir, -1.9 * k); pos.y = 3.2 * k
    const shake = this.hit && post < 700 ? this.sc.shake * 0.3 : 0
    if ((this.atk?.type === 'r' || this.atk?.type === 'b') && this.spec?.kind !== 'mate') { // looking along the path: the whole torn path, the rook whole at its end
      const L = this.pathLen(), pr = T.clone().addScaledVector(dir, -L * 0.85 - 1.3).addScaledVector(perp, 0.9); pr.y = 2.1 + 0.3 * L
      if (this.hit) pr.addScaledVector(dir, 0.5 * Math.exp(-post / 160))
      this.focus(pr, T.clone().addScaledVector(dir, -L * 0.3 + 0.3 * out * L * 0.3).setY(0.2), 50, aspect, shake)
      this.roll = 0.1 * (1 - out)
      return
    }
    if (this.hit) pos.addScaledVector(dir, 0.9 * Math.exp(-post / 160)) // the camera is knocked the way the blow went
    this.focus(pos, M.clone().setY(0.6 - 0.45 * out), 46, aspect, shake)
    this.roll = 0.2 * (1 - 0.7 * out) + (this.hit && post < 500 ? (Math.random() - 0.5) * this.sc.shake * 0.05 : 0)
  }

  private renderBig(now: number, w: number, h: number) {
    const sc = this.sc, r = sc.renderer, tl = this.tl
    const dt = this.lastNow ? Math.min(0.05, (now - this.lastNow) / 1000) : 0
    this.lastNow = now
    sc.cutLines(0.45)
    let t = now - this.t0
    if (!this.hit && t >= tl.hit) { this.hit = true; this.impactAt = now; this.holdEnd = now + HOLD; this.t0 += HOLD }
    const held = this.hit && now < this.holdEnd
    if (held) t = tl.hit
    else if (this.hit) t = now - this.t0
    if (this.hit && !this.broke) { this.broke = true; if (this.spec?.kind !== 'mate' && this.spec?.kind !== 'check') this.breakVictim(); if (this.spec?.kind !== 'check') { this.spawnFlat(true); if (this.crackAt < 0) this.spawnCracks(now) }; // a check breaks nothing: no debris, no cracks
    this.ringAt = now } // contact: the page inverts and the queen cracks in cyan, hanging in the air
    const pHold = now - this.impactAt, white = held && pHold >= 100 && pHold < 117, wantInv = held && !white // impact frames alternate: inverted, white, inverted
    if (wantInv !== this.inv) { this.inv = wantInv; invertInk(wantInv) }
    if (this.hit && !held && !this.burst) { this.burst = true; sc.shake = this.spec?.kind === 'check' ? 1.4 : this.atk?.type === 'k' ? 5 : 3.2; if (this.spec?.kind !== 'check') { this.dropFlat(); this.spawnFlat() }; this.ringAt = now } // hard cut to the burst
    this.chunkInk.set(wantInv ? '#2be8e0' : '#111111'); this.chunkLine.set(wantInv ? '#000000' : '#111111'); this.chunkPaper.set('#ffffff'); this.chunkCrown.set(wantInv ? '#ffffff' : '#ea4f86')
    if (!this.hit && this.crackAt < 0 && this.spec?.kind !== 'check' && this.variant === 0 && (this.atk?.type === 'r' || this.atk?.type === 'b') && t >= tl.tF) this.spawnCracks(now)
    this.poseBig(t, now)
    if (this.hit && !held && this.atk && now - this.impactAt - HOLD > 250) this.clearAround(this.atk.mesh.position, now - this.impactAt - HOLD)
    this.stepChunks(held ? dt * 0.5 : dt); this.stepFlat(held ? dt * 0.5 : dt)
    r.setRenderTarget(null); r.setScissorTest(false); r.setViewport(0, 0, w, h)
    r.setClearColor(PAPER, 1); r.clear()
    if (white) { sc.shake *= 0.9; return }
    if (t < tl.tF) {
      sc.cutPage(true)
      this.compScene.children.forEach((c) => { c.visible = false })
      r.render(this.backScene, this.ortho)
      this.panels.forEach((p, i) => {
        const at = tl.at[i] ?? 0
        if (t < at) return
        const [bx, by, bx2, by2] = p.bbox, bw = bx2 - bx, bh = by2 - by
        const shot = this.bigShot(i, (t - at) / 1000, bw / bh)
        this.cam.fov *= 1 - 0.14 * Math.min(1, (t - at) / 450); this.cam.updateProjectionMatrix() // the panel keeps creeping in
        this.cam.rotateZ(this.roll)
        this.show(this.lookAt, 0.01); if (this.vic && !this.broke) this.vic.mesh.visible = !shot.solo
        const rw = Math.round(bw * sc.px), rh = Math.round(bh * sc.px)
        this.rt!.viewport.set(0, 0, rw, rh); this.rt!.scissor.set(0, 0, rw, rh); this.rt!.scissorTest = true // set before binding: three copies them when the target is bound
        r.setRenderTarget(this.rt)
        r.setClearColor(0x000000, 0); r.clear()
        r.render(sc.scene, this.cam)
        r.setRenderTarget(null); r.setViewport(0, 0, w, h)
        const side = i === 2 || (i === 1 && this.atk?.type === 'n') ? 1 : -1, start = i === 0 ? 0.4 : 1.08 // the first panel is already arriving when the cut begins
        const off = side * (1 - ease((t - at) / (i === 0 ? 90 : 120))) * w * start
        const u = p.mat.uniforms
        u.uBg.value.copy(shot.ink ? INK : PAPER); u.uLn.value.copy(shot.ink ? PAPER : INK)
        u.uCen.value.set(shot.cen[0] * bw, (1 - shot.cen[1]) * bh); u.uSeed.value = Math.floor(now / 70) % 97
        this.compScene.children.forEach((c) => { c.visible = c === p.border || c === p.face })
        p.border.position.x = off; p.face.position.x = off
        r.render(this.compScene, this.ortho)
        void by
      })
    } else { // the page: anticipation, the blow held, the break, then quiet
      if (!this.hit || held) this.chaseCam(t, now, w / h); else this.bigFinCam(t, now, w / h)
      this.cam.rotateZ(this.roll)
      const post = this.hit ? Math.max(0, now - this.impactAt - HOLD) : 0, a = ease((post - 700) / 800)
      if (!this.finMat) {
        this.finMat = new THREE.ShaderMaterial({ vertexShader: COMP_V, fragmentShader: FIN_F, depthTest: false, depthWrite: false, uniforms: { uBg: { value: new THREE.Color() }, uLn: { value: new THREE.Color() }, uCen: { value: new THREE.Vector2() }, uSize: { value: new THREE.Vector2(w, h) }, uSeed: { value: 0 }, uK: { value: 1 } } })
        const fm = new THREE.Mesh(this.backMesh!.geometry, this.finMat); fm.frustumCulled = false
        this.finScene.add(fm)
      }
      const fm = this.finScene.children[0] as THREE.Mesh
      fm.scale.set(w, h, 1); fm.position.set(w / 2, h / 2, 0)
      const C = this.T.clone().addScaledVector(this.dir, -0.37).setY(0.7).project(this.cam)
      const u = this.finMat.uniforms
      u.uSize.value.set(w, h); u.uCen.value.set((C.x * 0.5 + 0.5) * w, (C.y * 0.5 + 0.5) * h)
      u.uBg.value.copy(this.inv ? INK : PAPER); u.uLn.value.copy(this.inv ? PAPER : INK); u.uK.value = 0.9
      u.uSeed.value = this.hit && post < 500 ? Math.floor(now / 45) % 97 : 3
      void a
      r.render(this.finScene, this.ortho); r.clearDepth()
      this.show(this.F, 0); if (this.vic && !this.broke) this.vic.mesh.visible = true
      this.stepCracks(now)
      r.render(sc.scene, this.cam)
      this.tickRing(now)
      this.drawWord(now, w / h)
      if (((this.hit && post < 400) || (!this.hit && t > tl.tF + (tl.hit - tl.tF) * 0.5)) && !this.inv) { // speed lines thrown into the lower corners on the burst
        if (!this.ovlMat) {
          this.ovlMat = new THREE.ShaderMaterial({ vertexShader: COMP_V, fragmentShader: OVL_F, depthTest: false, depthWrite: false, uniforms: { uLn: { value: INK }, uCen: { value: new THREE.Vector2() }, uSize: { value: new THREE.Vector2(w, h) }, uSeed: { value: 0 } } })
          const om = new THREE.Mesh(this.backMesh!.geometry, this.ovlMat); om.frustumCulled = false; this.ovlScene.add(om)
        }
        const om = this.ovlScene.children[0] as THREE.Mesh; om.scale.set(w, h, 1); om.position.set(w / 2, h / 2, 0)
        this.ovlMat.uniforms.uSize.value.set(w, h); this.ovlMat.uniforms.uCen.value.copy(u.uCen.value); this.ovlMat.uniforms.uSeed.value = Math.floor(now / 55) % 97
        r.clearDepth(); r.render(this.ovlScene, this.ortho)
      }
    }
    sc.shake *= 0.9
  }

  /** the word is part of the blow: a jagged burst in the scene that pops out of the contact point */
  private drawWord(now: number, aspect: number) {
    const sc = this.sc, spec = this.spec!, word = (spec.word ?? '').normalize('NFC').toUpperCase()
    if (!this.hit || !word) { if (this.wordSpr) this.wordSpr.visible = false; return }
    const art = wordArt(word, WORD_STYLE[this.atk?.type ?? ''])
    if (!this.wordSpr) {
      this.wordSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: art.tex, transparent: true, depthTest: false, depthWrite: false }))
      this.wordSpr.renderOrder = 50
    }
    const mat = this.wordSpr.material as THREE.SpriteMaterial
    if (mat.map !== art.tex) { mat.map = art.tex; mat.needsUpdate = true }
    if (!this.wordSpr.parent) sc.scene.add(this.wordSpr)
    const mate = spec.kind === 'mate' || spec.kind === 'promo' // these words are the biggest thing on the page and stay up
    const wt = this.atk?.type, P = mate ? { tx: 0, ty: spec.kind === 'promo' ? 0.78 : 0.52, rot: -0.1, sc: spec.kind === 'promo' ? 0.9 : 1.05, delay: 0 } : wt === 'r' || wt === 'k' ? { tx: 0, ty: 0.55, rot: -0.09, sc: 0.85, delay: 0 } : wt === 'b' || wt === 'q' ? { tx: -0.05, ty: 0.6, rot: -0.25, sc: wt === 'q' ? 0.55 : 0.8, delay: wt === 'q' ? 0 : 260 } : { tx: 0, ty: 0.25, rot: 0.13, sc: 0.9, delay: 0 }
    const age = now - this.impactAt - HOLD - P.delay // the word is stamped on the burst frame, the bishop's a silent beat later
    if (age < 0) { this.wordSpr.visible = false; return }
    const pop = age < 100 ? 1.12 - 0.12 * ease(age / 100) : mate ? 1 : 1 - 0.28 * ease((age - 130) / 300)
    const fade = mate ? 1 : 1 - ease((age - 380) / 200) // a mate's word stays up to the last frame
    const cam = this.cam
    const dist = cam.position.distanceTo(this.T), visH = 2 * dist * Math.tan((cam.fov * Math.PI) / 360), visW = visH * aspect
    const W = P.sc * visW * pop * (0.9 + 0.1 * fade), Hh = W * 0.5
    // the box the marks really fill, after the sprite is scaled and turned: its half size and where its centre sits from the sprite's centre, in frame units (-1..1)
    const [bx0, bx1, by0, by1] = art.box, cr = Math.cos(P.rot), sr = Math.sin(P.rot)
    const hw = ((bx1 - bx0) / 2) * W, hh = ((by1 - by0) / 2) * Hh, cx = ((bx0 + bx1) / 2) * W, cy = ((by0 + by1) / 2) * Hh
    const halfW = (Math.abs(cr) * hw + Math.abs(sr) * hh) / (visW / 2) + 0.02, halfN = (Math.abs(sr) * hw + Math.abs(cr) * hh) / (visH / 2) + 0.02
    const offX = (cx * cr - cy * sr) / (visW / 2), offY = (cx * sr + cy * cr) / (visH / 2)
    const hp = (this.atk ? this.atk.mesh.position : this.T).clone().setY(((this.atk && HEIGHT[this.atk.type]) || 1.2) * 1.08).project(cam)
    const above = hp.y + 0.1 + halfN
    let bx = P.tx, by = above // where the middle of the box goes
    if (mate) { bx = P.tx; by = P.ty } else if (above > 1 - halfN) { // no room over the winner: beside it
      bx = hp.x > 0 ? hp.x - halfW - 0.15 : hp.x + halfW + 0.15; by = hp.y
    }
    bx = Math.max(-1 + halfW, Math.min(1 - halfW, bx)); by = Math.max(-1 + halfN, Math.min(1 - halfN, by))
    this.wordBox = [bx - halfW, bx + halfW, by - halfN, by + halfN]
    const tx = bx - offX, ty = by - offY
    const camRight = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), camUp = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1), fwd = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 2).negate()
    const spr = this.wordSpr
    spr.position.copy(cam.position).addScaledVector(fwd, dist).addScaledVector(camRight, tx * visW * 0.5).addScaledVector(camUp, ty * visH * 0.5)
    spr.scale.set(W, Hh, 1)
    mat.opacity = Math.max(0, fade); mat.rotation = P.rot
    spr.visible = fade > 0.01
    if (spr.visible) { // the layout test reads where the marks really land: the corners of the painted box, through the real camera
      spr.updateMatrixWorld(); let x0 = 9, x1 = -9, y0 = 9, y1 = -9
      for (const [u, v] of [[bx0, by0], [bx1, by0], [bx1, by1], [bx0, by1]]) {
        const lx = u * W, ly = v * Hh, q = spr.position.clone().addScaledVector(camRight, lx * cr - ly * sr).addScaledVector(camUp, lx * sr + ly * cr).project(cam)
        x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y)
      }
      ;(globalThis as { __cutWordBox?: number[] }).__cutWordBox = [x0, x1, y0, y1]
    }
  }

  /** the queen cracks along her own shape: the body is cut into slabs by slightly tilted planes, each slab is a clone of the piece clipped in its own space */
  private breakVictim() {
    const sc = this.sc, vic = this.vic
    if (!vic) return
    let body: THREE.Mesh | null = null
    vic.mesh.traverse((o) => { if (!body && (o as THREE.Mesh).isMesh && o.userData.pick) body = o as THREE.Mesh })
    const bm = body as THREE.Mesh | null
    if (!bm) { sc.root.remove(vic.mesh); return }
    const geo = bm.geometry; if (!geo.boundingBox) geo.computeBoundingBox()
    const y0 = geo.boundingBox!.min.y, H = geo.boundingBox!.max.y - y0
    const grp = vic.mesh.children[0], s = grp.scale.x
    const q = vic.mesh.quaternion.clone(), vp = vic.mesh.position.clone()
    // the queen's own mesh, cut into irregular chunks: random seed points, each chunk keeps what is nearest to its seed (bisector planes to its three nearest neighbours)
    const bb = geo.boundingBox!, rad = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) * 0.36
    const mode = this.atk?.type === 'b' ? 'slice' : this.atk?.type === 'r' ? 'plough' : 'crush'
    const N = mode === 'slice' ? 2 : 16, seeds: THREE.Vector3[] = []
    const side = this.perp.clone().applyQuaternion(vic.mesh.quaternion.clone().invert()).setY(0).normalize().multiplyScalar(0.25 * rad / 0.36)
    if (mode === 'slice') { seeds.push(side.clone().setY(y0 + H * 0.4), side.clone().negate().setY(y0 + H * 0.6)) } // two halves, cut along the line of the dash
    else for (let k = 0; k < N; k++) { const f = (k + 0.5) / N, a = Math.random() * 6.283, r = rad * Math.sqrt(Math.random()) * (1 - 0.4 * f); seeds.push(new THREE.Vector3(Math.cos(a) * r, y0 + H * (0.04 + 0.94 * f * (0.8 + 0.2 * Math.random())), Math.sin(a) * r)) }
    const ax = this.bigAxis()
    for (let k = 0; k < N; k++) {
      const si = seeds[k]
      const near = seeds.map((sj, j) => ({ j, d: sj.distanceToSquared(si) })).filter((o) => o.j !== k).sort((a, b) => a.d - b.d).slice(0, 3)
      const pl = near.map((o) => { const sj = seeds[o.j], n = sj.clone().sub(si); return new THREE.Vector4(n.x, n.y, n.z, -(sj.lengthSq() - si.lengthSq()) / 2) })
      while (pl.length < 3) pl.push(new THREE.Vector4(0, 0, 0, -1e3))
      const off = si.clone().multiplyScalar(s).applyQuaternion(q)
      const c = vic.mesh.clone(true)
      const mats: THREE.ShaderMaterial[] = []
      c.traverse((o) => {
        const m = o as THREE.Mesh
        if (!m.isMesh) return
        const mt = m.material as THREE.Material
        if ((mt as THREE.ShaderMaterial).uniforms?.uCl) {
          const cm = (mt as THREE.ShaderMaterial).clone()
          cm.uniforms.uCl = { value: pl.map((v) => v.clone()) }
          cm.uniforms.uInk = { value: cm.uniforms.uBlack ? this.chunkInk : this.chunkLine }; cm.uniforms.uPaper = { value: this.chunkPaper }; cm.uniforms.uCr = { value: this.chunkCrown }
          if (cm.uniforms.uBlack) cm.side = THREE.DoubleSide
          mats.push(cm); m.material = cm
        } else m.visible = false // detail lines and the shadow stay with the board
      })
      c.position.copy(off).negate(); c.quaternion.copy(q); c.scale.set(1, 1, 1)
      const pivot = new THREE.Group(); pivot.position.copy(vp).add(off); pivot.add(c)
      sc.root.add(pivot)
      const f = (si.y - y0) / H, out = new THREE.Vector3(si.x, 0, si.z).applyQuaternion(q).normalize()
      if (out.lengthSq() < 0.5) out.set(Math.random() - 0.5, 0, Math.random() - 0.5).normalize()
      const fore = k % 5 === 0 // a few come toward the camera and stay in the foreground
      let v = out.multiplyScalar(2.6 + 2.2 * Math.random()).addScaledVector(this.dir, 0.4 + 2.2 * f * Math.random()).addScaledVector(this.perp, fore ? 3.5 + Math.random() * 2 : (Math.random() - 0.3) * 2)
      v.y = 1.6 + 1.8 * f + Math.random() * 1.4
      if (mode === 'plough') { v = v.multiplyScalar(0.4).addScaledVector(this.dir, 3 + 1.5 * Math.random()); v.y *= 0.6 } // shoved down the file in front of the rook
      if (mode === 'slice') { v = this.perp.clone().multiplyScalar(k === 0 ? -1.7 : 1.7); v.y = 0.4 } // the two halves slide apart along the cut
      const w = ax.clone().multiplyScalar(mode === 'slice' ? (k === 0 ? 0.5 : -0.5) : -(2 + 5 * Math.random())).add(new THREE.Vector3((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 6))
      pivot.position.addScaledVector(v, mode === 'slice' ? 0.07 : 0.11)
      this.chunks.push({ p: pivot, v, w, mats })
    }
    sc.root.remove(vic.mesh)
  }

  /** the burst: dozens of flat red and black shards of every size, ink dots and motion slashes, thrown from the contact point, bouncing and settling on the board */
  private spawnFlat(cyan = false) {
    const sc = this.sc, F = this.T.clone().setY(0.85)
    const geos = this.flatGeo ??= (() => {
      const tri = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.3, 0, 0.55, 0, 0, -0.2, 0.45, 0], 3))
      const quad = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.2, 0, 0.5, -0.3, 0, 0.35, 0.4, 0, -0.5, -0.2, 0, 0.35, 0.4, 0, -0.35, 0.3, 0], 3))
      const hex = new THREE.CircleGeometry(0.5, 6), slash = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, -0.06, 0, 0.5, 0.06, 0, -0.5, 0, 0, 0.5, 0.06, 0, -0.5, 0.03, 0], 3))
      const ico = new THREE.IcosahedronGeometry(0.5, 0), blob = new THREE.CircleGeometry(0.5, 9).rotateX(-Math.PI / 2)
      return [tri, quad, hex, slash, ico, blob, new THREE.EdgesGeometry(ico)]
    })()
    const mats = this.flatMat ??= [new THREE.MeshBasicMaterial({ color: '#e11d2e', side: THREE.DoubleSide }), new THREE.MeshBasicMaterial({ color: '#111111', side: THREE.DoubleSide }), new THREE.MeshBasicMaterial({ color: '#2be8e0', side: THREE.DoubleSide })]
    const R = (a: number, b: number) => a + Math.random() * (b - a)
    const edgeMats = this.flatEdge ??= [new THREE.LineBasicMaterial({ color: '#111111' }), new THREE.LineBasicMaterial({ color: '#ffffff' })]
    const typ = this.atk?.type
    for (let i = 0; i < (cyan ? (typ === 'b' ? 220 : 55) : typ === 'b' ? 18 : 130); i++) {
      const kind = cyan ? (i % 3 === 0 ? 2 : i % 2) : i < 12 ? 3 : i < 44 ? 2 : i % 2, big = Math.random() < 0.16
      const fine = cyan ? 0.55 : 1 // the inverted frame is a cloud of small pieces
      const sz = fine * (kind === 3 ? R(0.3, 0.7) : kind === 2 ? (i % 9 === 0 ? R(0.35, 0.6) : R(0.05, 0.17)) : big ? R(0.3, 0.55) : R(0.08, 0.26))
      const m = new THREE.Mesh(geos[kind], cyan ? mats[2] : kind === 3 ? mats[0] : kind === 2 ? mats[1] : mats[Math.random() < 0.62 ? 0 : 1])
      m.scale.set(sz, kind === 3 ? 1 : sz, 1); m.renderOrder = 20
      const a = R(0, Math.PI * 2), sp = R(1.4, 6.2) * (big ? 0.7 : 1)
      const v = new THREE.Vector3(Math.cos(a) * sp, R(1.5, 6.5), Math.sin(a) * sp).addScaledVector(this.dir, R(-3.5, 2.5)).addScaledVector(this.perp, cyan ? 0 : R(-0.5, 2.5))
      m.position.copy(F).add(new THREE.Vector3(R(-0.2, 0.2), R(-0.3, 0.5), R(-0.2, 0.2)))
      if (kind === 3) { m.lookAt(m.position.clone().add(v)); m.rotateY(Math.PI / 2) }
      else m.rotation.set(R(0, 6), R(0, 6), R(0, 6))
      sc.scene.add(m)
      this.flat.push({ m, v, w: new THREE.Vector3(R(-14, 14), R(-14, 14), R(-14, 14)), rest: false })
    }
  }
  /** the floor breaks at the point of contact: jagged ink cracks thick at the centre, lifted slabs with a dark edge, jumping stones; it stays until the cut ends */
  private spawnCracks(now: number) {
    const sc = this.sc, ty = this.atk?.type ?? 'p', R = (a: number, b: number) => a + Math.random() * (b - a)
    const ink = new THREE.MeshBasicMaterial({ color: '#111111', side: THREE.DoubleSide }), paper = new THREE.MeshBasicMaterial({ color: '#ffffff' }), line = new THREE.LineBasicMaterial({ color: '#111111' })
    this.crackMats.push(ink, paper, line); this.crackAt = now
    const O = this.T.clone().setY(0.047), da = Math.atan2(this.dir.z, this.dir.x), V = (a: number) => new THREE.Vector3(Math.cos(a), 0, Math.sin(a))
    const add = (o: THREE.Object3D) => { sc.scene.add(o); this.cracks.push(o) }
    const hatch = (() => { // the squares' own diagonal hatching, for the walls of the cracks and the tops of the slabs
      const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!
      g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64); g.strokeStyle = '#111'; g.lineWidth = 3
      for (let k = -4; k <= 4; k++) { g.beginPath(); g.moveTo(k * 16, 64); g.lineTo(k * 16 + 64, 0); g.stroke() }
      const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); this.crackTex.push(t); return t
    })()
    const hatchMat = new THREE.MeshBasicMaterial({ map: hatch, side: THREE.DoubleSide }); this.crackMats.push(hatchMat)
    const camSide = this.perp
    const branch = (start: THREE.Vector3, ang: number, L: number, w0: number, jit: number, depth: number, flat: boolean | 'both' = false, ud: Record<string, unknown> = {}, over?: THREE.Vector3[]): THREE.Mesh => {
      const pts = over ?? [start.clone()]; let a = ang, sg = Math.random() < 0.5 ? -1 : 1
      if (!over) {
        if (jit >= 0.3) for (let d = 0; d < L;) { const st = R(0.28, 0.65); d += st; a += sg * R(0.15, 0.55) * (jit / 0.45); if (Math.random() < 0.7) sg = -sg; pts.push(pts[pts.length - 1].clone().addScaledVector(V(a), st)) } // hard, straight pieces with sharp kinks, like a brittle break
        else for (let d = 0.16; d < L; d += flat === true ? 0.27 : 0.16) { a += (Math.random() - 0.5) * jit; pts.push(pts[pts.length - 1].clone().addScaledVector(V(a), (flat === true ? 0.27 : 0.16) * R(0.8, 1.3))) }
      }
      const ws = pts.map((_, i) => flat === 'both' ? w0 * Math.pow(Math.sin((Math.PI * (i + 0.5)) / pts.length), 0.7) * R(0.9, 1.1) + 0.008 : flat ? w0 * R(0.55, 1.35) : w0 * Math.pow(1 - i / (pts.length - 1), 0.75) + 0.012)
      const nrm = pts.map((_, i) => { const tg = pts[Math.min(i + 1, pts.length - 1)].clone().sub(pts[Math.max(i - 1, 0)]); return new THREE.Vector3(-tg.z, 0, tg.x).normalize() })
      const strip = (o1: (w: number) => number, o2: (w: number) => number, mat: THREE.Material, order: number, uv = false) => {
        const pos: number[] = [], idx: number[] = [], uvs: number[] = []; let len = 0
        pts.forEach((p, i) => {
          const n = nrm[i], w = ws[i], a1 = o1(w), a2 = o2(w); if (i) len += p.distanceTo(pts[i - 1])
          const y = p.y + (order - 5) * 0.004 // layers sit a hair above each other so they never fight for the pixel
          pos.push(p.x + n.x * a1, y, p.z + n.z * a1, p.x + n.x * a2, y, p.z + n.z * a2); uvs.push(len, 0, len, 0.2)
          if (i < pts.length - 1) { const k = 2 * i; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2) }
        })
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.setDrawRange(0, 0)
        this.crackGeos.push(g)
        const m = new THREE.Mesh(g, mat); m.renderOrder = order; m.frustumCulled = false; m.userData = { ...ud, n: idx.length }; add(m); return m
      }
      let m: THREE.Mesh
      if (flat === 'both') m = strip((w) => -w, (w) => w, ink, 6) // a thin black slash, tapered at both ends
      else if (flat) { // a torn path: a jagged white lip, the black gap, and the near wall of the gap hatched
        const sg = nrm[Math.floor(nrm.length / 2)].dot(camSide) > 0 ? -1 : 1 // the wall that faces the camera is on the far side
        strip((w) => -w - 0.045, (w) => w + 0.045, paper, 5)
        m = strip((w) => -w, (w) => w, ink, 6)
        strip((w) => (sg < 0 ? -w : w - 0.2), (w) => (sg < 0 ? -w + 0.2 : w), hatchMat, 7, true)
      } else { strip((w) => -w - 0.035, (w) => w + 0.035, paper, 5); m = strip((w) => -w, (w) => w, ink, 6) } // a white chip along the edge, then the black split
      if (depth < 1 && pts.length > 4) for (const f of [0.3, 0.62]) { const k = Math.floor(pts.length * (f + R(-0.08, 0.08))); branch(pts[k], a + (Math.random() < 0.5 ? -1 : 1) * R(0.5, 1.0), L * 0.4, w0 * 0.55, jit, depth + 1) }
      return m
    }
    /** a thin broken slab: an irregular polygon with the square's hatching on its top and a dark jagged edge */
    const slab = (p: THREE.Vector3, size: number, o: { ax?: THREE.Vector3; tilt?: number; lift?: number; yaw?: number; plate?: boolean } = {}): THREE.Group => {
      const g = new THREE.Group(), n = 5, pts: THREE.Vector2[] = []
      for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + R(-0.3, 0.3), r = size * 0.5 * R(0.45, 1.25); pts.push(new THREE.Vector2(Math.cos(a) * r * 1.5, Math.sin(a) * r * 0.7)) }
      if (o.plate) { pts.length = 0; for (const [x, y] of [[-0.45, -0.3], [-0.4, 0.34], [0.12, 0.44], [0.52, 0.12], [0.36, -0.36]]) pts.push(new THREE.Vector2((x + R(-0.08, 0.08)) * size * 1.4, (y + R(-0.08, 0.08)) * size * 1.4)) } // a broken-off plate: five straight sides
      const geo = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: 0.07, bevelEnabled: false }); geo.rotateX(-Math.PI / 2)
      const ed = new THREE.EdgesGeometry(geo, 20); this.crackGeos.push(geo, ed)
      const dark = (Math.round(p.x + 3.5) + Math.round(3.5 - p.z)) % 2 === 0 // slabs from light squares stay plain white, like the board
      g.add(new THREE.Mesh(geo, [dark ? hatchMat : paper, ink]), new THREE.LineSegments(ed, line))
      const hole = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts.map((q) => q.clone().multiplyScalar(1.16)))).rotateX(-Math.PI / 2), ink); this.crackGeos.push(hole.geometry); hole.position.y = -0.02; g.add(hole) // the gap it leaves has its own shape
      g.position.set(p.x, 0.04, p.z); g.userData = { slab: true, yaw: o.yaw ?? R(0, 6.28), ax: o.ax ?? new THREE.Vector3(R(-1, 1), 0, R(-1, 1)).normalize(), tilt: o.tilt ?? R(0.15, 0.45), lift: o.lift ?? R(0.05, 0.12) }
      add(g); return g
    }
    const hole = (r: number) => { const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283, k = r * (i % 2 ? R(0.55, 0.8) : R(1, 1.45)); i ? sh.lineTo(Math.cos(a) * k, Math.sin(a) * k) : sh.moveTo(k, 0) } const m = new THREE.Mesh(new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2), ink); this.crackGeos.push(m.geometry); m.position.copy(O); m.position.y = 0.046; m.renderOrder = 6; add(m) }
    /** a ring crack: a short run of straight pieces round the point of impact, like the web on broken glass */
    const arcCrack = (c: THREE.Vector3, r: number, a0: number, span: number, w: number) => {
      const pts: THREE.Vector3[] = []; const n = Math.max(2, Math.round(span / 0.3))
      for (let i = 0; i <= n; i++) { const a = a0 + (span * i) / n, k = r * R(0.92, 1.08); pts.push(c.clone().addScaledVector(V(a), k)) }
      branch(pts[0], a0, 0, w, 0, 1, false, {}, pts)
    }
    /** plates broken up round a point: wide, straight-sided, tilted at different heights */
    const plates = (c: THREE.Vector3, n: number, r0: number, size: number) => {
      const a0 = R(0, 6.28)
      for (let i = 0; i < n; i++) {
        const th = a0 + (i / n) * 6.283 + R(-0.25, 0.25), pos = c.clone().addScaledVector(V(th), r0 * R(0.9, 1.3))
        slab(pos, size * R(0.85, 1.2), { plate: true, yaw: -th, ax: new THREE.Vector3(-Math.sin(th), 0, Math.cos(th)), tilt: (Math.random() < 0.5 ? -1 : 1) * R(0.12, 0.42), lift: R(0.04, 0.2) })
      }
    }
    const web = (c: THREE.Vector3, rs: number[]) => { for (const r of rs) for (let k = 0; k < 3; k++) arcCrack(c, r, R(0, 6.28), R(0.6, 1.3), 0.075) }
    if (this.variant === 1 && ty === 'n') { // two hoof prints and a fan of cracks thrown the way the kick went
      hole(0.32)
      for (let i = 0; i < 6; i++) branch(O, da + (i - 2.5) * 0.28 + R(-0.1, 0.1), R(2.2, 3.6), 0.13, 0.35, 0)
      for (let i = 0; i < 3; i++) slab(O.clone().addScaledVector(V(da + R(-0.7, 0.7)), R(1.2, 2.2)), R(0.5, 0.7), { lift: R(0.12, 0.22) })
    } else if (this.variant === 1 && ty === 'r') { // skid lines along the rank, through the victim's square and out the other side
      const L = this.pathLen(), s0 = O.clone().addScaledVector(this.dir, -L * 0.7)
      for (const o of [-0.22, 0.22]) branch(s0.clone().addScaledVector(this.perp, o), da, L * 0.7 + 3.4, 0.07, 0.02, 1, 'both')
      for (let i = 0; i < 4; i++) slab(O.clone().addScaledVector(this.dir, 0.8 + i * 0.7).addScaledVector(this.perp, (i % 2 ? 1 : -1) * R(0.5, 0.9)), R(0.4, 0.6), { lift: R(0.1, 0.2), yaw: -da + R(-0.5, 0.5) })
    } else if (this.variant === 1 && ty === 'p') { // a spray of little punch marks
      for (let i = 0; i < 7; i++) {
        const c = O.clone().addScaledVector(V(R(0, 6.28)), R(0.2, 1.1)), m = new THREE.Mesh(new THREE.CircleGeometry(R(0.08, 0.15), 8).rotateX(-Math.PI / 2), ink)
        this.crackGeos.push(m.geometry); m.position.copy(c); m.position.y = 0.046; m.renderOrder = 6; add(m)
        for (let j = 0; j < 3; j++) branch(c, R(0, 6.28), R(0.35, 0.8), 0.035, 0.5, 1)
      }
    } else if (this.variant === 1 && ty === 'q') { // one long straight cut where she dropped, and a small crater
      hole(0.3)
      branch(O.clone().addScaledVector(this.perp, -3.4), Math.atan2(this.perp.z, this.perp.x), 6.8, 0.15, 0.01, 1, 'both')
      for (let i = 0; i < 2; i++) slab(O.clone().addScaledVector(this.perp, (i ? 1 : -1) * R(0.7, 1.1)), R(0.45, 0.6), { lift: R(0.1, 0.2) })
    } else if (this.variant === 1 && ty === 'k') { // footprints: one small crater under each step, leading away
      for (let i = 0; i < 3; i++) {
        const c = O.clone().addScaledVector(this.dir, i * 1.15 - 0.2 + (i ? 0 : 0)), m = new THREE.Mesh(new THREE.CircleGeometry(0.34, 10).rotateX(-Math.PI / 2), ink)
        this.crackGeos.push(m.geometry); m.position.copy(c); m.position.y = 0.046; m.renderOrder = 6; add(m)
        for (let j = 0; j < 5; j++) branch(c, (j / 5) * 6.283 + R(-0.3, 0.3), R(0.7, 1.4), 0.09, 0.45, 1)
        slab(c.clone().addScaledVector(this.perp, (i % 2 ? 1 : -1) * 1.0), 0.5, { lift: R(0.1, 0.2) })
      }
    } else if (ty === 'n' || ty === 'k') { // a crater with radial cracks
      hole(0.5); web(O, [1.6, 2.4])
      for (let i = 0; i < 14; i++) branch(O, (i / 14) * 6.283 + R(-0.2, 0.2), R(1.8, 4.2), i % 5 === 0 ? 0.1 : 0.035, 0.45, 0) // a few wide gaps, the rest hairlines
      plates(O, 5, 1.0, 0.62); plates(O, 6, 1.9, 0.5)
    } else if (ty === 'b' && this.variant === 1) { // two crossing cuts
      for (const a of [-0.8, 0.8]) { const ang = da + a; branch(O.clone().addScaledVector(V(ang), -2.5), ang, 5, 0.1, 0.02, 1, 'both') }
    } else if (ty === 'r') { // the whole path of the charge tears open behind the rook, wide and black, slabs thrown up on both sides one after another
      const L = this.pathLen(), far = O.clone().addScaledVector(this.dir, -L), at = (m: THREE.Object3D, d: number) => { m.userData.at = d / L }
      branch(far, da, L + 0.5, 0.17, 0.06, 1, true, { at: 0, trench: true })
      for (let d = 0.5; d < L - 0.7; d += R(0.7, 1.0)) {
        const P = far.clone().addScaledVector(this.dir, d)
        for (const sd of [-1, 1]) { // a broken plate on each side of the trench, leaning in, and a hairline running off it
          at(slab(P.clone().addScaledVector(this.perp, sd * R(0.6, 0.85)), R(0.5, 0.75), { plate: true, yaw: -da, ax: this.dir.clone(), tilt: -sd * R(0.2, 0.5), lift: R(0.05, 0.18) }), d)
          if (Math.random() < 0.6) at(branch(P.clone().addScaledVector(this.perp, sd * 0.5), da + sd * R(1.1, 1.5), R(0.9, 1.8), 0.035, 0.5, 1), d)
        }
      }
    } else if (ty === 'b') { // one long clean diagonal slash along the dash, the two sides of the floor slightly offset
      const L = this.pathLen(), far = O.clone().addScaledVector(this.dir, -L), at = (m: THREE.Object3D, d: number) => { m.userData.at = d / L }
      branch(far, da, L + 1.2, 0.11, 0.02, 1, 'both', { at: 0, trench: true }) // one clean slash, tapered at both ends
      branch(far.clone().addScaledVector(this.perp, 0.17).addScaledVector(this.dir, 0.5), da, L * 0.8, 0.05, 0.02, 1, 'both', { at: 0, trench: true }) // the other half of the floor sits slightly off the line
    } else if (ty === 'q' && this.variant === 1) { // the circle she ran round the victim, with cracks off it
      const rg = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.34, 48).rotateX(-Math.PI / 2), ink); this.crackGeos.push(rg.geometry); rg.position.copy(O); rg.renderOrder = 6; add(rg)
      for (let i = 0; i < 6; i++) branch(O.clone().addScaledVector(V((i / 6) * 6.283), 1.2), (i / 6) * 6.283 + R(-0.3, 0.3), R(0.8, 1.6), 0.09, 0.4, 1)
    } else if (ty === 'q') { // three crossing cuts that meet at her square
      for (const a of [-0.9, 0.9, 0.4]) { const ang = da + a; branch(O.clone().addScaledVector(V(ang), -2.6), ang, 5.2, 0.1, 0.02, 1, 'both') }
    } else { // smaller damage
      for (let i = 0; i < 5; i++) branch(O, (i / 5) * 6.283 + R(-0.3, 0.3), R(0.4, 0.9), 0.05, 0.7, 1)
      for (let i = 0; i < 2; i++) slab(O.clone().addScaledVector(V(R(0, 6.28)), R(1.3, 1.7)), 0.45)
    }
    if (this.spec?.kind === 'mate') { hole(0.5); web(O, [1.6, 2.4]); plates(O, 5, 1.0, 0.62); plates(O, 6, 1.9, 0.5) } // the board breaks under the king
    const geos = this.flatGeo, fm = this.flatMat
    if (geos && fm) for (let i = 0; i < 12; i++) { // stones jump off the cracks
      const m = new THREE.Mesh(geos[2], fm[1]), z = R(0.05, 0.12); m.scale.set(z, z, 1); m.renderOrder = 20
      m.position.copy(O).addScaledVector(V(R(0, 6.28)), R(1.2, 2.2)).setY(0.1); sc.scene.add(m)
      this.flat.push({ m, v: new THREE.Vector3(R(-1.5, 1.5), R(2, 4.5), R(-1.5, 1.5)), w: new THREE.Vector3(R(-9, 9), R(-9, 9), R(-9, 9)), rest: false })
    }
  }
  private stepCracks(now: number) {
    if (this.crackAt < 0) return
    const k = ease((now - this.crackAt) / 130)
    for (const o of this.cracks) {
      if (o.userData.at !== undefined) { // the rook's path opens as it runs
        const kk = o.userData.trench ? this.rookF : ease((this.rookF - o.userData.at) / 0.12)
        if (o.userData.n) (o as THREE.Mesh).geometry.setDrawRange(0, Math.floor((o.userData.n * kk) / 3) * 3)
        else if (o.userData.slab) { o.position.y = 0.04 + o.userData.lift * kk; this.tiltSlab(o, kk) }
        continue
      }
      if (o.userData.n) (o as THREE.Mesh).geometry.setDrawRange(0, Math.floor((o.userData.n * k) / 3) * 3)
      else if (o.userData.slab) { o.position.y = 0.04 + o.userData.lift * k; this.tiltSlab(o, k) }
    }
  }
  private tiltSlab(o: THREE.Object3D, k: number) { o.quaternion.setFromAxisAngle(o.userData.ax, o.userData.tilt * k).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), o.userData.yaw)) }
  private dropCracks() {
    for (const o of this.cracks) this.sc.scene.remove(o)
    this.crackTex.forEach((t) => t.dispose()); this.crackTex = []
    this.cracks = []; this.crackGeos.forEach((g) => g.dispose()); this.crackGeos = []; this.crackMats.forEach((m) => m.dispose()); this.crackMats = []
  }
  private flatGeo: THREE.BufferGeometry[] | null = null
  private flatMat: THREE.MeshBasicMaterial[] | null = null
  private flatEdge: THREE.LineBasicMaterial[] | null = null
  private stepFlat(dt: number) {
    for (const f of this.flat) {
      if (f.rest) continue
      f.v.y -= 9 * dt
      f.m.position.addScaledVector(f.v, dt)
      f.m.rotation.x += f.w.x * dt; f.m.rotation.y += f.w.y * dt; f.m.rotation.z += f.w.z * dt
      const fy = f.solid ? 0.1 : 0.06
      if (f.m.position.y < fy) {
        f.m.position.y = fy; f.v.y *= -0.35; f.v.x *= 0.6; f.v.z *= 0.6; f.w.multiplyScalar(0.5)
        if (Math.abs(f.v.y) < 0.5) { f.rest = true; if (!f.solid && f.w.lengthSq() > 0) f.m.rotation.set(-Math.PI / 2, 0, f.m.rotation.z) } // flat shards lie down on the board
      }
    }
  }
  private dropFlat() { for (const f of this.flat) this.sc.scene.remove(f.m); this.flat = [] }

  private stepChunks(dt: number) {
    for (const c of this.chunks) {
      c.v.y -= 11 * dt
      c.p.position.addScaledVector(c.v, dt)
      const ang = c.w.length() * dt
      if (ang > 1e-5) c.p.rotateOnWorldAxis(c.w.clone().normalize(), ang)
      if (c.p.position.y < 0.24) { c.p.position.y = 0.24; c.v.y *= -0.28; c.v.x *= 0.62; c.v.z *= 0.62; c.w.multiplyScalar(0.55) }
    }
  }
  /** the winner is the last image: nothing lies within about a knight-width of it */
  private clearAround(c: THREE.Vector3, post: number) {
    const cp = this.cam.position
    for (const f of this.flat) if (!f.solid && (Math.hypot(f.m.position.x - c.x, f.m.position.z - c.z) < 1.15 || f.m.position.distanceTo(cp) < 3)) f.m.visible = false // and nothing flies at the lens
    for (const k of this.chunks) if (Math.hypot(k.p.position.x - c.x, k.p.position.z - c.z) < 1.6 || k.p.position.distanceTo(cp) < 3) k.p.visible = false
    const sh = 1 - ease((post - 450) / 250); for (const k of this.chunks) { k.p.scale.setScalar(Math.max(sh, 0.001)); if (sh <= 0) k.p.visible = false } // the pieces of the victim shrink away: only the winner is left
  }
  private dropChunks() {
    for (const c of this.chunks) { this.sc.root.remove(c.p); c.mats.forEach((m) => m.dispose()) }
    this.chunks = []
    this.dropFlat()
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
    this.build(this.pn())
    if (this.big) { this.renderBig(now, w, h); return }
    let t = now - this.t0
    this.place(t)
    if (!this.hit && t >= tl.hit) { // the strike lands: hit-stop, shake, the victim bursts
      this.hit = true; this.impactAt = now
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
    r.setClearColor(spec.kind === 'mate' && t >= tl.tF ? INK : spec.kind === 'promo' ? WHITE : PAPER, 1) // a promotion is the same ink on white page as the captures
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
        this.rt!.viewport.set(0, 0, rw, rh); this.rt!.scissor.set(0, 0, rw, rh); this.rt!.scissorTest = true // set before binding: three copies them when the target is bound
        r.setRenderTarget(this.rt)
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
      if (spec.kind === 'promo') this.promoPage(now, w, h)
      r.render(sc.scene, this.cam)
      this.tickRing(now)
      if (spec.kind === 'promo') this.promoOverlay(now, w, h)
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
      const ms0 = lt * 1000, now0 = performance.now()
      if (this.pawn && !this.hit) { // the pawn shakes and warps; cracks run over it with light coming through (or only the warp, for the comparison cut)
        const u = ease(ms0 / 760), warp = (globalThis as { __promoStyle?: string }).__promoStyle === 'warp', pm = this.pawn.mesh, wob = Math.sin(ms0 / 34) * u
        pm.position.set(F.x + (Math.random() - 0.5) * 0.04 * u, 0.1 * u, F.z + (Math.random() - 0.5) * 0.04 * u)
        pm.scale.set(1 + (warp ? 0.5 : 0.1) * wob + 0.06 * u, 1 + (warp ? 0.9 : 0.3) * u + 0.1 * Math.sin(ms0 / 47 + 1) * u, 1 - (warp ? 0.4 : 0.1) * wob + 0.06 * u)
        pm.rotation.z = (warp ? 0.25 : 0.08) * wob
        if (!warp) {
          if (!this.crackSpr) this.crackSpr = this.makeCrackSprite(F)
          const k2 = ease((ms0 - 120) / 640), cs = this.crackSpr
          cs.visible = k2 > 0.01; cs.scale.set(0.8 * (0.5 + 0.5 * k2), 1.1 * (0.5 + 0.5 * k2), 1); cs.position.set(F.x, 0.55 + 0.15 * k2, F.z).addScaledVector(this.perp, 0.5)
          ;(cs.material as THREE.SpriteMaterial).opacity = Math.min(1, k2 * 1.6)
        }
      }
      const k = ease((lt * 1000) / 760)
      const back = this.hit ? ease((now0 - this.impactAt - HOLD) / 350) : 0 // close on the pawn while it cracks, then out far enough that the whole new piece, crown and all, is in frame
      const pos = F.clone().addScaledVector(perp, 3.7 + 0.5 * k + 2.4 * back); pos.y = 1.9 + 0.5 * k + 1.0 * back
      this.focus(pos, F.clone().setY(0.6 + 0.2 * back), 42, aspect, this.hit ? jit : 0)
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

  private beam: THREE.Mesh | null = null
  private crackSpr: THREE.Sprite | null = null
  /** a billboard of jagged cracks with white light in them, laid over the pawn */
  private makeCrackSprite(F: THREE.Vector3) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 360; const g = c.getContext('2d')!
    const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647 })()
    const lines: [number, number][][] = []
    for (let i = 0; i < 9; i++) {
      let x = 128 + (rnd() - 0.5) * 30, y = 190 + (rnd() - 0.5) * 120, a = (i / 9) * 6.283 + rnd(); const pts: [number, number][] = [[x, y]]
      for (let j = 0; j < 7; j++) { a += (rnd() - 0.5) * 1.1; const l = 8 + rnd() * 14; x += Math.cos(a) * l * 0.7; y += Math.sin(a) * l * 1.3; pts.push([x, y]) }
      lines.push(pts)
    }
    g.lineJoin = 'miter'; g.lineCap = 'butt'
    for (const [w, col] of [[17, '#ffffff'], [10, '#111111'], [4, '#ffffff']] as const) { g.strokeStyle = col; g.lineWidth = w; for (const pts of lines) { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke() } }
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false, depthWrite: false }))
    spr.renderOrder = 30; this.sc.scene.add(spr); void F
    return spr
  }
  /** the halftone page behind a promotion, lit from behind the piece */
  private promoPage(now: number, w: number, h: number) {
    const r = this.sc.renderer
    this.sc.cutPage(true); this.sc.cutLines(0.45)
    if (!this.finMat) {
      this.finMat = new THREE.ShaderMaterial({ vertexShader: COMP_V, fragmentShader: FIN_F, depthTest: false, depthWrite: false, uniforms: { uBg: { value: new THREE.Color() }, uLn: { value: new THREE.Color() }, uCen: { value: new THREE.Vector2() }, uSize: { value: new THREE.Vector2() }, uK: { value: 0.9 }, uSeed: { value: 0 } } })
      const fm = new THREE.Mesh(this.backMesh!.geometry, this.finMat); fm.frustumCulled = false; this.finScene.add(fm)
    }
    const fm = this.finScene.children[0] as THREE.Mesh, C = this.F.clone().setY(0.7).project(this.cam), u = this.finMat.uniforms
    fm.scale.set(w, h, 1); fm.position.set(w / 2, h / 2, 0)
    u.uSize.value.set(w, h); u.uCen.value.set((C.x * 0.5 + 0.5) * w, (C.y * 0.5 + 0.5) * h); u.uBg.value.copy(WHITE); u.uLn.value.copy(INK); u.uK.value = 0.9; u.uSeed.value = Math.floor(now / 70) % 97
    r.render(this.finScene, this.ortho); r.clearDepth()
    this.stepFlat(Math.min(0.05, this.lastNow ? (now - this.lastNow) / 1000 : 0)); this.lastNow = now
    this.drawWord(now, w / h)
  }
  private promoOverlay(now: number, w: number, h: number) {
    const r = this.sc.renderer, u = this.finMat!.uniforms
    if (!this.ovlMat) {
      this.ovlMat = new THREE.ShaderMaterial({ vertexShader: COMP_V, fragmentShader: OVL_F, depthTest: false, depthWrite: false, uniforms: { uLn: { value: INK }, uCen: { value: new THREE.Vector2() }, uSize: { value: new THREE.Vector2(w, h) }, uSeed: { value: 0 } } })
      const om = new THREE.Mesh(this.backMesh!.geometry, this.ovlMat); om.frustumCulled = false; this.ovlScene.add(om)
    }
    if (this.hit && now - this.impactAt > 500) return // rays while it charges and on the burst
    const om = this.ovlScene.children[0] as THREE.Mesh; om.scale.set(w, h, 1); om.position.set(w / 2, h / 2, 0)
    this.ovlMat.uniforms.uSize.value.set(w, h); this.ovlMat.uniforms.uCen.value.copy(u.uCen.value); this.ovlMat.uniforms.uSeed.value = Math.floor(now / 55) % 97
    r.clearDepth(); r.render(this.ovlScene, this.ortho)
  }
  private promoteBurst() {
    const sc = this.sc
    if (this.crackSpr) this.crackSpr.visible = false
    const warp = (globalThis as { __promoStyle?: string }).__promoStyle === 'warp'
    if (this.pawn) { sc.root.remove(this.pawn.mesh); this.pawn = null; if (!warp) this.spawnFlat(); this.ringAt = performance.now() } // the pawn bursts into the same small ink shards as a capture
    if (this.atk) { // the new piece rises out of the light, a little too tall for a moment, then settles
      const m = this.atk.mesh, s1 = m.scale.clone(); m.position.set(this.T.x, 0, this.T.z); m.scale.multiplyScalar(warp ? 0.5 : 0.85); const s0 = m.scale.clone()
      sc.tween(420, (k) => { const e = 1 - Math.pow(1 - k, 3); m.scale.lerpVectors(s0, s1, e); m.scale.multiplyScalar(1 + 0.08 * Math.sin(k * Math.PI)); m.position.y = 0 }) // it was inside the pawn: it is at its place at once, just settling
    }
  }

  private tickRing(now: number) {
    const ring = this.ring!, spec = this.spec!, m = ring.material as THREE.MeshBasicMaterial
    if (this.ringAt < 0) return
    const k = (now - this.ringAt) / (spec.kind === 'promo' ? 520 : this.big ? 600 : 560)
    ring.visible = k < 1
    ring.position.set(this.F.x, 0.03, this.F.z); ring.scale.setScalar(spec.kind === 'promo' ? 1 + 1.6 * ease(k) : this.big ? (0.5 + 3.2 * ease(k)) * (this.variant === 1 && this.atk?.type === 'k' ? 0.5 : 1) : 0.4 + 1.9 * ease(k))
    m.color.copy(spec.kind === 'capture' ? (this.inv ? PAPER : INK) : RED); m.opacity = 1 - k * k
  }
}
