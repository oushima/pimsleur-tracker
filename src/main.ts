import { createApp } from 'vue'
import App from './App.vue'
import './style.css'

// KEEP: Safari can match :focus-visible after a tap opens a dialog.
// Record intent before focus moves. See the phone focus test in flows.spec.ts.
window.addEventListener(
  'pointerdown',
  () => {
    document.documentElement.dataset.input = 'pointer'
  },
  true,
)
window.addEventListener(
  'keydown',
  (event) => {
    if (!event.metaKey && !event.ctrlKey && !event.altKey)
      document.documentElement.dataset.input = 'keyboard'
  },
  true,
)

createApp(App).mount('#app')
