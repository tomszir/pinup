import { SegmentedControl } from '@kobalte/core/segmented-control'
import { Select } from '@kobalte/core/select'
import Check from 'lucide-solid/icons/check'
import ChevronDown from 'lucide-solid/icons/chevron-down'
import CircleCheck from 'lucide-solid/icons/circle-check'
import CircleExclamation from 'lucide-solid/icons/circle-exclamation-point'
import GitBranch from 'lucide-solid/icons/git-branch'
import Languages from 'lucide-solid/icons/languages'
import MessageSquarePlus from 'lucide-solid/icons/message-square-plus'
import Minus from 'lucide-solid/icons/minus'
import Moon from 'lucide-solid/icons/moon'
import PanelRight from 'lucide-solid/icons/panel-right'
import Plus from 'lucide-solid/icons/plus'
import Search from 'lucide-solid/icons/search'
import Sun from 'lucide-solid/icons/sun'
import { For, Show } from 'solid-js'
import { Avatar } from '../avatar/avatar.tsx'
import type { Option, Person } from '../model.ts'
import styles from './toolbar.module.css'

export interface ToolbarProps {
  name: string
  /** The project's mark, an image URL. Left out: Pinup's logo. */
  logo?: string | undefined
  branch?: string | undefined
  themes: Option[]
  theme: string
  onTheme?: (id: string) => void
  /** Empty: the project has no locales, and the selector hides. */
  languages: Option[]
  language: string
  onLanguage?: (id: string) => void
  /** Failing readability checks. */
  failing: number
  checking?: boolean
  onChecks?: () => void
  onJump?: () => void
  zoom: number
  onZoomIn?: () => void
  onZoomOut?: () => void
  onFit?: () => void
  mode: 'light' | 'dark'
  onMode?: () => void
  people?: Person[]
  commenting?: boolean
  onComment?: () => void
  /** Open comments. */
  open: number
  panelOpen?: boolean
  onPanel?: () => void
}

const ICON = { size: 16, 'stroke-width': 1.75, 'aria-hidden': true } as const

/**
 * One bar, no page tabs: where you are is the board itself, and the outline moves you. Left, what
 * you look at: theme and language, each with an "All" that lays them side by side. Right, what you
 * do: checks, zoom, the canvas's own light or dark, who else is here, comment mode, the panel.
 */
