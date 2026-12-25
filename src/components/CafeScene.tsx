import { useEffect, useRef, useState } from 'react'

const BASE = import.meta.env.BASE_URL
const IW = 1184, IH = 2096
// small spots in the picture (px in the source art) where a loose leaf lies or hangs: [x, y, radius, phase]
const LEAVES: [number, number, number, number][] = [
  [207, 565, 34, 0], [100, 470, 30, 1.7], [362, 272, 16, 3.1], [228, 808, 18, 4.4], [975, 890, 26, 2.2],
  [1128, 1597, 20, 5.1], [326, 1686, 20, 0.9], [205, 1660, 18, 3.6], [173, 1652, 16, 5.8], [780, 1882, 22, 1.2], [893, 1980, 22, 4.0],
]
const VS = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}'
const FS = `precision mediump float;
varying vec2 v;uniform sampler2D img,msk;uniform sampler2D dep;uniform float t,amp,zoom;uniform vec2 sc,off,tilt,zc;uniform vec3 lf[${LEAVES.length}];uniform float ph[${LEAVES.length}];
void main(){
  vec2 u=vec2(v.x,1.-v.y)*sc+off;           // source uv (cover-fit)
  u=zc+(u-zc)/zoom;                         // push-in through the door
  vec2 px=u*vec2(${IW}.,${IH}.);
  vec3 m=texture2D(msk,u).rgb;              // r: tree leaves, g: leaf shadows on the wall, b: plants
  // gusts pass through, with lulls between them
  float G=.18+.82*pow(max(0.,sin(t*.9-px.x*.0022)),1.5);
  float s1=sin(t*1.5-px.x*.004-px.y*.002)*G+.35*sin(t*3.1-px.y*.005)*G;
  // whole branches swing from the trunk (a turn about a point off the top-left corner) ...
  vec2 pv=vec2(-120.,-60.),r0=px-pv;
  vec2 dT=vec2(-r0.y,r0.x)*.070*s1;
  // ... while single leaves flutter on top of that
  vec2 fl=vec2(sin(t*3.3+px.x*.05+px.y*.03),sin(t*2.7+px.y*.045-px.x*.025))*9.*G;
  vec2 d=(dT+fl)*m.r+dT*.6*m.g;
  // plants lean from the pot
  vec2 pb=px.x<450.?vec2(215.,1330.):px.x<760.?vec2(655.,1515.):vec2(850.,1680.);
  float s2=sin(t*1.9+pb.x*.01)*G+.4*sin(t*3.7+pb.x)*G;
  vec2 r1=px-pb;
  d+=(vec2(-r1.y,r1.x)*.085*s2+vec2(sin(t*3.9+px.y*.06),sin(t*3.1+px.x*.05))*5.*G)*m.b;
  vec3 q=texture2D(dep,u).rgb;              // r: hanging sign, g: lit interior, b: depth (far .1 .. near 1)
  // the hanging sign swings from its bracket
  float sw=.05*sin(t*1.3+1.)*(.35+.65*G)+.015*sin(t*3.1);
  d+=vec2(-(px.y-338.),px.x-392.)*sw*q.r;
  // parallax: near things shift more than far ones
  d+=(q.b-.5)*2.*tilt*8.;
  for(int i=0;i<${LEAVES.length};i++){      // loose leaves flutter on the spot
    vec2 r=px-lf[i].xy;float k=1.-smoothstep(lf[i].z*.4,lf[i].z,length(r));
    float s=sin(t*1.6+ph[i])*sin(t*.53+ph[i]*2.);
    float th=.2*s*(.4+.6*G)*amp;
    d+=k*(vec2(-r.y,r.x)*th+vec2(9.*s,4.*sin(t*1.1+ph[i]))*(.4+.6*G));
  }
  vec3 c=texture2D(img,clamp(u-d/vec2(${IW}.,${IH}.),0.,1.)).rgb;
  // light is the only colour besides the red sign: warm glass, warm lamps
  float fw=.9+.1*sin(t*.8);
  c*=mix(vec3(1.),vec3(1.28,1.03,.66),q.g*.9*fw);
  vec2 l1=px-vec2(667.,735.),l2=px-vec2(252.,368.);
  float lg=exp(-dot(l1,l1)/20000.)*fw+.8*exp(-dot(l2,l2)/9000.)*(.85+.15*sin(t*1.1));
  c*=mix(vec3(1.),vec3(1.2,.92,.58),clamp(lg,0.,1.)*.85);
  gl_FragColor=vec4(c,1.);
}`

// sprites cut from the picture's own falling leaves, drifting down past the tree
const FALL = [
  { img: 'leafA', x: 9, dur: 17, delay: -2, sz: 26, dx: 70 },
  { img: 'leafD', x: 24, dur: 21, delay: -11, sz: 22, dx: 90 },
  { img: 'leafA', x: 3, dur: 25, delay: -17, sz: 20, dx: 110 },
]

