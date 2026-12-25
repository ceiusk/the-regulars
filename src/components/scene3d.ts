import { pickSquare } from '../game/tapSquare'
import * as THREE from 'three'
import { PIECE_MESH } from './pieceMesh'

// Original Panelmate 3D board: ink-and-paper toon shading, halftone dots, diagonal hatching, inverted-hull outlines.
const INK = new THREE.Color('#111111')
const PAPER = new THREE.Color('#f4f1ea')
const RED = '#d92323'
const FILES = 'abcdefgh'

export type PieceKind = 'p' | 'n' | 'b' | 'r' | 'q' | 'k'
export interface Cell { type: PieceKind; color: 'w' | 'b' }
export type Grid = (({ type: string; color: string } | null)[])[]

const sqPos = (sq: string) => new THREE.Vector3(FILES.indexOf(sq[0]) - 3.5, 0, 3.5 - (Number(sq[1]) - 1))

// ---------- geometry ----------
// Real piece meshes (Poly Haven Chess Set, CC0). Source normals are smooth, so the outline hull can use them directly.
const b64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
function meshBody(t: PieceKind): THREE.BufferGeometry {
  const m = PIECE_MESH[t]
  const pos = new Int16Array(b64(m.p).buffer), nor = new Int8Array(b64(m.n).buffer), idx = new Uint16Array(b64(m.i).buffer)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(pos, (v) => v * m.s), 3))
  g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(nor, (v) => v / 127), 3))
  g.setIndex(new THREE.BufferAttribute(idx, 1))
  const n = g.toNonIndexed()
  if (t === 'n') n.rotateY(KN_TURN)
  if (t === 'k') { // a bolder cross so the king reads apart from the queen at phone size
    const P = n.getAttribute('position')
    for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y > 1.72) { const k = 1 + (y - 1.72) * 3; P.setXYZ(i, P.getX(i) * 1.5, 1.72 + (y - 1.72) * 1.35, P.getZ(i) * 1.5); void k } }
    n.computeBoundingBox()
  }
  return n
}
const KN_TURN = 1.15

// ---------- materials ----------
const TOON_V = `varying vec3 vN; varying vec3 vW; varying float vY; void main(){ vY = position.y; vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`
const TOON_F = `precision highp float; varying vec3 vN; varying vec3 vW; varying float vY; uniform vec3 uCr; uniform float uCy; uniform float uBlack; uniform float uPx; uniform vec3 uInk; uniform vec3 uPaper; uniform vec3 uL; uniform vec2 uH;
void main(){
  float d = dot(normalize(vN), normalize(uL))*0.5+0.5;
  vec2 p = gl_FragCoord.xy/uPx;
  vec3 col;
  if(uBlack < 0.5){
    col = uPaper;
    float hatch = step(0.42, fract((p.x+p.y)/7.0));
    if(d < uH.x) col = mix(uPaper, uInk, hatch);
    if(d < uH.y) col = uInk;
  } else {
    col = uInk;
    float db = d - 0.14;
    if(db > 0.86) col = uPaper; // thin paper highlight only on the most upward-facing planes: black stays black
    else if(db > 0.8) col = mix(uInk, uPaper, step(0.7, fract((p.x-p.y)/5.0)));
  }
  if(vY > uCy){ col = uCr * (d < uH.y ? 0.5 : d < uH.x ? 0.78 : 1.0); } // coloured crown: king gold, queen rose
  gl_FragColor = vec4(col,1.0);
}`
const TILT = -0.62
const OUT_V = `uniform float uW; attribute vec3 hn; void main(){ float k = 1.55 - 0.75*clamp(position.y/1.5, 0.0, 1.0); gl_Position = projectionMatrix*modelViewMatrix*vec4(position + normalize(hn)*uW*k, 1.0); }`
const OUT_F = `uniform vec3 uC; void main(){ gl_FragColor = vec4(uC,1.0); }`
const BG_F = `precision highp float; varying vec3 vW; varying vec2 vU; uniform vec3 uInk; uniform vec3 uPaper; uniform vec2 uRes; uniform float uCut;
void main(){
  vec2 uv = gl_FragCoord.xy/uRes;
  if (uv.y > 1.0 - uCut) discard; // the seated opponent shows through above the far edge
  float r = length((uv-vec2(0.5,0.48))*vec2(uRes.x/uRes.y,1.0));
  vec2 q = gl_FragCoord.xy/(uRes.y/95.0); q.x += floor(q.y)*0.5;
  float cell = length(fract(q)-0.5);
  float rad = clamp((r-0.3)/0.45, 0.0, 1.0)*0.66;
  vec3 col = mix(uPaper, uInk, step(cell, rad));
  gl_FragColor = vec4(col,1.0);
}`
const TILE_V = `varying vec3 vW; varying vec2 vU; void main(){ vU = uv; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`
const TILE_F = `precision highp float; varying vec3 vW; varying vec2 vU; uniform float uDark; uniform vec3 uInk; uniform vec3 uPaper;
void main(){
  vec3 col = uPaper;
  if(uDark > 0.5){
    float hh = fract((vW.x+vW.z)*4.4);
    col = mix(uPaper, uInk, step(0.82, hh));
  }
  float e = min(min(vU.x, 1.0-vU.x), min(vU.y, 1.0-vU.y));
  col = mix(uInk, col, step(0.012, e));
  gl_FragColor = vec4(col,1.0);
}`

