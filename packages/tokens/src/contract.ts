// The contract every Pinup project's tokens.json fills in. Same names everywhere, so components,
// agent rules and reviews mean the same thing in every project; the values are the project's own.
// Projects may add tokens; they may not drop these.
//
// Every colour has a role, and the role decides what it is checked against:
//
//   surface  a background text sits on. Every text colour must read on every surface, and a
//            surface must stand out from each surface it is placed on (`over`): background on
//            background. Added surfaces sit over `surface` unless they say otherwise.
//   fill     a strong background with its own text colour (`on`): only that pair is checked.
//   text     text and icons. 4.5:1 on every surface.
//   edge     the only visible edge of a control, or a focus ring. 3:1 on every surface.
//   decor    decoration that carries no meaning (dividers). Not checked; never the only cue.
//
// A colour a project adds must say its role in `$extensions.pinup.role` (and `on` for a fill),
// so nothing escapes the checks.

export type Role = 'surface' | 'fill' | 'text' | 'edge' | 'decor' | 'on'

export interface RoleSpec {
  role: Role
  /** For a fill: the colour that goes on it. For an `on` colour: the fill it goes on. */
  pair?: string
  /** For a surface: the surfaces it is placed on. */
  over?: string[]
  description: string
}

export const COLOR_ROLES: Record<string, RoleSpec> = {
  bg: { role: 'surface', description: 'The page behind everything.' },
  surface: {
    role: 'surface',
    over: ['bg'],
    description: 'Cards, panels, sheets: anything that sits on bg.',
  },
  'surface-2': {
    role: 'surface',
    over: ['bg', 'surface'],
    description: 'Sunken or alternate surface: inputs, stripes, hover fills.',
  },
  line: { role: 'decor', description: 'Dividers. Never the only edge of a control.' },
  'line-strong': { role: 'edge', description: 'Edges of inputs, outline buttons, checkboxes.' },
  ink: { role: 'text', description: 'Primary text and icons.' },
  'ink-2': { role: 'text', description: 'Secondary text: descriptions, metadata.' },
  'ink-3': {
    role: 'text',
    description: 'Tertiary text: timestamps, captions, placeholders. Still 4.5:1.',
  },
  accent: {
    role: 'fill',
    pair: 'on-accent',
    description: 'The one action colour: primary buttons, selection.',
  },
  'on-accent': { role: 'on', pair: 'accent', description: 'Text and icons on accent.' },
  'accent-ink': { role: 'text', description: 'Accent as text: links, selected labels.' },
  danger: { role: 'fill', pair: 'on-danger', description: 'Destructive buttons.' },
  'on-danger': { role: 'on', pair: 'danger', description: 'Text on danger.' },
  'danger-ink': { role: 'text', description: 'Error messages and destructive links.' },
  'success-ink': { role: 'text', description: 'Confirmations.' },
  'warning-ink': { role: 'text', description: 'Cautions.' },
  focus: { role: 'edge', description: 'Focus rings.' },
}

export const MIN_TEXT = 4.5
export const MIN_EDGE = 3
/** Two surfaces closer than this read as one: a card disappears into its page. */
export const MIN_SURFACE_STEP = 1.06

/** Required scales (global). Keys are the step names. */
export const SCALES = {
  space: ['1', '2', '3', '4', '5', '6', '8', '10', '12', '16'],
  radius: ['sm', 'md', 'lg', 'full'],
  shadow: ['sm', 'md', 'lg'],
  'motion.duration': ['fast', 'base', 'slow'],
  'motion.easing': ['standard', 'enter', 'exit'],
  'font.family': ['sans', 'mono'],
  size: ['control-sm', 'control', 'control-lg', 'target'],
} as const

/** Type roles, each with size, line, weight and tracking. */
export const TYPE_ROLES = ['caption', 'body', 'label', 'heading', 'title', 'display'] as const
export const TYPE_PARTS = ['size', 'line', 'weight', 'tracking'] as const
/** Nothing smaller than this, anywhere. */
export const MIN_FONT_PX = 12
/** Line height as a multiple of size, for text meant to be read. */
export const LINE_RATIO = { min: 1.15, bodyMin: 1.4, bodyMax: 1.7 }
