// Every string the UI shows, per language. Components take `t` as a prop: the app picks the
// language, a board picks the artboard's (`render: ({ locale }) => ...`).
const en = {
  newPost: 'New post',
  home: 'Home',
  like: (count: string) => `Like, ${count} likes`,
  emptyTitle: 'Nothing here yet',
  emptyBody: 'Follow a few people and their posts show up here.',
  findPeople: 'Find people to follow',
}

export type Messages = typeof en

const lv: Messages = {
  newPost: 'Jauns ieraksts',
  home: 'Sākums',
  like: (count) => `Patīk, ${count} atzīmes`,
  emptyTitle: 'Šeit vēl nekā nav',
  emptyBody: 'Seko dažiem cilvēkiem, un viņu ieraksti parādīsies šeit.',
  findPeople: 'Atrast cilvēkus, kam sekot',
}

export const messages = { en, lv } satisfies Record<string, Messages>
export type LocaleId = keyof typeof messages

export interface I18n {
  locale: LocaleId
  t: Messages
}

export function i18n(locale: string | undefined): I18n {
  const id: LocaleId = locale === 'lv' ? 'lv' : 'en'
  return { locale: id, t: messages[id] }
}

/** "12 min", "3 h": relative time in the locale's own words. */
export function ago(minutes: number, locale: LocaleId): string {
  const format = new Intl.RelativeTimeFormat(locale, { style: 'narrow', numeric: 'auto' })
  return minutes < 60
    ? format.format(-minutes, 'minute')
    : format.format(-Math.round(minutes / 60), 'hour')
}

export const count = (value: number, locale: LocaleId): string =>
  new Intl.NumberFormat(locale, { notation: 'compact' }).format(value)
