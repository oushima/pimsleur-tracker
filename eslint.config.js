import js from '@eslint/js'
import { defineConfigWithVueTs, vueTsConfigs } from '@vue/eslint-config-typescript'
import vue from 'eslint-plugin-vue'

export default defineConfigWithVueTs(
  {
    ignores: [
      'dist/**',
      'docs/**',
      'reports/**',
      'test-results/**',
      'playwright-report/**',
      '.hallmark/**',
      '.claude/**',
    ],
  },
  js.configs.recommended,
  vue.configs['flat/essential'],
  vueTsConfigs.recommended,
)
