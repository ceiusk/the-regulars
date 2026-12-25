// Layout test for the impact words: plays every attack (both variants) in both languages and asserts that the word's box stays inside the frame.
// Needs `vite preview` on :4173 and playwright (not a project dependency). Usage: node scripts/test-cut-words.cjs [width height]
const { chromium } = require('playwright')
const W = +process.argv[2] || 390, H = +process.argv[3] || 720
const CASES = [ // white attacker takes a queen, one per piece
  ['n', '1. Nc3 e5 2. Nf3 Qh4', 'f3', 'h4'], ['r', '1. a3 c5 2. Nf3 Qc7 3. g4 Qxh2 4. g5 Qh5', 'h1', 'h5'], ['b', '1. d4 e6 2. Nf3 Qg5', 'c1', 'g5'],
  ['p', '1. a4 c6 2. a5 Qb6', 'a5', 'b6'], ['q', '1. a4 c5 2. h3 f6 3. Nc3 h5 4. Nd5 Qb6 5. c4 h4 6. g4 Qb3', 'd1', 'b3'], ['k', '1. a3 e5 2. c3 Qh4 3. Nf3 Qxf2+', 'e1', 'f2'],
]
const st = { captures: 0, sacrifices: 0, longestThinkMs: 0, totalThinkMs: 0, playerMoves: 0, pawnMoves: 0, queenTradePly: null, endgamePly: null, lostQueen: false, queenSacByPlayer: false, evalLoss: 0, evalLossMoves: 0, timeLeftMs: null, pieceMoves: {}, playerCaptures: 0, playerSacs: 0 }
;(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] })
  let bad = 0, runs = 0
  for (const lang of ['en', 'vi']) for (const variant of [0, 1]) for (const [piece, pgn, from, to] of CASES) {
    if (process.env.ONLY && !process.env.ONLY.split(',').includes(`${lang} ${piece} v${variant}`)) continue
    const ctx = await b.newContext({ viewport: { width: W, height: H }, isMobile: true, hasTouch: true })
    await ctx.addInitScript(({ pgn, lang, variant, st }) => {
      window.__cutVariant = variant
      if (localStorage.getItem('seeded')) return
      localStorage.setItem('seeded', '1'); localStorage.setItem('panelmate.lang', lang)
      localStorage.setItem('panelmate.settings', JSON.stringify({ sound: false, haptics: false, intensity: 'full', dialogue: true, board3d: true, boardStyle: '25' }))
      localStorage.setItem('panelmate.game', JSON.stringify({ botId: 'intern', mode: 'normal', pc: 'w', pgn, clock: { w: 6e5, b: 6e5 }, recs: [], stats: st, turningIdx: -1, endgame: false, lastCapturePly: -99, playerThinks: [], hp: 5, mirror: null }))
    }, { pgn, lang, variant, st })
    const p = await ctx.newPage()
    await p.clock.install({ time: 0 }); await p.clock.pauseAt(50)
    await p.goto('http://localhost:4173/'); await p.clock.runFor(2500)
    const tap = async (sq) => { const xy = await p.evaluate((sq) => { const r = document.querySelector(`.board-wrap polygon[data-sq="${sq}"]`).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2 - 20] }, sq); await p.mouse.click(xy[0], xy[1]) }
    await tap(from); await p.clock.runFor(300); await tap(to)
    let seen = 0, worst = 0
    await p.evaluate(() => { window.__cutWordBox = null }) // the unseen rehearsal also draws a word: forget it
    let gone = 0
    for (let i = 0; i < 260 && gone < 12; i++) {
      await p.clock.runFor(33)
      const box = await p.evaluate(() => { const v = window.__cutWordBox; window.__cutWordBox = null; return v || null })
      if (seen && !box) gone++
      if (box) { seen++; worst = Math.max(worst, -1 - box[0], box[1] - 1, -1 - box[2], box[3] - 1) }
    }
    runs++
    const ok = seen > 0 && worst <= 0.0001
    if (!ok) bad++
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${W}x${H} ${lang} ${piece} v${variant}: ${seen} frames, overshoot ${worst.toFixed(3)}`)
    await ctx.close()
  }
  await b.close()
  console.log(`${runs - bad}/${runs} passed at ${W}x${H}`)
  process.exit(bad ? 1 : 0)
})()
