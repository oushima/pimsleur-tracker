<script setup lang="ts">
import { Target } from '@lucide/vue'
import { goal } from './lesson.ts'
import type { Messages } from './messages.ts'
const circumference = 2 * Math.PI * 110
defineProps<{ value: number; percent: (value: number) => string; text: Messages }>()
</script>
<template>
  <div class="dial relative mx-auto">
    <svg viewBox="0 0 240 240" aria-hidden="true">
      <circle class="track" cx="120" cy="120" r="110" />
      <circle
        class="progress"
        cx="120"
        cy="120"
        r="110"
        :stroke-dasharray="circumference"
        :stroke-dashoffset="(1 - value) * circumference"
        transform="rotate(-90 120 120)"
      />
      <g :transform="'rotate(' + 360 * goal + ' 120 120)'">
        <circle class="goal-mark" cx="120" cy="10" r="5" />
      </g>
    </svg>
    <div class="dial-center absolute inset-0 flex flex-col items-center justify-center">
      <span>{{ text.accuracy }}</span>
      <strong
        :key="percent(value)"
        id="accuracy"
        :class="{ fraction: percent(value).length > 4 }"
        >{{ percent(value) }}</strong
      >
      <div
        class="target flex items-center justify-center gap-1.5"
        :class="{ reached: value >= goal }"
      >
        <Target :size="17" aria-hidden="true" />{{ text.goal }} {{ percent(goal) }}
      </div>
    </div>
  </div>
</template>
