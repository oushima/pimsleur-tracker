export const marks = ['missed', 'correct'] as const
export type Mark = (typeof marks)[number]
export const shortcuts = {
  missed: ['1', 'b', 'ArrowLeft', 'n', ',', 'Backspace'],
  correct: ['2', 'g', 'ArrowRight', 'y', '.', 'Enter'],
}
export const goal = 0.8
export interface Answer {
  mark: Mark
  seconds: number | null
}
export interface Lesson {
  answers: Answer[]
  started: number | null
  accumulated: number
}
export interface Result {
  date: number
  duration: number
  correct: number
  total: number
  misses: (number | null)[]
}

export function emptyLesson(): Lesson {
  return { answers: [], started: null, accumulated: 0 }
}

export function elapsed(lesson: Lesson, now: number) {
  return lesson.accumulated + (lesson.started === null ? 0 : Math.max(0, now - lesson.started))
}

export function record(lesson: Lesson, mark: Mark, now: number) {
  lesson.started ??= now
  lesson.answers.push({ mark, seconds: Math.floor(elapsed(lesson, now) / 1000) })
}

export function undo(lesson: Lesson) {
  const answer = lesson.answers.pop()
  if (!lesson.answers.length) Object.assign(lesson, emptyLesson())
  return answer
}

export function togglePause(lesson: Lesson, now: number) {
  if (!lesson.answers.length) return
  if (lesson.started === null) lesson.started = now
  else {
    lesson.accumulated = elapsed(lesson, now)
    lesson.started = null
  }
}

export function accuracy(correct: number, total: number) {
  return total ? correct / total : 0
}

export function finish(lesson: Lesson, now: number): Result {
  const misses = lesson.answers.filter((a) => a.mark === 'missed').map((a) => a.seconds)
  const total = lesson.answers.length
  return {
    date: now,
    duration: Math.floor(elapsed(lesson, now) / 1000),
    correct: total - misses.length,
    total,
    misses,
  }
}

export function keyMark(key: string, disabled: readonly string[]) {
  const normalized = key.length === 1 ? key.toLowerCase() : key
  return disabled.includes(normalized)
    ? undefined
    : marks.find((mark) => shortcuts[mark].includes(normalized))
}

// KEEP: Done used to leave the stack behind. Only the counted suffix belongs to
// this lesson. See the legacy reset case in lesson.test.ts.
export function legacyLesson(storage: Pick<Storage, 'getItem'>): Lesson {
  const lesson = emptyLesson()
  const good = Number(storage.getItem('correctCount'))
  const bad = Number(storage.getItem('wrongCount'))
  if (!good && !bad) return lesson
  const raw: unknown = JSON.parse(storage.getItem('actionStack') ?? '[]')
  if (
    !Array.isArray(raw) ||
    ![good, bad].every((n) => Number.isSafeInteger(n) && n >= 0) ||
    good + bad > raw.length
  )
    throw Error()
  const current: unknown[] = raw.slice(-(good + bad))
  if (
    current.filter((a) => a === 'correct').length !== good ||
    current.filter((a) => a === 'wrong').length !== bad
  )
    throw Error()
  lesson.answers = current.map((action) => ({
    mark: action === 'correct' ? 'correct' : 'missed',
    seconds: null,
  }))
  return lesson
}
