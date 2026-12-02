// Canvas data, per language. The app gets the real thing from its data layer; the UI never knows
// which.
import type { LocaleId } from './i18n.ts'
import type { Post } from './post-card/post-card.tsx'

const people = [
  { author: 'Maya Ortiz', handle: 'maya' },
  { author: 'Jon Berg', handle: 'jberg' },
  { author: 'Ines Kalniņa', handle: 'ines' },
] as const

const bodies: Record<LocaleId, string[]> = {
  en: [
    'Shipped the new onboarding today. Three screens became one, and nobody misses the other two.',
    'Hot take: a design review is only as good as how fast the fix lands.',
    'Container queries finally made our components honest about where they live.',
  ],
  lv: [
    'Šodien palaidām jauno iepazīšanos ar lietotni. Trīs ekrāni kļuva par vienu, un pārējos divus neviens nepalaiž garām.',
    'Karsts viedoklis: dizaina pārskats ir tik labs, cik ātri tiek ieviests labojums.',
    'Konteinera vaicājumi beidzot padarīja mūsu komponentus godīgus par to, kur tie dzīvo.',
  ],
}

const minutes = [12, 64, 190]
const likes = [48, 12, 2030]

export function postsFor(locale: LocaleId): Post[] {
  return people.map((person, i) => ({
    id: String(i + 1),
    ...person,
    minutesAgo: minutes[i] ?? 0,
    body: bodies[locale][i] ?? '',
    likes: likes[i] ?? 0,
  }))
}
