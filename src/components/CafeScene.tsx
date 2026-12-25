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
varying vec2 v;uniform sampler2D img,msk;uniform float t,amp;uniform vec2 sc,off;uniform vec3 lf[${LEAVES.length}];uniform float ph[${LEAVES.length}];
void main(){
  vec2 u=vec2(v.x,1.-v.y)*sc+off;           // source uv (cover-fit)
  vec2 px=u*vec2(${IW}.,${IH}.);
  float w=texture2D(msk,u).r;
  float g=.65+.35*sin(t*.37);               // slow gusts
  float a=t*1.25-(px.x*.0042+px.y*.0021);   // wave travelling through the whole picture
  vec2 d=vec2(sin(a)+.45*sin(a*2.3+1.),.35*sin(a*1.7+2.))*w*g*5.5*amp;
  for(int i=0;i<${LEAVES.length};i++){      // loose leaves flutter on the spot
    vec2 r=px-lf[i].xy;float k=1.-smoothstep(lf[i].z*.4,lf[i].z,length(r));
    float s=sin(t*1.6+ph[i])*sin(t*.53+ph[i]*2.);
    float th=.22*s*g*amp;
    d+=k*(vec2(-r.y,r.x)*th+vec2(3.*s,1.5*sin(t*1.1+ph[i])));
  }
  gl_FragColor=texture2D(img,clamp(u-d/vec2(${IW}.,${IH}.),0.,1.));
}`

// sprites cut from the picture's own falling leaves, drifting down past the tree
const FALL = [
  { img: 'leafA', x: 9, dur: 17, delay: -2, sz: 26, dx: 70 },
  { img: 'leafD', x: 24, dur: 21, delay: -11, sz: 22, dx: 90 },
  { img: 'leafA', x: 3, dur: 25, delay: -17, sz: 20, dx: 110 },
]

export function CafeScene({ children }: { children?: React.ReactNode }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [ok, setOk] = useState(true)
  const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

  useEffect(() => {
    const cv = ref.current!
    const gl = cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' })
    if (!gl) { setOk(false); return }
    const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s }
    const pr = gl.createProgram()!
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr)
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { setOk(false); return }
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
    gl.uniform1i(U('img'), 0); gl.uniform1i(U('msk'), 1)
    gl.uniform3fv(U('lf'), LEAVES.flatMap(([x, y, r]) => [x, y, r])); gl.uniform1fv(U('ph'), LEAVES.map((l) => l[3]))
    gl.uniform1f(U('amp'), 1)

    let raf = 0, alive = true, last = 0, loaded = 0, t0 = performance.now()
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
      gl.uniform1f(U('t'), (now - t0) / 1000 + 3); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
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
    const load = (src: string, unit: number) => { const im = new Image(); im.onload = () => { tex(unit, im); if (++loaded === 2) start() }; im.src = src }
    load(`${BASE}assets/menu/cafe_front.webp`, 0); load(`${BASE}assets/menu/mask.png`, 1)
    const vis = () => { cancelAnimationFrame(raf); if (!document.hidden && !still && loaded === 2) raf = requestAnimationFrame(loop) }
    const rs = () => { if (loaded === 2) { size(); draw(performance.now()) } }
    document.addEventListener('visibilitychange', vis); addEventListener('resize', rs)
    return () => { alive = false; cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', vis); removeEventListener('resize', rs) }
  }, [still])

  return (
    <div className="scene">
      {ok ? <canvas ref={ref} className="scene-cv" /> : <img className="scene-cv" src={`${BASE}assets/menu/cafe_front.webp`} alt="" />}
      {!still && <div className="falling" aria-hidden>{FALL.map((f, i) => <img key={i} src={`${BASE}assets/menu/${f.img}.png`} style={{ left: `${f.x}%`, width: f.sz, animationDuration: `${f.dur}s`, animationDelay: `${f.delay}s`, ['--dx' as string]: `${f.dx}px` }} alt="" />)}</div>}
      {children}
    </div>
  )
}
