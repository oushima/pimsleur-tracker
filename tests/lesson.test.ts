import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  emptyLesson,
  record,
  elapsed,
  togglePause,
  finish,
  goal,
  accuracy,
  undo,
  legacyLesson,
  keyMark,
  marks,
  shortcuts,
} from '../src/lesson.ts'
import { detect, formats } from '../src/locale.ts'
import { readProgress } from '../src/storage.ts'

test('the first answer starts the clock, pauses are excluded, undo resets at zero', () => {
  const lesson = emptyLesson()
  togglePause(lesson, 1000)
  assert.equal(elapsed(lesson, 1100), 0)
  record(lesson, 'correct', 1100)
  togglePause(lesson, 2600)
  assert.equal(elapsed(lesson, 20000), 1500)
  togglePause(lesson, 20000)
  record(lesson, 'missed', 21700)
  assert.deepEqual(finish(lesson, 22200), {
    date: 22200,
    total: 2,
    correct: 1,
    duration: 3,
    misses: [3],
  })
  assert.equal(undo(lesson)?.mark, 'missed')
  assert.equal(undo(lesson)?.mark, 'correct')
  assert.equal(undo(lesson), undefined)
  assert.deepEqual(lesson, emptyLesson())
})

test('only an exact or better score passes the 80% target', () => {
  assert.equal(accuracy(0, 0), 0)
  assert.equal(accuracy(4, 5), goal)
  assert.ok(accuracy(799, 1000) < goal)
  assert.equal(formats('en-US').percent(accuracy(799, 1000)), '79.9%')
  assert.equal(formats('nl').percent(accuracy(2, 3)), '66,6%')
  assert.equal(formats('ja').clock(3661), '01:01:01')
  assert.equal(formats('nl').clock(null), '—')
})

test('all shortcuts can be turned off and letters are case insensitive', () => {
  for (const mark of marks)
    for (const key of shortcuts[mark]) {
      assert.equal(keyMark(key, []), mark)
      assert.equal(keyMark(key, [key]), undefined)
    }
  assert.equal(keyMark('G', []), 'correct')
  assert.equal(keyMark('B', []), 'missed')
  assert.equal(keyMark('x', []), undefined)
})

test('browser language preferences are ordered and unsupported locales use US English', () => {
  assert.equal(detect(['fr-FR', 'nl-BE', 'ja-JP']), 'nl')
  assert.equal(detect(['ja-JP', 'nl']), 'ja')
  assert.equal(detect(['en-GB', 'nl-NL']), 'en-US')
  assert.equal(detect(['fr', 'de']), 'en-US')
  assert.equal(detect([]), 'en-US')
})

test('legacy reset drops stale actions and never invents elapsed times', () => {
  const data: Record<string, string> = { actionStack: '["wrong","correct","wrong"]' }
  const storage = { getItem: (key: string) => data[key] ?? null }
  assert.deepEqual(legacyLesson(storage), emptyLesson())
  data.correctCount = '1'
  data.wrongCount = '1'
  assert.deepEqual(legacyLesson(storage).answers, [
    { mark: 'correct', seconds: null },
    { mark: 'missed', seconds: null },
  ])
  data.wrongCount = '8'
  assert.throws(() => legacyLesson(storage))
})

test('reject invalid progress before rendering', () => {
  for (const value of [
    '{}',
    '{',
    JSON.stringify({
      ...emptyLesson(),
      answers: [{ mark: 'bad', seconds: -10 }],
    }),
  ]) {
    assert.throws(() => readProgress({ getItem: () => value }))
  }
})
