// Re-bakes public/spr/*.png from the 3D pieces. Needs a running `vite preview` on :4173 and playwright (not a project dependency).
const { chromium } = require('playwright'), fs = require('fs')
;(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] })
  const p = await (await b.newContext({ viewport: { width: 390, height: 664 } })).newPage()
  await p.addInitScript(() => localStorage.setItem('panelmate.settings', JSON.stringify({ board3d: true, boardStyle: '3d', sound: false })))
  await p.goto('http://localhost:4173/'); await p.waitForTimeout(1500)
  await p.evaluate(() => localStorage.setItem('panelmate.game', JSON.stringify({ botId: 'intern', mode: 'normal', pc: 'w', pgn: '', clock: { w: 6e5, b: 6e5 }, recs: [], stats: {}, hp: 5 })))
  await p.reload(); await p.waitForTimeout(3500)
  const out = await p.evaluate(() => { const s = window.__pmScene; return s ? ['p', 'n', 'b', 'r', 'q', 'k'].flatMap((t) => ['w', 'b'].map((c) => [c + t, s.sprite(t, c, 280, 582)])) : null })
  if (!out) throw new Error('no 3D scene')
  for (const [n, u] of out) fs.writeFileSync(`${process.env.OUT || 'public/spr'}/${n}.png`, Buffer.from(u.split(',')[1], 'base64'))
  await b.close(); console.log('baked', out.length)
})()
