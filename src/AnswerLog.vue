<script setup lang="ts">
import { usePaging } from './usePaging.ts'
import ChoiceMenu from './ChoiceMenu.vue'
import { computed, ref, watch } from 'vue'
import { Check, X, Headphones, ChevronLeft, ChevronRight } from '@lucide/vue'
import type { Answer, Mark } from './lesson.ts'
import type { Messages } from './messages.ts'
import type { formats } from './locale.ts'
const props = defineProps<{
  answers: Answer[]
  tallies: Record<Mark, number>
  text: Messages
  fmt: ReturnType<typeof formats>
}>()
const filter = ref<Mark | 'all'>('all')
const options = computed(() => ({
  all: props.text.all,
  missed: props.text.missed,
  correct: props.text.correct,
}))
const size = 8
const total = computed(() => props.answers.length)
const count = computed(() => (filter.value === 'all' ? total.value : props.tallies[filter.value]))
const pages = computed(() => Math.ceil(count.value / size))
const { page, go, start, move, release, cancel } = usePaging(pages)
// Render the current page and at most one neighbour on each side so a long
// lesson never turns a swipe into a full-log DOM update.
const slides = computed(() => {
  const first = Math.max(0, page.value - 1)
  const last = Math.min(pages.value - 1, page.value + 1)
  const result = Array.from({ length: last - first + 1 }, (_, i) => ({
    number: first + i,
    rows: [] as (Answer & { id: number })[],
  }))
  let matched = filter.value === 'all' ? first * size : 0
  for (let i = total.value - matched - 1; i >= 0 && matched < (last + 1) * size; i--) {
    const item = props.answers[i]
    if (!item || (filter.value !== 'all' && item.mark !== filter.value)) continue
    const slide = result[Math.floor(matched / size) - first]
    slide?.rows.push({ ...item, id: i + 1 })
    matched++
  }
  return result
})
watch(filter, () => go(0))
watch(total, (n, prev) => {
  go(0)
  if (n < prev || props.answers.at(-1)?.mark !== filter.value) filter.value = 'all'
})
const wave = [4, 9, 16, 8, 24, 40, 22, 12, 30, 51, 70, 42, 19, 32, 14, 7]
</script>
<template>
  <section class="panel log flex flex-col" aria-labelledby="log-title">
    <div class="log-top flex items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <h2 id="log-title">{{ text.log }}</h2>
        <span class="counter" :key="total">{{ fmt.number(total) }}</span>
      </div>
      <ChoiceMenu v-model="filter" :options="options" :label="text.filter" />
    </div>
    <div v-if="!count" class="empty flex flex-1 flex-col items-center justify-center text-center">
      <div class="wave flex items-center justify-center" aria-hidden="true">
        <div v-for="side in 2" :key="side" class="flex items-center gap-1">
          <i
            v-for="(bar, index) in wave"
            :key="index"
            :style="{ height: bar + 'px', opacity: (index + 2) / 20 }"
          ></i>
        </div>
        <Headphones :size="43" :stroke-width="1.7" />
      </div>
      <h3>{{ total ? text.noMatch : text.empty }}</h3>
      <button v-if="total" class="link" @click="filter = 'all'">{{ text.reset }}</button>
      <p v-else>{{ text.hint }}</p>
    </div>
    <div
      v-else
      :key="filter"
      class="answer-window"
      :class="{ paged: pages > 1 }"
      @pointerdown="start"
      @pointermove="move"
      @pointerup="release"
      @pointercancel="cancel"
      @lostpointercapture="cancel"
    >
      <ol
        v-for="slide in slides"
        :key="slide.number"
        class="answer-page"
        :inert="page !== slide.number"
        :aria-hidden="page !== slide.number"
        :style="{ '--position': slide.number - page }"
      >
        <TransitionGroup name="row"
          ><li
            v-for="entry in slide.rows"
            :key="entry.id"
            class="entry flex items-center gap-3"
            :class="{ answer: page === slide.number }"
          >
            <span class="index">{{ fmt.number(entry.id) }}</span>
            <span :class="entry.mark" class="flex items-center gap-2">
              <component
                :is="entry.mark === 'correct' ? Check : X"
                :size="18"
                aria-hidden="true"
              />{{ text[entry.mark] }}
            </span>
            <span
              class="ml-auto tabular-nums"
              :title="entry.seconds === null ? text.unknown : undefined"
              >{{ fmt.clock(entry.seconds) }}</span
            >
          </li>
        </TransitionGroup>
      </ol>
    </div>
    <div v-if="pages > 1" class="pager mt-auto flex items-center justify-between">
      <button :disabled="page === 0" @click="go(page - 1)">
        <ChevronLeft :size="16" aria-hidden="true" />{{ text.newer }}
      </button>
      <span class="page-count tabular-nums" aria-live="polite" aria-atomic="true">
        <span class="sr-only">{{ text.page(fmt.number(page + 1), fmt.number(pages)) }}</span>
        <span :key="page" aria-hidden="true"
          >{{ fmt.number(page + 1) }} / {{ fmt.number(pages) }}</span
        >
      </span>
      <button :disabled="page === pages - 1" @click="go(page + 1)">
        {{ text.older }}<ChevronRight :size="16" aria-hidden="true" />
      </button>
    </div>
  </section>
</template>
