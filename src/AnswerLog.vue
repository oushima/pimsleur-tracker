<script setup lang="ts">
import ChoiceMenu from './ChoiceMenu.vue'
import { computed, ref, watch } from 'vue'
import { Check, X, Headphones, ChevronLeft, ChevronRight } from '@lucide/vue'
import type { Answer, Mark } from './lesson.ts'
import type { Messages } from './messages.ts'
import type { formats } from './locale.ts'
const props = defineProps<{ answers: Answer[]; text: Messages; fmt: ReturnType<typeof formats> }>()
const filter = ref<Mark | 'all'>('all')
const options = computed(() => ({
  all: props.text.all,
  missed: props.text.missed,
  correct: props.text.correct,
}))
const page = ref(0)
const size = 8
const total = computed(() => props.answers.length)
const entries = computed(() => {
  const rows = []
  const first = page.value * size
  let matches = 0
  for (let i = total.value - 1; i >= 0 && rows.length <= size; i--) {
    const answer = props.answers[i]
    if (!answer || (filter.value !== 'all' && answer.mark !== filter.value)) continue
    if (matches++ >= first) rows.push({ ...answer, id: i + 1 })
  }
  return rows
})
watch(filter, () => (page.value = 0))
watch(total, (n, prev) => {
  page.value = 0
  if (n < prev || props.answers.at(-1)?.mark !== filter.value) filter.value = 'all'
})
const wave = [4, 9, 16, 8, 24, 40, 22, 12, 30, 51, 70, 42, 19, 32, 14, 7]
</script>
<template>
  <section class="panel log flex flex-col" aria-labelledby="log-title">
    <div class="log-top flex items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <h2 id="log-title">{{ text.log }}</h2>
        <span class="counter">{{ fmt.number(total) }}</span>
      </div>
      <ChoiceMenu v-model="filter" :options="options" :label="text.filter" />
    </div>
    <div
      v-if="!entries.length"
      class="empty flex flex-1 flex-col items-center justify-center text-center"
    >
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
    <ol v-else>
      <li
        v-for="entry in entries.slice(0, size)"
        :key="entry.id"
        class="answer flex items-center gap-3"
      >
        <span class="index">{{ fmt.number(entry.id) }}</span>
        <span :class="entry.mark" class="flex items-center gap-2">
          <component :is="entry.mark === 'correct' ? Check : X" :size="18" aria-hidden="true" />{{
            text[entry.mark]
          }}</span
        >
        <span
          class="ml-auto tabular-nums"
          :title="entry.seconds === null ? text.unknown : undefined"
          >{{ fmt.clock(entry.seconds) }}</span
        >
      </li>
    </ol>
    <div v-if="page || entries.length > size" class="pager mt-auto flex justify-between">
      <button :disabled="page === 0" @click="page--">
        <ChevronLeft :size="16" aria-hidden="true" />{{ text.newer }}
      </button>
      <button :disabled="entries.length <= size" @click="page++">
        {{ text.older }}<ChevronRight :size="16" aria-hidden="true" />
      </button>
    </div>
  </section>
</template>
