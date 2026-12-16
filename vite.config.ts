import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  base: '/pimsleur-tracker/',
  plugins: [vue(), tailwindcss()],
  // Browser tests save rendered HTML. Writing a snapshot must not reload the lesson.
  server: { watch: { ignored: ['**/test-results/**', '**/reports/**', '**/.hallmark/**'] } },
})