export function Toolbar(props: ToolbarProps) {
  return (
    <div data-ui="Toolbar" class={styles.toolbar}>
      <span class={styles.brand}>
        <Show
          when={props.logo}
          fallback={
            // Pinup's own mark (assets/icon.svg), drawn with tokens so it follows the canvas theme.
            <svg class={styles.mark} viewBox="0 0 64 64" aria-hidden="true">
              <rect class={styles.markTile} width="64" height="64" rx="14" />
              <rect class={styles.markCard} x="12" y="14" width="34" height="27" rx="3" />
              <path
                class={styles.markPin}
                d="M32 41a11 11 0 0 1 11 -11a11 11 0 0 1 11 11a11 11 0 0 1 -11 11H32Z"
              />
            </svg>
          }
        >
          {(src) => <img class={styles.logo} src={src()} alt="" />}
        </Show>
        {props.name}
      </span>
      <Show when={props.branch}>
        <span class={styles.branch} title="Comments are filed against this branch">
          <GitBranch {...ICON} size={12} />
          {props.branch}
        </span>
      </Show>
      <span class={styles.sep} />
      <SegmentedControl
        class={styles.segmented}
        aria-label="Theme"
        value={props.theme}
        onChange={(id) => props.onTheme?.(id)}
      >
        <SegmentedControl.Indicator class={styles.indicator} />
        <For each={props.themes}>
          {(theme) => (
            <SegmentedControl.Item value={theme.id} class={styles.segment} title={theme.title}>
              <SegmentedControl.ItemInput />
              <SegmentedControl.ItemLabel class={styles.segmentLabel}>
                {theme.label}
              </SegmentedControl.ItemLabel>
            </SegmentedControl.Item>
          )}
        </For>
      </SegmentedControl>
      <Show when={props.languages.length > 0}>
        <Select<Option>
          options={props.languages}
          optionValue="id"
          optionTextValue="label"
          value={props.languages.find((language) => language.id === props.language) ?? null}
          onChange={(language) => language && props.onLanguage?.(language.id)}
          disallowEmptySelection
          gutter={8}
          placement="bottom-start"
          itemComponent={(item) => (
            <Select.Item item={item.item} class={styles.option} lang={item.item.rawValue.lang}>
              <Select.ItemLabel>{item.item.rawValue.label}</Select.ItemLabel>
              <Select.ItemIndicator class={styles.optionCheck}>
                <Check {...ICON} size={14} />
              </Select.ItemIndicator>
            </Select.Item>
          )}
        >
          <Select.Trigger class={styles.select} aria-label="Language" title="Language (L)">
            <Languages {...ICON} />
            <Select.Value<Option>>{(state) => state.selectedOption()?.label}</Select.Value>
            <Select.Icon class={styles.chevron}>
              <ChevronDown {...ICON} size={14} />
            </Select.Icon>
          </Select.Trigger>
          <Select.Content class={styles.menu}>
            <Select.Listbox class={styles.listbox} />
          </Select.Content>
        </Select>
      </Show>
      <span class={styles.spacer} />
      <Show when={props.onJump}>
        <button
          type="button"
          class={styles.icon}
          aria-label="Jump"
          title="Jump (⌘K)"
          onClick={() => props.onJump?.()}
        >
          <Search {...ICON} />
        </button>
      </Show>
      <button
        type="button"
        class={styles.checks}
        title="Readability checks (R)"
        aria-pressed={props.checking ?? false}
        data-failing={props.failing > 0 ? '' : undefined}
        onClick={() => props.onChecks?.()}
      >
        <Show
          when={props.failing > 0}
          fallback={
            <>
              <CircleCheck size={16} stroke-width={2} aria-hidden="true" />
              Checks pass
            </>
          }
        >
          <CircleExclamation size={16} stroke-width={2} aria-hidden="true" />
          {props.failing} failing
        </Show>
      </button>
      <span class={styles.zoom}>
        <button
          type="button"
          class={styles.icon}
          aria-label="Zoom out"
          title="Zoom out (-)"
          onClick={() => props.onZoomOut?.()}
        >
          <Minus {...ICON} />
        </button>
        <button
          type="button"
          class={styles.zoomValue}
          title="Fit (1)"
          onClick={() => props.onFit?.()}
        >
          {Math.round(props.zoom * 100)}%
        </button>
        <button
          type="button"
          class={styles.icon}
          aria-label="Zoom in"
          title="Zoom in (+)"
          onClick={() => props.onZoomIn?.()}
        >
          <Plus {...ICON} />
        </button>
      </span>
      <button
        type="button"
        class={styles.icon}
        aria-label={props.mode === 'light' ? 'Dark canvas' : 'Light canvas'}
        title={props.mode === 'light' ? 'Dark canvas' : 'Light canvas'}
        onClick={() => props.onMode?.()}
      >
        <Show when={props.mode === 'light'} fallback={<Sun {...ICON} />}>
          <Moon {...ICON} />
        </Show>
      </button>
      <Show when={(props.people ?? []).length > 0}>
        <span class={styles.presence}>
          <For each={props.people}>{(person) => <Avatar person={person} live />}</For>
        </span>
      </Show>
      <button
        type="button"
        class={styles.comment}
        title="Comment mode (C)"
        aria-pressed={props.commenting ?? false}
        onClick={() => props.onComment?.()}
      >
        <MessageSquarePlus {...ICON} />
        Comment
        <Show when={props.open > 0}>
          <span class={styles.count}>{props.open}</span>
        </Show>
      </button>
      <button
        type="button"
        class={styles.icon}
        aria-label="Comments panel"
        title="Comments panel"
        aria-pressed={props.panelOpen ?? false}
        onClick={() => props.onPanel?.()}
      >
        <PanelRight {...ICON} />
      </button>
    </div>
  )
}
