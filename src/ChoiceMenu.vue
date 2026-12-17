<script setup lang="ts" generic="T extends string">
import { computed, ref, useId, watch, nextTick } from 'vue'
import { Check, ChevronDown, Globe, Monitor } from '@lucide/vue'

const props = defineProps<{
  label: string
  options: Record<T, string>
  languageName?: string
}>()
const value = defineModel<T>({ required: true })
const id = useId()
const trigger = ref<HTMLButtonElement>()
const menu = ref<HTMLUListElement>()
const open = ref(false)
const above = ref(false)
const keys = computed(() => Object.keys(props.options) as T[])
const active = ref(0)
const caption = computed(() => props.languageName ?? props.options[value.value])
const selection = computed(() => keys.value.indexOf(value.value))

function place() {
  const button = trigger.value?.getBoundingClientRect()
  const list = menu.value
  if (!button || !list) return
  if (button.bottom <= 0 || button.top >= window.innerHeight) {
    open.value = false
    return
  }
  const gap = 8
  const inset = 12
  const below = window.innerHeight - button.bottom - gap - inset
  const roomAbove = button.top - gap - inset
  above.value = below < list.scrollHeight && roomAbove > below
  Object.assign(list.style, {
    left: Math.max(inset, button.right - list.offsetWidth) + 'px',
    maxHeight: Math.max(0, above.value ? roomAbove : below) + 'px',
    top: above.value ? 'auto' : button.bottom + gap + 'px',
    bottom: above.value ? window.innerHeight - button.top + gap + 'px' : 'auto',
  })
}

// KEEP: Safari blurs a trigger before tapping it again. A blur handler reopened
// the menu on the following click. See the second tap test in flows.spec.ts.
function dismissOutside(e: PointerEvent | FocusEvent) {
  if (!(e.target instanceof Node)) return
  if (!trigger.value?.contains(e.target) && !menu.value?.contains(e.target)) open.value = false
}

watch(open, (visible, _, cleanup) => {
  if (!visible) return
  place()
  window.addEventListener('pointerdown', dismissOutside, true)
  window.addEventListener('focusin', dismissOutside, true)
  window.addEventListener('resize', place)
  window.addEventListener('scroll', place, { passive: true })
  cleanup(() => {
    window.removeEventListener('pointerdown', dismissOutside, true)
    window.removeEventListener('focusin', dismissOutside, true)
    window.removeEventListener('resize', place)
    window.removeEventListener('scroll', place)
  })
})

function highlight(index: number) {
  active.value = Math.max(0, Math.min(index, keys.value.length - 1))
  void nextTick(() => {
    const list = menu.value
    const option = list?.children[active.value]
    if (list && option instanceof HTMLElement) {
      const top = option.offsetTop
      if (top < list.scrollTop) list.scrollTop = top
      else if (top + option.offsetHeight > list.scrollTop + list.clientHeight)
        list.scrollTop = top + option.offsetHeight - list.clientHeight
    }
  })
}

function expand() {
  trigger.value?.focus({ preventScroll: true })
  open.value = true
  highlight(selection.value)
}
function toggle() {
  if (open.value) open.value = false
  else expand()
}

function choose(index: number) {
  const item = keys.value[index]
  if (item !== undefined) value.value = item
  open.value = false
  trigger.value?.focus({ preventScroll: true })
}

// KEEP: these keys also mark answers. The dropdown keyboard test verifies that
// searching and moving the highlight leave the lesson untouched.
function navigate(e: KeyboardEvent) {
  if (e.ctrlKey || e.metaKey || e.isComposing) return
  const key = e.key
  if (key === 'Tab') {
    if (open.value) choose(active.value)
    return
  }
  // WebKit can navigate back even when propagation has stopped.
  if (key === 'Backspace') {
    e.preventDefault()
    return
  }
  if (key === 'Escape') {
    open.value = false
    return
  }
  if (key === 'Enter' || key === ' ') {
    e.preventDefault()
    if (!e.repeat) {
      if (open.value) choose(active.value)
      else expand()
    }
    return
  }
  if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(key)) {
    e.preventDefault()
    const wasOpen = open.value
    if (!wasOpen) expand()
    if (key === 'Home') highlight(0)
    else if (key === 'End') highlight(keys.value.length - 1)
    else if (wasOpen) highlight(active.value + (key === 'ArrowDown' ? 1 : -1))
    return
  }
  if (key.length === 1 && !e.altKey) {
    const match = keys.value.findIndex((k) =>
      props.options[k].toLocaleLowerCase().startsWith(key.toLocaleLowerCase()),
    )
    if (match >= 0) {
      e.preventDefault()
      if (!open.value) expand()
      highlight(match)
    }
  }
}
</script>

<template>
  <button
    ref="trigger"
    class="picker"
    type="button"
    role="combobox"
    aria-haspopup="listbox"
    :aria-label="
      [label, caption, value === 'auto' ? options[value] : null].filter(Boolean).join(', ')
    "
    :aria-controls="id"
    :aria-expanded="open"
    :aria-activedescendant="open ? id + '-' + active : undefined"
    @keydown.stop="navigate"
    @click="toggle"
  >
    <Globe v-if="languageName" aria-hidden="true" />
    <span :class="{ 'max-sm:hidden': languageName }">{{ caption }}</span>
    <ChevronDown
      :size="15"
      class="chevron"
      :class="{ 'max-sm:hidden': languageName }"
      aria-hidden="true"
    />
  </button>
  <Teleport to="body">
    <ul
      ref="menu"
      :id="id"
      role="listbox"
      :aria-label="label"
      :inert="!open"
      :aria-hidden="!open"
      class="choice-menu"
      :class="{ expanded: open, above, language: languageName }"
      @mousedown.prevent
    >
      <li
        v-for="(key, index) in keys"
        :id="id + '-' + index"
        :key="key"
        role="option"
        :aria-selected="key === value"
        :class="{ highlighted: index === active }"
        @pointerenter="active = index"
        @click="choose(index)"
      >
        <Monitor v-if="key === 'auto'" :size="18" aria-hidden="true" />
        <span :lang="languageName && key !== 'auto' ? key : undefined">{{ options[key] }}</span>
        <Check
          v-if="key === value"
          class="choice-check ml-auto"
          :size="18"
          :stroke-width="2.6"
          aria-hidden="true"
        />
      </li>
    </ul>
  </Teleport>
</template>