export function CafeScene({ enterRef }: { enterRef?: React.MutableRefObject<(() => Promise<void>) | null> }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [ok, setOk] = useState(true)
  const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

  useEffect(() => {
    const cv = ref.current!
    const gl = cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' })
    if (!gl) { setOk(false); return }
    const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn('cafe shader', gl.getShaderInfoLog(s)); return s }
    const pr = gl.createProgram()!
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr)
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { console.warn('cafe shader', gl.getProgramInfoLog(pr)); setOk(false); return }
    gl.useProgram(pr)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
    const U = (n: string) => gl.getUniformLocation(pr, n)
    const tex = (unit: number, im: HTMLImageElement) => {
      const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    }
    gl.uniform1i(U('img'), 0); gl.uniform1i(U('msk'), 1); gl.uniform1i(U('dep'), 2)
    gl.uniform2f(U('zc'), 700 / IW, 1250 / IH); gl.uniform1f(U('zoom'), 1.04); gl.uniform2f(U('tilt'), 0, 0)
    gl.uniform3fv(U('lf'), LEAVES.flatMap(([x, y, r]) => [x, y, r])); gl.uniform1fv(U('ph'), LEAVES.map((l) => l[3]))
    gl.uniform1f(U('amp'), 1)

    let raf = 0, alive = true, last = 0, loaded = 0, t0 = performance.now()
    let tgt = [0, 0], cur = [0, 0], touched = -1e9, zs = -1, zres: (() => void) | null = null
    const onMove = (e: PointerEvent) => { tgt = [Math.max(-1, Math.min(1, (e.clientX / innerWidth - .5) * 2.4)), Math.max(-1, Math.min(1, (e.clientY / innerHeight - .5) * 2.4))]; touched = performance.now() }
    addEventListener('pointermove', onMove)
    if (enterRef) enterRef.current = () => new Promise<void>((res) => { if (still || loaded < 3) { res(); return } zs = performance.now(); zres = res; cancelAnimationFrame(raf); raf = requestAnimationFrame(loop) })
    const size = () => {
      const r = cv.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2)
      cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr)
      gl.viewport(0, 0, cv.width, cv.height)
      // cover fit, anchored to the top so the sign always stays in view
      const ca = r.width / r.height, ia = IW / IH
      const sx = ca > ia ? 1 : ca / ia, sy = ca > ia ? ia / ca : 1
      gl.uniform2f(U('sc'), sx, sy); gl.uniform2f(U('off'), (1 - sx) / 2, (1 - sy) * 0.18)
    }
    const draw = (now: number) => {
      const t = (now - t0) / 1000 - 1
      if (now - touched > 2500) tgt = [.7 * Math.sin(t * .23), .45 * Math.sin(t * .31 + 1)] // idle: slow drift
      cur = [cur[0] + (tgt[0] - cur[0]) * .06, cur[1] + (tgt[1] - cur[1]) * .06]
      gl.uniform2f(U('tilt'), cur[0], cur[1])
      if (zs >= 0) {
        const k = Math.min(1, (now - zs) / 1000)
        gl.uniform1f(U('zoom'), 1.04 + 1.7 * k * k * k)
        if (k >= 1 && zres) { const r = zres; zres = null; r() }
      }
      gl.uniform1f(U('t'), t); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    }
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      if (now - last < 33) return // ~30fps is plenty for slow wind and saves battery
      last = now; draw(now)
    }
    const start = () => {
      size(); draw(performance.now())
      if (!still && alive && !document.hidden) raf = requestAnimationFrame(loop)
    }
    const load = (src: string, unit: number) => { const im = new Image(); im.onload = () => { tex(unit, im); if (++loaded === 3) start() }; im.src = src }
    load(`${BASE}assets/menu/cafe_front.webp`, 0); load(`${BASE}assets/menu/mask.png`, 1); load(`${BASE}assets/menu/depth.png`, 2)
    const vis = () => { cancelAnimationFrame(raf); if (!document.hidden && !still && loaded === 3) raf = requestAnimationFrame(loop) }
    const rs = () => { if (loaded === 3) { size(); draw(performance.now()) } }
    document.addEventListener('visibilitychange', vis); addEventListener('resize', rs)
    return () => { alive = false; cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', vis); removeEventListener('resize', rs); removeEventListener('pointermove', onMove) }
  }, [still])

  return (
    <div className="scene">
      {ok ? <canvas ref={ref} className="scene-cv" /> : <img className="scene-cv" src={`${BASE}assets/menu/cafe_front.webp`} alt="" />}
      {!still && <div className="falling" aria-hidden>{FALL.map((f, i) => <img key={i} src={`${BASE}assets/menu/${f.img}.png`} style={{ left: `${f.x}%`, width: f.sz, animationDuration: `${f.dur}s`, animationDelay: `${f.delay}s`, ['--dx' as string]: `${f.dx}px` }} alt="" />)}</div>}
    </div>
  )
}
