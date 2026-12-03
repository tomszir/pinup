// What the chrome components show. The live canvas maps comments, boards and checks onto these;
// the chrome's own boards fill them from ./fixtures.ts. Components never fetch or store anything.

export interface Person {
  id: string
  name: string
  kind: 'human' | 'agent'
  /** A colour token, e.g. `var(--pu-color-person-2)`. */
  color: string
}

/**
 * Whose turn a comment is: open (the agent's), queued and working (the canvas agent has it),
 * agent answered (yours), review, resolved.
 */
export type PinState = 'open' | 'queued' | 'working' | 'agent' | 'review' | 'resolved' | 'draft'

/** One thing the canvas agent did on a comment, newest last. */
export interface WorkStep {
  kind: 'text' | 'tool'
  text: string
}

export interface Message {
  by: Person
  body: string
  at?: string
  commit?: string
}

export interface Chip {
  label: string
  kind?: 'branch' | 'agent'
}

export interface Action {
  label: string
  kind?: 'primary' | 'quiet' | 'danger'
  onClick?: () => void
}

export interface ThreadView {
  id: string
  /** The number on its pin. */
  number: number
  state: PinState
  /** The `data-ui` chain, or the board and artboard. */
  where: string
  chips: Chip[]
  /** The comment, then its replies. */
  messages: Message[]
}

export interface Option {
  id: string
  label: string
  /** Shown as a tooltip. */
  title?: string
  /** For a language: its BCP 47 tag, so the label is read in its own language. */
  lang?: string
}

export interface OutlineArtboard {
  id: string
  title: string
}

export interface OutlineBoard {
  id: string
  title: string
  artboards: OutlineArtboard[]
  comments: number
  changed?: boolean
}

export interface OutlineGroup {
  name: string
  folded?: boolean
  boards: OutlineBoard[]
}

export type IssueLevel = 'error' | 'warn'

export interface IssueView {
  key: string
  kind: string
  level: IssueLevel
  /** `board/artboard · theme · locale`. */
  where: string
  message: string
  pinned?: boolean
}

/** A colour, by token name, and the value it resolved to. */
export interface Swatch {
  name: string
  value: string
}

/** A tokens.json problem. A failing pairing comes as data, to be shown, not just said. */
export interface TokenIssue {
  theme?: string | undefined
  message: string
  pair?:
    | {
        fg: Swatch
        bg: Swatch
        ratio: number
        min: number
        /** What the pairing is for: "text", "a control edge"… */
        use: string
      }
    | undefined
}

/** What a run of the checks looked at, for the all-clear. */
export interface CheckedView {
  artboards: number
  themes: number
  languages: number
  rules: string[]
}

/** One entry in ⌘K: a board, artboard, comment, component or canvas action. */
export interface CommandItem {
  id: string
  kind: string
  title: string
  detail?: string | undefined
  shortcut?: string | undefined
}

export type AgentMode = 'off' | 'manual' | 'auto'
export type AgentWorkflow = 'tree' | '1' | '2' | '3'

export interface AgentBackendView {
  name: string
  label: string
  ok: boolean
  detail?: string | undefined
  guard?: string | undefined
}

export interface AgentSettingsView {
  mode: AgentMode
  backend: string
  model: string
  workflow: AgentWorkflow
  backends: AgentBackendView[]
  summary: string
  guard?: string | undefined
  error?: string | undefined
}
