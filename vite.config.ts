import { readFileSync } from 'node:fs'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

const icon = readFileSync(new URL('./assets/images/mark.svg', import.meta.url), 'base64')

export default defineConfig({
  base: '/pimsleur-tracker/',
  plugins: [
    vue(),
    tailwindcss(),
    {
      name: 'inline-dev-icon',
      apply: 'serve',
      // KEEP: Vite inlines this link only in builds. Edge also fetches the dev
      // icon after going offline, as covered by the offline sound test.
      transformIndexHtml: {
        order: 'pre',
        handler(html) {
          return html.replace('/assets/images/mark.svg?inline', 'data:image/svg+xml;base64,' + icon)
        },
      },
    },
  ],
  // Browser tests save rendered HTML. Writing a snapshot must not reload the lesson.
  server: { watch: { ignored: ['**/test-results/**', '**/reports/**', '**/.hallmark/**'] } },
})
