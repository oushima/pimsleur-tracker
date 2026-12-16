export const languages = { 'en-US': 'English (US)', ja: '日本語', nl: 'Nederlands' }
export type Locale = keyof typeof languages
export type Choice = Locale | 'auto'

export function detect(preferred: readonly string[]): Locale {
  for (const tag of preferred) {
    const language = tag.toLowerCase().split('-')[0]
    if (language === 'ja' || language === 'nl') return language
    if (language === 'en') return 'en-US'
  }
  return 'en-US'
}

export function formats(locale: Locale) {
  const number = new Intl.NumberFormat(locale)
  const digits = new Intl.NumberFormat(locale, { minimumIntegerDigits: 2, useGrouping: false })
  const percentage = new Intl.NumberFormat(locale, {
    style: 'percent',
    maximumFractionDigits: 1,
    roundingMode: 'trunc',
  })
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' })
  return {
    number: number.format,
    percent: percentage.format,
    date: date.format,
    clock(seconds: number | null) {
      if (seconds === null) return '—'
      const parts = [Math.floor(seconds / 60) % 60, seconds % 60]
      if (seconds >= 3600) parts.unshift(Math.floor(seconds / 3600))
      return parts.map(digits.format).join(':')
    },
  }
}
