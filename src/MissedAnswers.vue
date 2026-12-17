<script setup lang="ts">
import { ref, useId } from 'vue'
import { ChevronDown } from '@lucide/vue'
import type { Messages } from './messages.ts'
import type { formats } from './locale.ts'
defineProps<{ times: (number | null)[]; text: Messages; fmt: ReturnType<typeof formats> }>()
const expanded = ref(false)
const id = useId()
const shown = ref(false)
function toggle() {
  shown.value = true
  expanded.value = !expanded.value
}
</script>
<template>
  <div v-if="times.length" class="miss-review">
    <button class="review-toggle" :aria-expanded="expanded" :aria-controls="id" @click="toggle">
      <span>{{ text.review }}</span>
      <span class="counter">{{ fmt.number(times.length) }}</span>
      <ChevronDown class="chevron ml-auto" :size="18" aria-hidden="true" />
    </button>
    <div :id="id" class="reveal" :inert="!expanded" :aria-hidden="!expanded">
      <div>
        <ol v-if="shown" class="miss-times" tabindex="0" :aria-label="text.review">
          <li v-for="(time, index) in times" :key="index">
            <span v-if="time === null" class="sr-only">{{ text.unknown }}</span>{{
              fmt.clock(time)
            }}
          </li>
        </ol>
      </div>
    </div>
  </div>
</template>
