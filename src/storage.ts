import { emptyLesson, legacyLesson, marks, type Lesson, type Result } from './lesson.ts'
import { languages, type Choice } from './locale.ts'

export interface Preferences {
  language: Choice
  dark: boolean
  sound: boolean
  volume: number
  vibration: boolean
  lock: boolean
  disabled: string[]
}
export interface Progress {
  lesson: Lesson
  history: Result[]
}

export const keys = {
  progress: 'pimsleur.progress.v1',
  history: 'pimsleur.history.v1',
  settings: 'pimsleur.settings.v1',
}

function natural(n: unknown): n is number {
  return typeof n === 'number' && Number.isSafeInteger(n) && n >= 0
}

function timestamp(n: unknown) {
  return n === null || natural(n)
}

export function readProgress(storage: Pick<Storage, 'getItem'>): Lesson {
  const value = storage.getItem(keys.progress)
  if (value === null) return legacyLesson(storage)
  const lesson: Lesson = JSON.parse(value)
  if (
    !timestamp(lesson.started) ||
    !natural(lesson.accumulated) ||
    !Array.isArray(lesson.answers) ||
    !lesson.answers.every((a) => marks.includes(a.mark) && timestamp(a.seconds))
  )
    throw Error()
  return lesson
}

function readHistory(storage: Storage): Result[] {
  const history: Result[] = JSON.parse(storage.getItem(keys.history) ?? '[]')
  if (
    !Array.isArray(history) ||
    !history.every(
      (item) =>
        natural(item.date) &&
        item.date <= 8.64e15 &&
        natural(item.duration) &&
        natural(item.total) &&
        natural(item.correct) &&
        Array.isArray(item.misses) &&
        item.correct + item.misses.length === item.total &&
        item.misses.every(timestamp),
    )
  )
    throw Error()
  return history
}

export function readSettings(storage: Storage, base: Preferences): Preferences {
  const value = storage.getItem(keys.settings)
  if (value === null)
    return {
      ...base,
      dark: storage.getItem('isDarkMode') === 'true',
      lock: storage.getItem('lockScroll') === 'true',
    }
  const prefs: Preferences = JSON.parse(value)
  if (
    typeof prefs.language !== 'string' ||
    (prefs.language !== 'auto' && !Object.hasOwn(languages, prefs.language)) ||
    ![prefs.dark, prefs.sound, prefs.vibration, prefs.lock].every((v) => typeof v === 'boolean') ||
    !natural(prefs.volume) ||
    prefs.volume > 100 ||
    !Array.isArray(prefs.disabled) ||
    !prefs.disabled.every((key) => typeof key === 'string')
  )
    throw Error()
  return prefs
}

export function load() {
  const progress: Progress = { lesson: emptyLesson(), history: [] }
  let settings: Preferences = {
    language: 'auto',
    dark: false,
    sound: matchMedia('(pointer: fine)').matches,
    volume: 5,
    vibration: false,
    lock: false,
    disabled: [],
  }
  const failed = new Set<string>()
  try {
    progress.lesson = readProgress(localStorage)
  } catch {
    failed.add(keys.progress)
  }
  try {
    progress.history = readHistory(localStorage)
  } catch {
    failed.add(keys.history)
  }
  try {
    settings = readSettings(localStorage, settings)
  } catch {
    failed.add(keys.settings)
  }
  return { progress, settings, failed }
}
