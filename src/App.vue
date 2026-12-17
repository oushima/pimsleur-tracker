<script setup lang="ts">
import ChoiceMenu from './ChoiceMenu.vue'
import { computed, ref, onUnmounted, nextTick } from 'vue'
import {
  History,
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
  ArrowLeft,
  ArrowRight,
  Delete,
  CornerDownLeft,
  ChevronDown,
} from '@lucide/vue'
import { accuracy, goal, keyMark, marks, shortcuts, type Result } from './lesson.ts'
import { languages } from './locale.ts'
import { useTracker } from './useTracker.ts'
import ScoreDial from './ScoreDial.vue'
import MissedAnswers from './MissedAnswers.vue'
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
const closing = ref(false)
const keyIcons = { ArrowLeft, ArrowRight, Backspace: Delete, Enter: CornerDownLeft }
function isIconKey(key: string): key is keyof typeof keyIcons {
  return Object.hasOwn(keyIcons, key)
}
const keyLabels = computed(() => ({
  ArrowLeft: text.value.leftArrow,
  ArrowRight: text.value.rightArrow,
  Enter: text.value.enter,
  Backspace: text.value.backspace,
}))
const dialog = ref<HTMLDialogElement>()
const result = ref<Result>()
const scoreKeys = ref<HTMLButtonElement[]>([])
const feedback = ref('')
const languageOptions = computed(() => ({ auto: text.value.auto, ...languages }))
const languageName = computed(() => languages[locale.value].replace(' (US)', ''))
const tallies = computed(() => ({ correct: correct.value, missed: total.value - correct.value }))
function show(view: Panel) {
  if (closing.value) return
  if (view === 'result') result.value = summary()
  panel.value = view
  void nextTick(() => {
    if (!dialog.value?.open) dialog.value?.showModal()
    dialog.value?.querySelector('button')?.focus({ preventScroll: true })
  })
}
function cycleFocus(event: KeyboardEvent) {
  const modal = dialog.value
  if (!modal) return
  const controls = [
    ...modal.querySelectorAll<HTMLElement>('button:enabled,input:enabled,summary,[tabindex="0"]'),
  ].filter((el) => !el.closest('[inert]') && el.getClientRects().length)
  const first = controls.at(0)
  const last = controls.at(-1)
  if (!first || !last) return
  if (document.activeElement === (event.shiftKey ? first : last)) {
    event.preventDefault()
    const next = event.shiftKey ? last : first
    next.focus()
  }
}
async function close() {
  const modal = dialog.value
  if (!modal || closing.value) return
  closing.value = true
  await nextTick()
  await Promise.allSettled(modal.getAnimations().map((motion) => motion.finished))
  modal.close()
  panel.value = null
  closing.value = false
}
function removeHistory() {
  clearHistory()
  show('history')
}
async function finished() {
  if (!result.value || closing.value) return
  complete(result.value)
  await close()
  await nextTick()
  scoreKeys.value[0]?.focus({ preventScroll: true })
}
function toggleKey(key: string) {
  const index = prefs.disabled.indexOf(key)
  if (index === -1) prefs.disabled.push(key)
  else prefs.disabled.splice(index, 1)
}
function selectVolume(event: FocusEvent) {
  if (event.target instanceof HTMLInputElement) event.target.select()
}
function setVolume(e: Event) {
  const input = e.target as HTMLInputElement
  if (input.value === '' && e.type === 'input') return
  const n = Number.isFinite(input.valueAsNumber)
    ? Math.max(0, Math.min(100, Math.round(input.valueAsNumber)))
    : prefs.volume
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
    (e.target.closest('input,textarea,[contenteditable]') ||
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
        <ChoiceMenu
          v-model="prefs.language"
          :label="text.language"
          :options="languageOptions"
          :language-name="languageName"
        />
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
      <section class="panel board relative flex flex-col" :aria-label="text.accuracy">
        <button
          class="board-tool sound"
          :aria-pressed="prefs.sound"
          :aria-label="text.sound"
          :title="text.sound"
          @click="prefs.sound = !prefs.sound"
        >
          <component :is="prefs.sound ? Volume2 : VolumeX" :size="20" aria-hidden="true" />
        </button>
        <button
          class="board-tool lock"
          :aria-pressed="prefs.lock"
          :aria-label="text.lock"
          :title="text.lock"
          @click="prefs.lock = !prefs.lock"
        >
          <component :is="prefs.lock ? Lock : LockOpen" :size="20" aria-hidden="true" />
        </button>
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
            <span
              :key="tallies[mark]"
              class="values flex items-center justify-center gap-2 tabular-nums"
              >{{ fmt.number(tallies[mark]) }}
              <span>{{ fmt.percent(accuracy(tallies[mark], total)) }}</span></span
            >
            <kbd v-if="!prefs.disabled.includes(String(index + 1))" aria-hidden="true">{{
              index + 1
            }}</kbd>
          </button>
        </div>
        <div class="board-actions">
          <button :title="text.shortcuts" :aria-label="text.shortcuts" @click="show('shortcuts')">
            <Keyboard :size="20" aria-hidden="true" />
          </button>
          <button :disabled="!total" class="undo" @click="revert">
            <Undo2 :size="19" aria-hidden="true" />{{ text.undo }}
          </button>
          <button :title="text.help" :aria-label="text.help" @click="show('help')">
            <CircleHelp :size="20" aria-hidden="true" />
          </button>
        </div>
      </section>
      <AnswerLog :answers="state.lesson.answers" :tallies="tallies" :text="text" :fmt="fmt" />
    </div>
  </main>
  <dialog
    ref="dialog"
    :aria-labelledby="panel ? 'modal-title' : undefined"
    :class="{ closing }"
    @keydown.tab="cycleFocus"
    @cancel.prevent="close"
    @click.self="close"
  >
    <div v-if="panel" :key="panel" class="dialog-body">
      <div class="dialog-head flex items-center justify-between gap-3">
        <h2 id="modal-title">{{ text[panel] }}</h2>
        <button :aria-label="text.close" @click="close"><X aria-hidden="true" /></button>
      </div>
      <template v-if="panel === 'settings'">
        <label class="setting">{{ text.dark }}<input v-model="prefs.dark" type="checkbox" /></label>
        <label class="setting"
          >{{ text.sound }}<input v-model="prefs.sound" type="checkbox"
        /></label>
        <div class="reveal" :inert="!prefs.sound" :aria-hidden="!prefs.sound">
          <div>
            <div class="volume">
              <div class="flex items-center justify-between">
                <label for="volume">{{ text.volume }}</label>
                <label class="volume-value">
                  <input
                    type="number"
                    inputmode="numeric"
                    min="0"
                    max="100"
                    :value="prefs.volume"
                    :aria-label="text.volume"
                    :aria-valuetext="fmt.percent(prefs.volume / 100)"
                    :style="{ width: String(prefs.volume).length + 0.2 + 'ch' }"
                    @input="setVolume"
                    @change="setVolume"
                    @focus="selectVolume"
                  />
                  <span aria-hidden="true">%</span>
                </label>
              </div>
              <div class="volume-track" :style="{ '--level': prefs.volume / 100 }">
                <input
                  id="volume"
                  type="range"
                  min="0"
                  max="100"
                  :value="prefs.volume"
                  :aria-valuetext="fmt.percent(prefs.volume / 100)"
                  @input="setVolume"
                />
              </div>
            </div>
          </div>
        </div>
        <label v-if="supportsVibration" class="setting"
          >{{ text.vibration }}<input v-model="prefs.vibration" type="checkbox"
        /></label>
        <button class="link" @click="show('shortcuts')">
          <Keyboard aria-hidden="true" />{{ text.shortcuts }}
        </button>
      </template>
      <template v-else-if="panel === 'shortcuts'">
        <p>{{ text.keyHint }}</p>
        <div v-for="mark in marks" :key="mark" class="key-group">
          <h3 :class="mark">{{ text[mark] }}</h3>
          <div class="shortcut-row">
            <button
              v-for="key in shortcuts[mark]"
              :key="key"
              :aria-pressed="!prefs.disabled.includes(key)"
              :title="isIconKey(key) ? keyLabels[key] : undefined"
              :aria-label="isIconKey(key) ? keyLabels[key] : key.toUpperCase()"
              @click="toggleKey(key)"
            >
              <component v-if="isIconKey(key)" :is="keyIcons[key]" :size="19" aria-hidden="true" />
              <span v-else>{{ key.toUpperCase() }}</span>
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
            <span>{{ fmt.date(item.date) }}</span><b>{{
              fmt.percent(accuracy(item.correct, item.total))
            }}</b>
            <ChevronDown :size="17" aria-hidden="true" />
          </summary>
          <div class="history-entry">
            <p>
              {{ text.correct }} {{ fmt.number(item.correct) }} / {{ fmt.number(item.total) }} •
              {{ fmt.clock(item.duration) }}
            </p>
            <MissedAnswers :times="item.misses" :text="text" :fmt="fmt" />
          </div>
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
          <div class="summary-score">
            <strong>{{ fmt.percent(accuracy(result.correct, result.total)) }}</strong>
            <div class="summary-metrics">
              <span
                ><Check :size="17" aria-hidden="true" />{{ text.correct }}
                {{ fmt.number(result.correct) }} / {{ fmt.number(result.total) }}</span
              >
              <span><Timer :size="17" aria-hidden="true" />{{ fmt.clock(result.duration) }}</span>
            </div>
          </div>
          <p>{{ accuracy(result.correct, result.total) >= goal ? text.met : text.practice }}</p>
          <MissedAnswers :times="result.misses" :text="text" :fmt="fmt" />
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
