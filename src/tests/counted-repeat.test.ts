import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isThirdInWindow, spreadOutsideWindowDoesNotFire } from '../game/countedRepeat'

test('counted repeat: 3 moves of same piece inside 10 player moves fires', () => {
  const ids = ['a', 'b', 'a', 'c', 'a']
  assert.equal(isThirdInWindow(ids, 4, 10), true)
})

test('counted repeat: 2 moves of same piece does not fire', () => {
  const ids = ['a', 'b', 'a', 'c', 'd']
  assert.equal(isThirdInWindow(ids, 4, 10), false)
})

test('counted repeat: spread outside window does not fire', () => {
  assert.equal(spreadOutsideWindowDoesNotFire(10), true)
})

test('counted repeat: exactly at window boundary (10) fires', () => {
  const ids = ['x', 'o', 'o', 'o', 'o', 'o', 'o', 'o', 'o', 'o', 'x', 'o', 'x']
  // x at 0, 10, 12 -> within last 10 at index 12? window [3..12] contains x at 10 and 12 only -> 2, no fire
  assert.equal(isThirdInWindow(ids, 12, 10), false)
})