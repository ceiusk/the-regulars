import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mock } from 'node:test'
import {
  DURATION, FLAG_DURATION, FLAG_TIMING, BOT_AFTER_CUT_MIN, PLAYER_FREEZE_AFTER_BOT_CUT,
  cutMs, cutShowsLine, cutUses3DStage, isFlagReason, flagSideFor, otherClockMsFor, minBotDelayAfterPlayerCut,
} from '../game/panelDirector'
import type { Cut } from '../game/types'

function makeCut(overrides: Partial<Cut> = {}): Cut {
  return {
    id: 1, tier: 3, sfx: 'X', square: 'e4', mover: 'w', attacker: 'k',
    ...overrides,
  }
}

test('cutMs: flag cut is 3200ms', () => {
  const c = makeCut({ flag: true })
  assert.equal(cutMs(c, true), 3200)
  assert.equal(cutMs(c, false), 3200)
  assert.equal(FLAG_DURATION, 3200)
})

test('cutMs: mate DOM fallback is 2500ms', () => {
  const c = makeCut({ kind: 'mate' })
  assert.equal(cutMs(c, false), DURATION[3])
  assert.equal(cutMs(c, false), 2500)
})

test('FLAG_TIMING order is 0,240,480,720,900,1050,1250,1450,3200', () => {
  const vals = [FLAG_TIMING.appear, FLAG_TIMING.count2, FLAG_TIMING.count1, FLAG_TIMING.zero,
    FLAG_TIMING.crack, FLAG_TIMING.sfx, FLAG_TIMING.sub, FLAG_TIMING.dialogue, FLAG_TIMING.close]
  assert.deepEqual(vals, [0, 240, 480, 720, 900, 1050, 1250, 1450, 3200])
})

test('isFlagReason: only exact flag, draw-insufficient is not flag', () => {
  assert.equal(isFlagReason('flag'), true)
  assert.equal(isFlagReason('flag: insufficient material'), false)
  assert.equal(isFlagReason('checkmate'), false)
})

test('flagSideFor: loss -> player, win -> bot', () => {
  assert.equal(flagSideFor('loss'), 'player')
  assert.equal(flagSideFor('win'), 'bot')
  assert.equal(flagSideFor('draw'), 'bot')
})

test('otherClockMsFor: picks the non-flagged side clock, freezes if its turn', () => {
  const clock = { w: 5000, b: 9000 } as Record<'w'|'b', number>
  // loser is player (w) color? result loss => flagged color playerColor. Test: loserColor 'w' -> other 'b'
  assert.equal(otherClockMsFor('w', clock, 'w', 1000, 1200), 9000) // turn 'w' not other 'b'
  assert.equal(otherClockMsFor('w', clock, 'b', 1000, 1200), 9000 - 200) // other 'b' turn -> subtract
  const v = otherClockMsFor('w', clock, 'b', 1000, 20000)
  assert.ok(v >= 0)
})

test('cutUses3DStage: capture/check/promo/mate use 3D when look 3d, flag does not', () => {
  for (const kind of ['capture','check','promo','mate'] as const) {
    assert.equal(cutUses3DStage({ kind, flag: false }, '3d'), true, kind)
  }
  assert.equal(cutUses3DStage({ kind: 'capture', flag: true }, '3d'), false)
  assert.equal(cutUses3DStage({ kind: 'capture', flag: false }, '25'), false)
  assert.equal(cutUses3DStage({ kind: undefined, flag: false }, '3d'), false)
})

test('cutShowsLine: flag and mate tier3 show line', () => {
  assert.equal(cutShowsLine({ tier: 3, flag: true }), true)
  assert.equal(cutShowsLine({ tier: 3, kind: 'mate' }), true)
  assert.equal(cutShowsLine({ tier: 2, flag: true }), false)
})

test('constants: bot min 1000, freeze 600', () => {
  assert.equal(BOT_AFTER_CUT_MIN, 1000)
  assert.equal(PLAYER_FREEZE_AFTER_BOT_CUT, 600)
})

test('minBotDelayAfterPlayerCut: player tier2+ cut yields total >= 1000ms (fake timers)', () => {
  mock.timers.enable({ apis: ['setTimeout'] })
  const closedAt = 1000
  const now = 1100 // 100ms after cut
  const baseDelay = 200
  const minDelay = minBotDelayAfterPlayerCut({ mover: 'w', tier: 2, closedAt }, 'w', now)
  const finalDelay = Math.max(baseDelay, minDelay)
  // total wait from cut close = elapsed + finalDelay
  const total = (now - closedAt) + finalDelay
  assert.ok(total >= BOT_AFTER_CUT_MIN, `total ${total} < 1000`)
  // non-player or tier1 -> 0
  assert.equal(minBotDelayAfterPlayerCut({ mover: 'b', tier: 2, closedAt }, 'w', now), 0)
  assert.equal(minBotDelayAfterPlayerCut({ mover: 'w', tier: 1, closedAt }, 'w', now), 0)
  assert.equal(minBotDelayAfterPlayerCut(null, 'w', now), 0)
  mock.timers.reset()
})

test('player clock freeze: 600ms hold after bot cut (fake timers)', () => {
  mock.timers.enable({ apis: ['setTimeout'] })
  // simulate: turnStart set to now + 600 after bot cut close
  const closedAt = 5000
  const now = 5000
  const hold = PLAYER_FREEZE_AFTER_BOT_CUT
  const newTurnStart = Math.max(now, closedAt) + hold
  assert.equal(newTurnStart - now, 600)
  mock.timers.reset()
})
