import { computed, onUnmounted, reactive, ref, watch, watchEffect, toRaw } from 'vue'
import { detect, formats } from './locale.ts'
import {
  accuracy,
  elapsed,
  emptyLesson,
  finish,
  record,
  togglePause,
  undo,
  type Mark,
  type Result,
} from './lesson.ts'
import { keys, load } from './storage.ts'
import { messages } from './messages.ts'
// KEEP: Edge cancelled separate sound requests on reload. Both cues must work
// after the page loads without another request (the offline sound test).
import hit from '../assets/audio/positive-2.mp3?inline'
import miss from '../assets/audio/negative-2.mp3?inline'

export function useTracker() {
  const initial = load()
  const prefs = reactive(initial.settings)
  const state = reactive(initial.progress)
  const storageError = ref(initial.failed.size > 0)
  const audioError = ref(false)
  const browser = ref(detect(navigator.languages))
  const locale = computed(() => (prefs.language === 'auto' ? browser.value : prefs.language))
  const text = computed(() => messages[locale.value])
  const fmt = computed(() => formats(locale.value))
  function languageChanged() {
    browser.value = detect(navigator.languages)
  }
  window.addEventListener('languagechange', languageChanged)
  watchEffect(() => {
    document.documentElement.lang = locale.value
    document.documentElement.dataset.theme = prefs.dark ? 'night' : 'light'
    document.documentElement.classList.toggle('locked', prefs.lock)
    document.title = text.value.title
  })

  const total = computed(() => state.lesson.answers.length)
  const correct = ref(state.lesson.answers.reduce((n, a) => n + Number(a.mark === 'correct'), 0))
  const score = computed(() => accuracy(correct.value, total.value))
  const paused = computed(() => total.value > 0 && state.lesson.started === null)
  const now = ref(Date.now())
  const seconds = computed(() => Math.floor(elapsed(state.lesson, now.value) / 1000))
  function tick() {
    now.value = Date.now()
  }
  watch(
    () => state.lesson.started,
    (start, _, cleanup) => {
      if (start !== null) {
        const timer = setInterval(tick, 1000)
        cleanup(() => clearInterval(timer))
      }
    },
    { immediate: true },
  )

  // Queue a single snapshot after each interaction. Never overwrite unreadable data.
  const pending = new Map<string, unknown>()
  let task: number | undefined
  function flush() {
    window.clearTimeout(task)
    task = undefined
    for (const [key, value] of pending) {
      try {
        localStorage.setItem(key, JSON.stringify(toRaw(value)))
      } catch {
        storageError.value = true
      }
    }
    pending.clear()
  }
  function save(key: string, value: unknown) {
    if (initial.failed.has(key)) return
    pending.set(key, value)
    task ??= window.setTimeout(flush, 0)
  }
  watch(prefs, () => save(keys.settings, prefs))
  window.addEventListener('pagehide', flush)
  onUnmounted(() => {
    flush()
    window.removeEventListener('pagehide', flush)
    window.removeEventListener('languagechange', languageChanged)
  })

  const supportsVibration = typeof navigator.vibrate === 'function'
  const sounds: Partial<Record<Mark, HTMLAudioElement>> = {}
  function feedback(mark: Mark) {
    if (prefs.vibration && supportsVibration)
      navigator.vibrate(mark === 'correct' ? [50, 30, 50] : [100, 50, 100])
    if (!prefs.sound || !prefs.volume) return
    const audio = (sounds[mark] ??= new Audio(mark === 'correct' ? hit : miss))
    audio.volume = prefs.volume / 100
    audio.currentTime = 0
    void audio.play().catch((error: unknown) => {
      if (error instanceof DOMException && error.name === 'AbortError') return
      prefs.sound = false
      audioError.value = true
    })
  }
  watch(
    () => prefs.sound,
    (enabled) => {
      if (enabled) audioError.value = false
    },
  )
  // KEEP: the original 500 ms per side protects a long tap without blocking
  // a correction on the opposite side. Guarded by the cooldown browser test.
  const last: Partial<Record<Mark, number>> = {}
  function markAnswer(mark: Mark) {
    const time = performance.now()
    if (time - (last[mark] ?? -Infinity) < 500) return
    last[mark] = time
    tick()
    record(state.lesson, mark, now.value)
    if (mark === 'correct') correct.value++
    save(keys.progress, state.lesson)
    feedback(mark)
  }
  function revert() {
    const previous = undo(state.lesson)
    if (!previous) return
    if (previous.mark === 'correct') correct.value--
    delete last[previous.mark]
    save(keys.progress, state.lesson)
  }
  function pause() {
    tick()
    togglePause(state.lesson, now.value)
    save(keys.progress, state.lesson)
  }
  function summary() {
    return finish(state.lesson, Date.now())
  }
  function complete(result: Result) {
    state.history.unshift(result)
    save(keys.history, state.history)
    state.lesson = emptyLesson()
    correct.value = 0
    delete last.correct
    delete last.missed
    save(keys.progress, state.lesson)
  }
  function clearHistory() {
    state.history = []
    save(keys.history, state.history)
  }
  return {
    prefs,
    state,
    text,
    fmt,
    locale,
    score,
    paused,
    total,
    correct,
    seconds,
    storageError,
    audioError,
    supportsVibration,
    markAnswer,
    revert,
    pause,
    summary,
    complete,
    clearHistory,
  }
}
