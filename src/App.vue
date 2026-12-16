<script setup lang="ts">
import { computed, ref, onUnmounted, nextTick } from 'vue'
import {
  History,
  Globe,
  ChevronDown,
  Settings,
  Timer,
  Flag,
  Pause,
  Play,
  Check,
  X,
  Undo2,
  Keyboard,
  CircleHelp,
  Volume2,
  VolumeX,
  LockOpen,
  Lock,
  Trash2,
} from '@lucide/vue'
import { accuracy, goal, keyMark, marks, shortcuts, type Result } from './lesson.ts'
import { languages } from './locale.ts'
import { useTracker } from './useTracker.ts'
import ScoreDial from './ScoreDial.vue'
import AnswerLog from './AnswerLog.vue'
import wordmark from '../assets/images/pimsleur.svg'

const {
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
} = useTracker()
type Panel = 'settings' | 'shortcuts' | 'history' | 'result' | 'help' | 'confirmClear'
const panel = ref<Panel | null>(null)
const dialog = ref<HTMLDialogElement>()
const result = ref<Result>()
const scoreKeys = ref<HTMLButtonElement[]>([])
const feedback = ref('')
const languageName = computed(() => languages[locale.value].replace(' (US)', ''))
const tallies = computed(() => ({ correct: correct.value, missed: total.value - correct.value }))
function show(view: Panel) {
  if (view === 'result') result.value = summary()
  panel.value = view
  void nextTick(() => {
    dialog.value?.showModal()
    dialog.value?.querySelector('button')?.focus()
  })
}
function close() {
  dialog.value?.close()
  panel.value = null
}
function removeHistory() {
  clearHistory()
  show('history')
}
function finished() {
  if (!result.value) return
  complete(result.value)
  close()
  void nextTick(() => scoreKeys.value[0]?.focus())
}
function toggleLock() {
  prefs.lock = !prefs.lock
  if (prefs.lock)
    void nextTick(() => document.querySelector('.board')?.scrollIntoView({ block: 'center' }))
}
function toggleKey(key: string) {
  const index = prefs.disabled.indexOf(key)
  if (index === -1) prefs.disabled.push(key)
  else prefs.disabled.splice(index, 1)
}
function setVolume(e: Event) {
  const input = e.target as HTMLInputElement
  const n = Math.max(0, Math.min(100, Math.round(Number(input.value) || 0)))
  prefs.volume = n
  input.value = String(n)
}
function onKey(e: KeyboardEvent) {
  if (
    panel.value ||
    e.repeat ||
    e.defaultPrevented ||
    e.ctrlKey ||
    e.altKey ||
    e.metaKey ||
    e.isComposing
  )
    return
  if (
    e.target instanceof HTMLElement &&
    (e.target.closest('input,select,textarea,[contenteditable]') ||
      (e.key === 'Enter' && e.target.closest('button')))
  )
    return
  const mark = keyMark(e.key, prefs.disabled)
  if (!mark) return
  e.preventDefault()
  markAnswer(mark)
  feedback.value = mark
}
function release() {
  feedback.value = ''
}
window.addEventListener('keydown', onKey)
window.addEventListener('keyup', release)
window.addEventListener('blur', release)
onUnmounted(() => {
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('keyup', release)
  window.removeEventListener('blur', release)
})
</script>
<template>
  <header class="mast">
    <div class="shell flex items-center justify-between">
      <div class="brand flex items-center gap-2.5">
        <img :src="wordmark" width="126" height="54" alt="Pimsleur" /><span>Tracker</span>
      </div>
      <div class="tools flex items-center">
        <button :aria-label="text.history" :title="text.history" @click="show('history')">
          <History aria-hidden="true" /><span class="max-sm:hidden">{{ text.history }}</span>
        </button>
        <label class="picker relative flex items-center gap-2">
          <Globe aria-hidden="true" />
          <span class="max-sm:hidden">{{ languageName }}</span><ChevronDown
            class="max-sm:hidden"
            :size="15"
            aria-hidden="true"
          />
          <select
            v-model="prefs.language"
            :aria-label="text.language"
            class="absolute inset-0 w-full opacity-0"
          >
            <option value="auto">{{ text.auto }}</option>
            <option v-for="(name, code) in languages" :key="code" :lang="code" :value="code">
              {{ name }}
            </option>
          </select>
        </label>
        <button :aria-label="text.settings" :title="text.settings" @click="show('settings')">
          <Settings aria-hidden="true" />
        </button>
      </div>
    </div>
  </header>
  <svg class="backdrop" aria-hidden="true" viewBox="0 0 1440 900" preserveAspectRatio="none">
    <path d="M 1110 0 C 670 140 393 532 296 900 H1440 V0 Z" />
    <path d="M 1440 495 C1300 575 1170 690 1110 900 H1440 Z" />
  </svg>
  <main class="shell">
    <p v-if="storageError" class="alert" role="alert">{{ text.unavailable }}</p>
    <p v-if="audioError" class="alert" role="alert">{{ text.audioError }}</p>
    <div class="lesson-head flex items-center justify-between gap-2">
      <div class="lesson-name flex items-center">
        <h1>{{ text.current }}</h1>
        <div class="timer flex items-center gap-2 tabular-nums">
          <Timer aria-hidden="true" /><span role="timer" :aria-label="text.duration">{{
            fmt.clock(seconds)
          }}</span>
          <button
            v-if="total"
            class="pause"
            :class="{ active: paused }"
            :aria-label="paused ? text.resume : text.pause"
            :title="paused ? text.resume : text.pause"
            @click="pause"
          >
            <component :is="paused ? Play : Pause" :size="16" aria-hidden="true" /><span
              v-if="paused"
              class="max-sm:sr-only"
              >{{ text.paused }}</span
            >
          </button>
        </div>
      </div>
      <button class="finish" :disabled="!total" @click="show('result')">
        <Flag :size="18" aria-hidden="true" /><span class="max-sm:hidden">{{ text.finish }}</span
        ><span class="sm:hidden">{{ text.shortFinish }}</span>
      </button>
    </div>
    <div class="workspace grid">
      <section class="panel board flex flex-col" :aria-label="text.accuracy">
        <ScoreDial :value="score" :text="text" :percent="fmt.percent" />
        <p aria-live="polite" aria-atomic="true" class="sr-only">
          {{ text.answers(total, fmt.number(total)) }}, {{ text.accuracy }} {{ fmt.percent(score) }}
        </p>
        <div class="keys grid grid-cols-2 gap-4">
          <button
            v-for="(mark, index) in marks"
            :key="mark"
            ref="scoreKeys"
            class="score-key relative"
            :class="[mark, { pressed: feedback === mark }]"
            @click="markAnswer(mark)"
          >
            <span class="mark-icon"
              ><component
                :is="mark === 'correct' ? Check : X"
                :stroke-width="2.6"
                aria-hidden="true" /></span
            ><span class="mark-name">{{ text[mark] }}</span>
            <span class="values flex items-center justify-center gap-2 tabular-nums"
              >{{ fmt.number(tallies[mark]) }}
              <span>{{ fmt.percent(accuracy(tallies[mark], total)) }}</span></span
            >
            <kbd v-if="!prefs.disabled.includes(String(index + 1))" aria-hidden="true">{{
              index + 1
            }}</kbd>
          </button>
        </div>
        <div class="flex items-center justify-center gap-2">
          <button
            v-if="prefs.lock"
            :aria-label="text.lock"
            :title="text.lock"
            aria-pressed="true"
            class="link"
            @click="prefs.lock = false"
          >
            <Lock :size="18" aria-hidden="true" /></button
          ><button :disabled="!total" class="undo" @click="revert">
            <Undo2 :size="20" aria-hidden="true" />{{ text.undo }}
          </button>
        </div>
      </section>
      <AnswerLog :answers="state.lesson.answers" :text="text" :fmt="fmt" />
    </div>
    <div class="utilities flex flex-wrap items-center justify-between">
      <div class="flex">
        <button @click="show('shortcuts')">
          <Keyboard aria-hidden="true" /><span class="max-sm:sr-only">{{ text.shortcuts }}</span>
        </button>
        <button @click="show('help')"><CircleHelp aria-hidden="true" />{{ text.help }}</button>
      </div>
      <div class="flex">
        <button
          :aria-pressed="prefs.sound"
          :aria-label="text.sound"
          :title="text.sound"
          @click="prefs.sound = !prefs.sound"
        >
          <component :is="prefs.sound ? Volume2 : VolumeX" aria-hidden="true" />
        </button>
        <button
          :aria-pressed="prefs.lock"
          :aria-label="text.lock"
          :title="text.lock"
          @click="toggleLock"
        >
          <component :is="prefs.lock ? Lock : LockOpen" aria-hidden="true" />
        </button>
      </div>
    </div>
  </main>
  <dialog
    ref="dialog"
    :aria-labelledby="panel ? 'modal-title' : undefined"
    @cancel="close"
    @click.self="close"
  >
    <div v-if="panel" class="dialog-body">
      <div class="dialog-head flex items-center justify-between gap-3">
        <h2 id="modal-title">{{ text[panel] }}</h2>
        <button :aria-label="text.close" @click="close"><X aria-hidden="true" /></button>
      </div>
      <template v-if="panel === 'settings'">
        <label class="setting">{{ text.dark }}<input v-model="prefs.dark" type="checkbox" /></label>
        <label class="setting"
          >{{ text.sound }}<input v-model="prefs.sound" type="checkbox"
        /></label>
        <div v-if="prefs.sound" class="setting volume gap-2">
          <label for="volume">{{ text.volume }}</label>
          <input
            id="volume"
            :value="prefs.volume"
            type="range"
            min="0"
            max="100"
            @input="setVolume"
          />
          <input
            :value="prefs.volume"
            :aria-label="text.volume"
            type="number"
            min="0"
            max="100"
            @change="setVolume"
          />%
        </div>
        <label v-if="supportsVibration" class="setting"
          >{{ text.vibration }}<input v-model="prefs.vibration" type="checkbox"
        /></label>
        <label class="setting">{{ text.lock }}<input v-model="prefs.lock" type="checkbox" /></label>
        <button class="link" @click="show('shortcuts')">
          <Keyboard aria-hidden="true" />{{ text.shortcuts }}
        </button>
      </template>
      <template v-else-if="panel === 'shortcuts'">
        <p>{{ text.keyHint }}</p>
        <div v-for="mark in marks" :key="mark" class="key-group">
          <h3 :class="mark">{{ text[mark] }}</h3>
          <div class="flex flex-wrap gap-2">
            <button
              v-for="key in shortcuts[mark]"
              :key="key"
              :aria-pressed="!prefs.disabled.includes(key)"
              @click="toggleKey(key)"
            >
              {{
                key === 'ArrowLeft'
                  ? '←'
                  : key === 'ArrowRight'
                    ? '→'
                    : key.length === 1
                      ? key.toUpperCase()
                      : key
              }}
            </button>
          </div>
        </div>
      </template>
      <ol v-else-if="panel === 'help'" class="guide list-decimal pl-5">
        <li v-for="step in text.guide" :key="step">{{ step }}</li>
      </ol>
      <template v-else-if="panel === 'history'">
        <template v-if="!state.history.length"
          ><h3>{{ text.historyEmpty }}</h3>
          <p>{{ text.historyHint }}</p></template
        >
        <details v-for="item in state.history" :key="item.date">
          <summary>
            {{ fmt.date(item.date) }} <b>{{ fmt.percent(accuracy(item.correct, item.total)) }}</b>
          </summary>
          <p>
            {{ text.correct }} {{ fmt.number(item.correct) }} / {{ fmt.number(item.total) }} •
            {{ fmt.clock(item.duration) }}
          </p>
          <p v-if="item.misses.length">
            {{ text.review }} ({{ fmt.number(item.misses.length) }})
            <span>{{ item.misses.map(fmt.clock).join(', ') }}</span>
          </p>
        </details>
        <button v-if="state.history.length" class="danger" @click="show('confirmClear')">
          <Trash2 :size="18" aria-hidden="true" />{{ text.clear }}
        </button>
      </template>
      <template v-else-if="panel === 'confirmClear'">
        <p>{{ text.clearHint }}</p>
        <div class="dialog-actions">
          <button @click="show('history')">{{ text.back }}</button><button
            class="danger"
            @click="removeHistory"
          >
            {{ text.clear }}
          </button>
        </div>
      </template>
      <template v-else-if="panel === 'result' && result">
        <div class="summary">
          <strong>{{ fmt.percent(score) }}</strong>
          <p>
            {{ text.correct }} {{ fmt.number(correct) }} / {{ fmt.number(total) }} •
            {{ fmt.clock(result.duration) }}
          </p>
          <p>{{ score >= goal ? text.met : text.practice }}</p>
          <p v-if="result.misses.length">
            {{ text.review }} ({{ fmt.number(result.misses.length) }})
            <span>{{ result.misses.map(fmt.clock).join(', ') }}</span>
          </p>
        </div>
        <div class="dialog-actions">
          <button @click="close">{{ text.cancel }}</button><button
            class="primary"
            @click="finished"
          >
            {{ text.done }}
          </button>
        </div>
      </template>
    </div>
  </dialog>
</template>