interface Item { mesh: THREE.Group; type: PieceKind; color: 'w' | 'b'; sq: string }
interface Tween { t0: number; dur: number; step: (k: number) => void; done?: () => void }
interface Shard { m: THREE.Mesh; v: THREE.Vector3; w: THREE.Vector3; born: number; life: number }

export class Scene3D {
  renderer: THREE.WebGLRenderer
  scene = new THREE.Scene()
  camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100)
  items = new Map<string, Item>()
  root = new THREE.Group()
  fx = new THREE.Group()
  overlays = new THREE.Group()
  raycaster = new THREE.Raycaster()
  tweens: Tween[] = []
  shards: Shard[] = []
  dirty = true
  flipped = false
  reduced = false
  disposed = false
  camPos = new THREE.Vector3()
  camLook = new THREE.Vector3()
  zoomed: string | null = null
  geo = new Map<string, { body: THREE.BufferGeometry; det: THREE.BufferGeometry; hull: THREE.BufferGeometry }>()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  mats: Record<string, any> = {}
  tex: Record<string, THREE.Texture> = {}
  px = 1
  ro: ResizeObserver
  lastSig = ''

  constructor(public canvas: HTMLCanvasElement, public onPick: (sq: string) => void, onLost?: () => void) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace
    this.px = Math.min(window.devicePixelRatio || 1, 2)
    this.renderer.setPixelRatio(this.px)
    this.renderer.setClearColor(PAPER, 0)
    this.scene.add(this.root, this.overlays, this.fx)
    this.buildBoard()
    this.makeTextures()
    this.setCamera(false, true)
    canvas.addEventListener('pointerdown', this.pointer)
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); onLost?.() })
    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(canvas)
    this.resize()
    this.renderer.setAnimationLoop((t) => this.frame(t))
    this.warm()
  }
  /** compile every shader/material the first big cut needs, so it does not stutter */
  private warm() {
    const g = new THREE.Group()
    const geoms = [this.mats.shGeo ??= new THREE.TetrahedronGeometry(0.11), this.mats.chGeo ??= new THREE.BoxGeometry(0.2, 0.2, 0.2)] as THREE.BufferGeometry[]
    const ms = [this.mats.shw ??= new THREE.MeshBasicMaterial({ color: PAPER }), this.mats.shb ??= new THREE.MeshBasicMaterial({ color: INK }), this.mats.shRed ??= new THREE.MeshBasicMaterial({ color: RED }), this.mats.shEdge ??= new THREE.MeshBasicMaterial({ color: INK, wireframe: true }), this.shadowMat()]
    for (const geo of geoms) for (const m of ms) { const o = new THREE.Mesh(geo, m); o.position.y = -50; g.add(o) }
    for (const t of ['p', 'n', 'b', 'r', 'q', 'k'] as PieceKind[]) for (const c of ['w', 'b'] as const) { const o = this.makePiece(t, c); o.position.y = -50; g.add(o) }
    this.scene.add(g)
    try { this.renderer.compile(this.scene, this.camera) } catch { /* compile is best effort */ }
    this.scene.remove(g)
  }

  /** render one piece to a transparent PNG (used to bake sprites for the 2.5D board) */
  sprite(t: PieceKind, color: 'w' | 'b', w = 256, h = 320): string {
    const sc = new THREE.Scene()
    const holder = this.makePiece(t, color)
    holder.children[1].visible = false
    holder.children[0].rotation.x = 0 // upright, the board draws pieces as billboards
    holder.rotation.y = 0
    sc.add(holder)
    const cam = new THREE.PerspectiveCamera(9.6, w / h, 0.1, 80)
    cam.position.set(0, 0.85 + 14 * Math.tan(0.24), 14); cam.lookAt(0, 0.98, 0)
    const r = this.renderer
    r.setPixelRatio(1); r.setSize(w, h, false); r.setClearColor(0x000000, 0)
    const tws = Object.keys(this.mats).filter((k) => /^tw/.test(k)).map((k) => this.mats[k].uniforms.uH.value as THREE.Vector2); tws.forEach((v) => v.set(0.4, 0.2)) // lighter shading: white pieces stay white at phone size
    r.render(sc, cam)
    tws.forEach((v) => v.set(0.72, 0.42))
    const url = this.canvas.toDataURL('image/png')
    r.setClearColor(PAPER, 0); r.setPixelRatio(this.px); this.resize()
    return url
  }

  // ----- setup
  private tileMat(dark: boolean) {
    return new THREE.ShaderMaterial({ vertexShader: TILE_V, fragmentShader: TILE_F, uniforms: { uDark: { value: dark ? 1 : 0 }, uInk: { value: INK }, uPaper: { value: PAPER } } })
  }
  private buildBoard() {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(8.7, 0.3, 8.7), new THREE.MeshBasicMaterial({ color: INK }))
    frame.position.y = -0.17
    this.scene.add(frame)
    const rim = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.3, 9.0), new THREE.MeshBasicMaterial({ color: PAPER })); rim.position.y = -0.2; this.scene.add(rim)
    const bgm = new THREE.ShaderMaterial({ vertexShader: TILE_V, fragmentShader: BG_F, uniforms: { uInk: { value: INK }, uPaper: { value: PAPER }, uRes: this.res, uCut: this.cut } })
    const bg = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), bgm); bg.position.y = -0.4; this.scene.add(bg)
    const tg = new THREE.PlaneGeometry(1, 1); tg.rotateX(-Math.PI / 2)
    const dark = this.tileMat(true), light = this.tileMat(false)
    for (let f = 0; f < 8; f++) for (let r = 0; r < 8; r++) {
      const m = new THREE.Mesh(tg, (f + r) % 2 === 0 ? dark : light)
      m.position.set(f - 3.5, 0, 3.5 - r)
      this.scene.add(m)
    }
    // coordinates
    const lab = (txt: string, x: number, z: number) => {
      const c = document.createElement('canvas'); c.width = c.height = 64
      const g = c.getContext('2d')!; g.fillStyle = '#f4f1ea'; g.font = 'bold 40px ui-monospace, Menlo, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 32, 34)
      const t = new THREE.CanvasTexture(c)
      const p = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.32), new THREE.MeshBasicMaterial({ map: t, transparent: true }))
      p.rotation.x = -Math.PI / 2; p.position.set(x, 0.002, z); this.labels.add(p)
    }
    for (let i = 0; i < 8; i++) { lab(FILES[i], i - 3.5, 4.2); lab(String(i + 1), -4.2, 3.5 - i) }
    this.scene.add(this.labels)
  }
  labels = new THREE.Group()
  res = { value: new THREE.Vector2(390, 844) }
  cut = { value: 0 }

  private makeTextures() {
    const mk = (draw: (g: CanvasRenderingContext2D, s: number) => void) => { const c = document.createElement('canvas'); c.width = c.height = 128; draw(c.getContext('2d')!, 128); return new THREE.CanvasTexture(c) }
    const dots = (g: CanvasRenderingContext2D, color: string, r: number, step: number) => { g.fillStyle = color; for (let y = 0, j = 0; y < 128; y += step, j++) for (let x = (j % 2) * step / 2; x < 128; x += step) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill() } }
    this.tex.last = mk((g) => dots(g, '#111', 5.2, 14))
    this.tex.check = mk((g) => { g.fillStyle = 'rgba(217,35,35,.25)'; g.fillRect(0, 0, 128, 128); dots(g, RED, 6, 13) })
    this.tex.sel = mk((g) => { g.fillStyle = 'rgba(122,28,28,.14)'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#7a1c1c'; g.lineWidth = 12; g.strokeRect(8, 8, 112, 112) })
    this.tex.tgt = mk((g) => { g.fillStyle = RED; g.strokeStyle = '#f4f1ea'; g.lineWidth = 4; g.beginPath(); g.arc(64, 64, 19, 0, 7); g.fill(); g.stroke() }) // a red dot marks a square you can move to
    this.tex.scope = mk((g) => { // scope reticle: ring and four ticks, red inside an ink outline so it reads on black and paper pieces alike
      const c = 64
      const draw = (col: string, w: number) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'butt'; g.beginPath(); g.arc(c, c, 34, 0, 7); g.stroke(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; g.beginPath(); g.moveTo(c + Math.cos(a) * 20, c + Math.sin(a) * 20); g.lineTo(c + Math.cos(a) * 58, c + Math.sin(a) * 58); g.stroke() } }
      draw('#111', 17); draw('#f4f1ea', 11); draw(RED, 6)
      g.fillStyle = '#111'; g.beginPath(); g.arc(c, c, 6.5, 0, 7); g.fill(); g.fillStyle = RED; g.beginPath(); g.arc(c, c, 3.6, 0, 7); g.fill()
    })
    this.tex.br = mk((g) => { g.fillStyle = 'rgba(217,35,35,.14)'; g.beginPath(); g.arc(64, 64, 50, 0, 7); g.fill(); g.strokeStyle = RED; g.lineWidth = 11; g.stroke() }) // a red ring marks a capture
  }

  private geometries(t: PieceKind) {
    let g = this.geo.get(t)
    if (!g) {
      const b = meshBody(t)
      const hull = b.clone()
      hull.setAttribute('hn', hull.getAttribute('normal').clone())
      g = { body: b, det: new THREE.BufferGeometry(), hull }
      this.geo.set(t, g)
    }
    return g
  }
  private toonMat(black: boolean, t?: PieceKind) {
    const crown = t === 'k' ? '#ffc21a' : t === 'q' ? '#ea4f86' : null
    const k = (black ? 'tb' : 'tw') + (crown ? t : '')
    if (!this.mats[k]) this.mats[k] = new THREE.ShaderMaterial({ vertexShader: TOON_V, fragmentShader: TOON_F, uniforms: { uBlack: { value: black ? 1 : 0 }, uPx: { value: this.px }, uInk: { value: INK }, uPaper: { value: PAPER }, uL: { value: new THREE.Vector3(-0.6, 1, 0.9) }, uH: { value: new THREE.Vector2(0.72, 0.42) }, uCr: { value: new THREE.Color(crown ?? '#000') }, uCy: { value: crown ? 1.5 : 99 } } })
    return this.mats[k] as THREE.ShaderMaterial
  }
  private outlineMat(w = 0.03, paper = false) {
    const k = `o${w}${paper}`
    if (!this.mats[k]) this.mats[k] = new THREE.ShaderMaterial({ vertexShader: OUT_V, fragmentShader: OUT_F, uniforms: { uW: { value: w }, uC: { value: new THREE.Color(paper ? PAPER : INK) } }, side: THREE.BackSide })
    return this.mats[k] as THREE.ShaderMaterial
  }
  private makePiece(t: PieceKind, color: 'w' | 'b'): THREE.Group {
    const g = this.geometries(t)
    const grp = new THREE.Group()
    const bodyMesh = new THREE.Mesh(g.body, this.toonMat(color === 'b', t)); bodyMesh.userData.pick = true; grp.add(bodyMesh)
    if (color === 'b') { grp.add(new THREE.Mesh(g.hull, this.outlineMat(0.095))); grp.add(new THREE.Mesh(g.hull, this.outlineMat(0.05, true))) } // paper rim keeps ink pieces readable on dark tiles
    else grp.add(new THREE.Mesh(g.hull, this.outlineMat(0.05)))
    const dm = (this.mats['d' + color] ??= new THREE.MeshBasicMaterial({ color: color === 'w' ? INK : PAPER })) as THREE.MeshBasicMaterial
    grp.add(new THREE.Mesh(g.det, dm))
    const s = t === 'p' ? 0.72 : t === 'k' ? 0.84 : t === 'q' ? 0.82 : 0.7
    grp.scale.setScalar(s)
    const inner = new THREE.Group(); inner.add(...grp.children); grp.add(inner)
    grp.rotation.y = color === 'w' ? Math.PI : 0
    grp.rotation.x = TILT * (this.flipped ? -1 : 1) // lean toward the camera so silhouettes read from above
    const holder = new THREE.Group()
    holder.add(grp)
    const sh = new THREE.Mesh((this.mats.shadowGeo ??= new THREE.PlaneGeometry(1.5, 1.0)) as THREE.BufferGeometry, this.shadowMat())
    sh.rotation.x = -Math.PI / 2; sh.position.set(0.26, 0.03, -0.16); sh.scale.setScalar(0.8)
    holder.add(sh)
    return holder
  }
  private shadowMat() {
    if (!this.mats.shadow) {
      const c = document.createElement('canvas'); c.width = 128; c.height = 64
      const g = c.getContext('2d')!; g.fillStyle = '#111'; g.beginPath(); g.ellipse(64, 32, 60, 26, 0, 0, 7); g.fill()
      g.strokeStyle = '#f4f1ea'; g.lineWidth = 3; for (let x = -64; x < 192; x += 12) { g.beginPath(); g.moveTo(x, 64); g.lineTo(x + 40, 0); g.stroke() }
      this.mats.shadow = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.6, depthWrite: false })
    }
    return this.mats.shadow as THREE.MeshBasicMaterial
  }

  // ----- public API
  setReduced(r: boolean) { this.reduced = r }
  setFlipped(f: boolean) { if (f !== this.flipped) { this.flipped = f; this.items.forEach((i) => { (i.mesh.children[0] as THREE.Object3D).rotation.x = TILT * (f ? -1 : 1) }); this.setCamera(false, true); this.dirty = true } }

  private basePose(): [THREE.Vector3, THREE.Vector3] {
    const s = this.flipped ? -1 : 1
    return [new THREE.Vector3(0, 13.4, 8.6 * s), new THREE.Vector3(0, 0, 0.55 * s)]
  }
  setCamera(animate: boolean, instant = false, sq: string | null = null) {
    let [p, l] = this.basePose()
    if (sq) {
      const t = sqPos(sq)
      const s = this.flipped ? -1 : 1
      p = new THREE.Vector3(t.x * 0.7, 3.4, t.z + 3.4 * s)
      l = new THREE.Vector3(t.x, 0.35, t.z)
    }
    if (instant || !animate) { this.camPos.copy(p); this.camLook.copy(l); this.applyCam(); return }
    const p0 = this.camPos.clone(), l0 = this.camLook.clone()
    this.tween(sq ? 240 : 380, (k) => { const e = 1 - Math.pow(1 - k, 3); this.camPos.lerpVectors(p0, p, e); this.camLook.lerpVectors(l0, l, e); this.applyCam() })
  }
  private applyCam() { this.camera.position.copy(this.camPos); this.camera.lookAt(this.camLook); this.dirty = true }
  /** how long a capture waits for a big cut before it plays as a plain slide (a hidden stage can wait: nobody sees it) */
  holdMs = 150
  private sig = ''
  dying: { atk: Item; victim: Item; from: THREE.Vector3; to: THREE.Vector3; arc: number; timer: number } | null = null
  dyingVictim: Item | null = null
  freezeUntil = 0
  shake = 0
  private flushDying() {
    const d = this.dying
    if (!d) return
    clearTimeout(d.timer); this.dying = null
    d.atk.mesh.position.copy(d.to); d.atk.mesh.position.y = 0
    this.root.remove(d.victim.mesh)
  }
  /** play the capture: attacker lunges in, short freeze on impact, then the victim breaks into chunks and shards */
  private commitStrike(cine: boolean) {
    const d = this.dying
    if (!d) return
    clearTimeout(d.timer); this.dying = null
    const { atk, victim, from, to } = d
    const dir = to.clone().sub(from)
    const start = cine ? to.clone().sub(dir.clone().setLength(Math.min(2.2, Math.max(1.3, dir.length())))) : from
    const dur = cine ? 150 : 200
    this.tween(dur, (k) => {
      const e = cine ? k * k : 1 - Math.pow(1 - k, 2)
      atk.mesh.position.lerpVectors(start, to, e)
      atk.mesh.position.y = cine ? 0.18 * Math.sin(Math.PI * k) : Math.sin(Math.PI * k) * d.arc
    }, () => {
      atk.mesh.position.y = 0
      this.root.remove(victim.mesh)
      this.shatter(victim, cine)
      if (cine) {
        const now = performance.now()
        this.freezeUntil = now + 130; this.shake = 1
        for (const t of this.tweens) t.t0 += 130
        for (const sh of this.shards) sh.born += 130
      }
    })
  }
  /** big capture: the canvas shows the square from three different angles (one per manga panel) */
  cine: { sq: string; t0: number; mate?: Item } | null = null
  cineCam = new THREE.PerspectiveCamera(36, 1, 0.1, 100)
  zoom(sq: string | null) {
    if (this.reduced) sq = null
    if (sq === this.zoomed) return
    this.zoomed = sq
    this.cine = sq ? { sq, t0: performance.now() } : null
    if (sq && this.dying) this.commitStrike(true)
    this.labels.visible = !sq; this.overlays.visible = !sq
    this.dirty = true
  }
  /** checkmate: low close-up of the mated king that tips over and bursts */
  mate(color: 'w' | 'b' | null) {
    if (this.reduced) color = null
    const k = color ? [...this.items.values()].find((i) => i.type === 'k' && i.color === color) : undefined
    if (!k) { if (this.cine?.mate) { for (const it of this.items.values()) it.mesh.visible = true; this.cine = null; this.zoomed = null; this.labels.visible = true; this.overlays.visible = true; this.dirty = true } return }
    this.flushDying()
    this.zoomed = k.sq
    this.cine = { sq: k.sq, t0: performance.now(), mate: k }
    this.labels.visible = false; this.overlays.visible = false
    const kp = k.mesh.position
    for (const it of this.items.values()) it.mesh.visible = it === k || it.mesh.position.distanceTo(kp) < 1.5
    this.tween(900, (t) => { k.mesh.rotation.z = Math.min(1, t * 1.8) ** 2 * 1.25 * (k.sq.charCodeAt(0) < 101 ? -1 : 1) })
    window.setTimeout(() => { if (this.cine?.mate !== k || this.disposed) return; this.shatter(k, true); this.freezeUntil = performance.now() + 140; this.shake = 1.4; for (const t of this.tweens) t.t0 += 140 }, 380)
    this.dirty = true
  }
  private renderMate(now: number) {
    const c = this.cine!, T = sqPos(c.sq), s = this.flipped ? -1 : 1
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight, r = this.renderer
    const e = Math.min(1, (now - c.t0) / 500), f = 1.5 - 0.5 * (1 - Math.pow(1 - e, 3))
    const a = 0.55 * (T.x > 0 ? -1 : 1) + (now - c.t0) / 12000, j = this.shake * 0.25
    const y1 = Math.round(h * 0.62)
    r.setScissorTest(true); r.setViewport(0, h - y1, w, y1); r.setScissor(0, h - y1, w, y1)
    this.cineCam.aspect = w / y1; this.cineCam.fov = 40; this.cineCam.updateProjectionMatrix()
    this.cineCam.position.set(T.x + Math.sin(a) * 3.1 * f + (Math.random() - 0.5) * j, 1.5 + 0.6 * f + (Math.random() - 0.5) * j, T.z + Math.cos(a) * 3.1 * f * s)
    this.cineCam.lookAt(T.x, 0.7, T.z)
    r.render(this.scene, this.cineCam)
    r.setScissorTest(false); r.setViewport(0, 0, w, h)
    this.shake *= 0.92
  }
  private renderCine(now: number) {
    if (this.cine!.mate) return this.renderMate(now)
    const c = this.cine!, T = sqPos(c.sq), s = this.flipped ? -1 : 1
    const e = Math.min(1, (now - c.t0) / 380), f = 1.4 - 0.4 * (1 - Math.pow(1 - e, 3))
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight
    const rects = [[0, 0.37], [0.325, 0.72], [0.685, 1]]
    const views: [number[], number[]][] = [[[1.6, 1.0, 1.3 * s], [0.15, 0.9, 0]], [[0.3, 2.7, 2.0 * s], [0, 0.45, 0]], [[-1.2, 0.5, 1.5 * s], [0, 0.85, 0]]]
    const r = this.renderer
    r.setScissorTest(true)
    rects.forEach(([a, b], i) => {
      const y0 = Math.round(h * a), y1 = Math.round(h * b)
      r.setViewport(0, h - y1, w, y1 - y0); r.setScissor(0, h - y1, w, y1 - y0)
      const [p, l] = views[i]
      this.cineCam.aspect = w / (y1 - y0); this.cineCam.fov = 42; this.cineCam.updateProjectionMatrix()
      const j = this.shake * 0.22
      this.cineCam.position.set(T.x + p[0] * f + (Math.random() - 0.5) * j, p[1] * (0.6 + 0.4 * f) + (Math.random() - 0.5) * j, T.z + p[2] * f)
      this.cineCam.lookAt(T.x + l[0], l[1], T.z + l[2])
      r.render(this.scene, this.cineCam)
    })
    r.setScissorTest(false); r.setViewport(0, 0, w, h)
    this.shake *= 0.9
  }

  private tween(dur: number, step: (k: number) => void, done?: () => void) { this.tweens.push({ t0: performance.now(), dur, step, done }) }

  /** Reconcile pieces with the board grid, animating the last move and shattering captured pieces. */
  sync(grid: Grid, last: { from: string; to: string } | null) {
    const want = new Map<string, Cell>()
    grid.forEach((row, r) => row.forEach((p, c) => { if (p) want.set(FILES[c] + (8 - r), { type: p.type as PieceKind, color: p.color as 'w' | 'b' }) }))
    const sig = [...want].map(([q, w]) => q + w.color + w.type).join() + '|' + (last ? last.from + last.to : '')
    if (sig === this.sig) return // React re-renders hand over a fresh but identical board: keep a pending strike alive
    this.sig = sig
    this.flushDying()
    const removed: Item[] = []
    for (const [sq, it] of this.items) {
      const w = want.get(sq)
      if (!w || w.type !== it.type || w.color !== it.color) { removed.push(it); this.items.delete(sq) }
    }
    const used = new Set<Item>()
    for (const [sq, w] of want) {
      if (this.items.has(sq)) continue
      // prefer the piece that came from the last move's origin, otherwise any removed piece of the same kind
      let src = removed.find((r) => !used.has(r) && r.type === w.type && r.color === w.color && last && r.sq === last.from && sq === last.to)
      src ??= removed.find((r) => !used.has(r) && r.type === w.type && r.color === w.color && r.sq !== sq && last)
      const target = sqPos(sq)
      if (src) {
        used.add(src)
        const from = src.mesh.position.clone()
        const arc = w.type === 'n' ? 0.7 : 0.25
        src.sq = sq
        this.items.set(sq, src)
        const victim = removed.find((r) => r !== src && r.sq === sq && last && last.to === sq) ?? removed.find((r) => r !== src && last && this.isEnPassantVictim(r, last) && sq === last.to)
        if (this.reduced) src.mesh.position.copy(target)
        else if (victim) {
          // a capture waits briefly at its origin: if a big cut follows, the strike is played inside it; otherwise it slides in as usual
          this.flushDying()
          src.mesh.position.copy(from)
          this.dying = { atk: src, victim, from, to: target, arc, timer: window.setTimeout(() => this.commitStrike(false), this.holdMs) }
          this.dyingVictim = victim
        } else this.tween(220, (k) => { const e = 1 - Math.pow(1 - k, 2); src.mesh.position.lerpVectors(from, target, e); src.mesh.position.y = Math.sin(Math.PI * k) * arc })
      } else {
        const m = this.makePiece(w.type, w.color)
        m.position.copy(target)
        this.root.add(m)
        this.items.set(sq, { mesh: m, type: w.type, color: w.color, sq })
        if (!this.reduced && last && sq === last.to) { m.scale.multiplyScalar(0.2); const s1 = m.scale.clone().multiplyScalar(5); const s0 = m.scale.clone(); this.tween(200, (k) => m.scale.lerpVectors(s0, s1, k)) }
      }
    }
    for (const r of removed) {
      if (used.has(r)) continue
      if (this.dying && r === this.dying.victim) continue // removed at the moment of impact
      const captured = !!last && (r.sq === last.to || this.isEnPassantVictim(r, last))
      if (captured && !this.reduced) this.shatter(r)
      this.root.remove(r.mesh)
    }
    this.dirty = true
  }
  private isEnPassantVictim(r: Item, last: { from: string; to: string }) { return r.type === 'p' && r.sq[0] === last.to[0] && r.sq[1] === last.from[1] }

  private shatter(r: Item, big = false) {
    const col = r.color === 'w' ? PAPER : INK
    const geo = (this.mats.shGeo ??= new THREE.TetrahedronGeometry(0.11)) as unknown as THREE.BufferGeometry
    const darkBg = !!this.cine?.mate
    const mat = darkBg ? (this.mats.shb ??= new THREE.MeshBasicMaterial({ color: INK })) : (this.mats['sh' + r.color] ??= new THREE.MeshBasicMaterial({ color: col }))
    const now = performance.now()
    const N = big ? 34 : 18
    for (let i = 0; i < N; i++) {
      const chunk = big && i < 9
      const m = new THREE.Mesh(chunk ? ((this.mats.chGeo ??= new THREE.BoxGeometry(0.2, 0.2, 0.2)) as unknown as THREE.BufferGeometry) : geo, ((darkBg ? i % 3 === 0 : (!chunk && i % 6 === 0)) ? (this.mats.shRed ??= new THREE.MeshBasicMaterial({ color: RED })) : (darkBg && i % 3 === 1) ? (this.mats.shw ??= new THREE.MeshBasicMaterial({ color: PAPER })) : mat))
      const edge = new THREE.Mesh(chunk ? m.geometry : geo, (darkBg ? (i % 3 === 1 ? (this.mats.shEdge ??= new THREE.MeshBasicMaterial({ color: INK, wireframe: true })) : (this.mats.shEdgeP ??= new THREE.MeshBasicMaterial({ color: PAPER, wireframe: true }))) : (this.mats.shEdge ??= new THREE.MeshBasicMaterial({ color: INK, wireframe: true }))))
      m.add(edge)
      m.position.copy(r.mesh.position).add(new THREE.Vector3((Math.random() - 0.5) * 0.3, 0.2 + Math.random() * 0.8, (Math.random() - 0.5) * 0.3))
      m.scale.setScalar((chunk ? 0.7 + Math.random() * 0.7 : 0.6 + Math.random() * 1.3) * (darkBg ? 1.5 : 1))
      this.fx.add(m)
      this.shards.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * (big ? 7 : 4), 2 + Math.random() * 3, (Math.random() - 0.5) * (big ? 7 : 4)), w: new THREE.Vector3(Math.random() * 10, Math.random() * 10, Math.random() * 10), born: now, life: 1400 })
    }
  }

  /** highlights: selection, legal targets, last move, check */
  private ov: THREE.Object3D[] = []
  private targetSq = new Set<string>()
  setHighlights(o: { selected?: string | null; targets: { sq: string; capture: boolean }[]; last?: { from: string; to: string } | null; checkSq?: string | null; scope?: string[] }) {
    const sig = JSON.stringify(o)
    if (sig === this.lastSig) return
    this.lastSig = sig
    this.targetSq = new Set(o.targets.map((t) => t.sq))
    for (const m of this.ov) this.overlays.remove(m)
    this.ov = []
    const plane = (sq: string, tex: THREE.Texture, y: number, op = 1, s = 1) => {
      const key = `pl${tex.id}_${op}`
      const mt = (this.mats[key] ??= new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: op, depthWrite: false, depthTest: tex !== this.tex.br && tex !== this.tex.sel })) as THREE.MeshBasicMaterial // cached: fresh GPU objects per tap leaked memory
      const m = new THREE.Mesh((this.mats.planeGeo ??= new THREE.PlaneGeometry(s, s)) as unknown as THREE.BufferGeometry, mt)
      m.rotation.x = -Math.PI / 2; m.position.copy(sqPos(sq)); m.position.y = y
      m.renderOrder = tex === this.tex.br || tex === this.tex.sel ? 10 : 1
      this.overlays.add(m); this.ov.push(m)
    }
    if (o.last) { plane(o.last.from, this.tex.last, 0.01, 0.35); plane(o.last.to, this.tex.last, 0.01, 0.5) }
    if (o.checkSq) plane(o.checkSq, this.tex.check, 0.012, 1)
    if (o.selected) plane(o.selected, this.tex.sel, 0.014)
    this.items.forEach((it) => { it.mesh.position.y = it.sq === o.selected ? 0.1 : 0 }) // the picked piece rises about 4 px
    for (const t of o.targets) {
      if (t.capture) plane(t.sq, this.tex.br, 0.016)
      else plane(t.sq, this.tex.tgt, 0.02, 1)
    }
    for (const sq of o.scope ?? []) {
      const sp = new THREE.Sprite((this.mats.scopeMat ??= new THREE.SpriteMaterial({ map: this.tex.scope, transparent: true, depthTest: false, depthWrite: false })) as THREE.SpriteMaterial)
      sp.position.copy(sqPos(sq)); sp.position.y = ({ p: 0.5, r: 0.62, n: 0.66, b: 0.78, q: 0.88, k: 0.95 } as Record<string, number>)[this.items.get(sq)?.type ?? 'p']; sp.renderOrder = 20
      this.overlays.add(sp); this.ov.push(sp)
      sp.scale.setScalar(0.001)
      this.tween(560, (k) => { const q = Math.max(0, (k * 560 - 240) / 320), e = 1 - Math.pow(1 - q, 3); sp.scale.setScalar(q <= 0 ? 0.001 : 0.95 * (2.2 - 1.2 * e)) }, () => sp.scale.setScalar(0.95))
    }
    this.dirty = true
  }

  /** screen position of a square as percent of the canvas, or null */
  project(sq: string, h = 0.6): { x: number; y: number } | null {
    const v = sqPos(sq); v.y = h
    this.camera.updateMatrixWorld()
    v.project(this.camera)
    return { x: (v.x + 1) * 50, y: (1 - v.y) * 50 }
  }

  // ----- input
  private pointer = (e: PointerEvent) => {
    const rect = this.canvas.getBoundingClientRect()
    const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -(((e.clientY - rect.top) / rect.height) * 2 - 1))
    this.raycaster.setFromCamera(ndc, this.camera)
    const meshes: THREE.Object3D[] = []
    for (const it of this.items.values()) it.mesh.traverse((o) => { if (o.userData.pick) { o.userData.sq = it.sq; meshes.push(o) } })
    // every piece the ray touches; the one whose body centre is nearest the tap wins, so tall pieces don't hide the ones behind them
    const hits = this.raycaster.intersectObjects(meshes, false)
    let hsq: string | null = null, best = 1e9
    for (const h of hits) {
      const q = this.project(h.object.userData.sq as string, 0.55)
      if (!q) continue
      const dx = ((q.x / 50 - 1) - ndc.x) * rect.width, dy = ((1 - q.y / 50) - ndc.y) * rect.height
      const d = dx * dx + dy * dy
      if (d < best) { best = d; hsq = h.object.userData.sq as string }
    }
    // every square takes taps 25% past its edges (at least 44 px across), a legal target first, then the piece the ray hit, then the nearest square
    const boxes: import('../game/tapSquare').SqBox[] = []
    for (let f = 0; f < 8; f++) for (let r = 0; r < 8; r++) {
      const sq = FILES[f] + (r + 1), c = sqPos(sq)
      const pts = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(([dx, dz]) => { const v = new THREE.Vector3(c.x + dx, 0, c.z + dz).project(this.camera); return [((v.x + 1) / 2) * rect.width, ((1 - v.y) / 2) * rect.height] })
      boxes.push({ sq, minX: Math.min(...pts.map((q) => q[0])), maxX: Math.max(...pts.map((q) => q[0])), minY: Math.min(...pts.map((q) => q[1])), maxY: Math.max(...pts.map((q) => q[1])) })
    }
    const tx = e.clientX - rect.left, ty = e.clientY - rect.top
    const tgt = this.targetSq.size ? pickSquare(boxes, tx, ty, this.targetSq, true) : null
    if (tgt) this.onPick(tgt)
    else if (hsq) this.onPick(hsq)
    else { const n = pickSquare(boxes, tx, ty); if (n) this.onPick(n) }
  }

  private resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight
    if (!w || !h) return
    this.renderer.setSize(w, h, false)
    this.res.value.set(w * this.px, h * this.px)
    this.cut.value = this.canvas.closest('.seated3') ? Math.min(0.5, 112 / h) : 0
    this.camera.aspect = w / h
    this.camera.fov = (2 * Math.atan(Math.tan((33 * Math.PI) / 360) / (this.camera.aspect * 0.78)) * 180) / Math.PI // the board takes 78% of the width, table shows on both sides
    if (this.canvas.closest('.seated3')) this.camera.setViewOffset(w, h, 0, 30, w, h) // far row up against the sitter's hands
    else this.camera.clearViewOffset()
    this.camera.updateProjectionMatrix()
    this.dirty = true
  }

  private frame(now: number) {
    if (this.disposed) return
    let active = false
    const frozen = now < this.freezeUntil
    if (frozen) active = true
    for (let i = frozen ? -1 : this.tweens.length - 1; i >= 0; i--) {
      const tw = this.tweens[i]
      const k = Math.min(1, (now - tw.t0) / tw.dur)
      tw.step(k); active = true
      if (k >= 1) { this.tweens.splice(i, 1); tw.done?.() }
    }
    for (let i = frozen ? -1 : this.shards.length - 1; i >= 0; i--) {
      const s = this.shards[i]
      const age = now - s.born, dt = 1 / 60
      s.v.y -= 9 * dt
      s.m.position.addScaledVector(s.v, dt)
      s.m.rotation.x += s.w.x * dt; s.m.rotation.y += s.w.y * dt; s.m.rotation.z += s.w.z * dt
      if (s.m.position.y < 0.05) { s.m.position.y = 0.05; s.v.y *= -0.3; s.v.x *= 0.7; s.v.z *= 0.7 }
      const k = age / s.life
      if (k > 0.6) s.m.scale.multiplyScalar(0.94)
      active = true
      if (k >= 1) { this.fx.remove(s.m); this.shards.splice(i, 1) }
    }
    if (this.cine) { this.renderCine(now); this.dirty = true; return }
    if (active || this.dirty) { this.renderer.render(this.scene, this.camera); this.dirty = active }
  }

  dispose() {
    this.disposed = true
    this.renderer.setAnimationLoop(null)
    this.canvas.removeEventListener('pointerdown', this.pointer)
    this.ro.disconnect()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }
}
