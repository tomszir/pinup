import { Select } from '@kobalte/core/select'
import Check from 'lucide-solid/icons/check'
import ChevronDown from 'lucide-solid/icons/chevron-down'
import Languages from 'lucide-solid/icons/languages'
import MessageSquare from 'lucide-solid/icons/message-square'
import Monitor from 'lucide-solid/icons/monitor'
import Smartphone from 'lucide-solid/icons/smartphone'
import SwatchBook from 'lucide-solid/icons/swatch-book'
import Tablet from 'lucide-solid/icons/tablet'
import X from 'lucide-solid/icons/x'
import { type JSX, onCleanup, onMount, Show } from 'solid-js'
import type { Option } from '../model.ts'
import styles from './player.module.css'

export interface PlayerDevice {
  id: string
  label: string
  width: number
  /** 0: as tall as the page. */
  height: number
}

export interface PlayerProps {
  title: string
  /** The board the artboard is on. */
  board: string
  devices: PlayerDevice[]
  width: number
  /** 0: the frame is as tall as the page, and the stage scrolls. */
  height: number
  onSize?: (width: number, height: number) => void
  themes: Option[]
  theme: string
  onTheme?: (id: string) => void
  /** Empty: the project has no locales, and the selector hides. */
  languages: Option[]
  language: string
  onLanguage?: (id: string) => void
  commenting?: boolean
  onComment?: () => void
  onClose?: () => void
  /** Takes focus on open, and hands it back on close. */
  autofocus?: boolean
  /** The page, at 100%. */
  children: JSX.Element
  /** Pins and outlines, in page pixels: scrolls with the page. */
  overlay?: JSX.Element
}

const ICON = { size: 16, 'stroke-width': 1.75, 'aria-hidden': true } as const
const MIN = 240
const CUSTOM = 'custom'

function Choice(props: {
  label: string
  icon: JSX.Element
  options: Option[]
  value: string
  onChange?: ((id: string) => void) | undefined
}) {
  return (
    <Select<Option>
      options={props.options}
      optionValue="id"
      optionTextValue="label"
      value={props.options.find((option) => option.id === props.value) ?? null}
      onChange={(option) => option && props.onChange?.(option.id)}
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
      <Select.Trigger class={styles.select} aria-label={props.label} title={props.label}>
        {props.icon}
        <Select.Value<Option>>{(state) => state.selectedOption()?.label}</Select.Value>
        <Select.Icon class={styles.chevron}>
          <ChevronDown {...ICON} size={14} />
        </Select.Icon>
      </Select.Trigger>
      <Select.Content class={styles.menu}>
        <Select.Listbox class={styles.listbox} />
      </Select.Content>
    </Select>
  )
}

/** Drags one edge of the frame; the frame is centred, so it grows by twice the pointer's move. */
function drag(
  event: PointerEvent,
  start: number,
  axis: 'x' | 'y',
  factor: number,
  set: (n: number) => void,
) {
  const handle = event.currentTarget as HTMLElement
  const from = axis === 'x' ? event.clientX : event.clientY
  handle.setPointerCapture(event.pointerId)
  const move = (e: PointerEvent) => {
    const at = axis === 'x' ? e.clientX : e.clientY
    set(Math.max(MIN, Math.round(start + (at - from) * factor)))
  }
  const up = () => {
    handle.removeEventListener('pointermove', move)
    handle.removeEventListener('pointerup', up)
    handle.removeEventListener('pointercancel', up)
  }
  handle.addEventListener('pointermove', move)
  handle.addEventListener('pointerup', up)
  handle.addEventListener('pointercancel', up)
}

/**
 * One artboard, played: at 100%, with its real controls. A dialog over the whole canvas. The bar
 * picks the device (or any size: type it, or drag the frame's edges), the theme and the language;
 * Comment pins on the page as on the board. The frame scrolls like a screen when it has a height.
 */
export function Player(props: PlayerProps) {
  let dialog!: HTMLDivElement
  const before = props.autofocus ? document.activeElement : null
  onMount(() => props.autofocus && dialog.focus({ preventScroll: true }))
  onCleanup(() => {
    if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true })
  })

  const device = () =>
    props.devices.find((d) => d.width === props.width && d.height === props.height)?.id ?? CUSTOM
  const deviceOptions = (): Option[] => [
    ...props.devices.map((d) => ({
      id: d.id,
      label: `${d.label} · ${d.width}${d.height > 0 ? ` × ${d.height}` : ''}`,
    })),
    ...(device() === CUSTOM ? [{ id: CUSTOM, label: 'Custom' }] : []),
  ]
  const number = (value: string, fallback: number) => {
    const n = Math.round(Number(value))
    return Number.isFinite(n) && n >= 0 ? n : fallback
  }

  return (
    <div
      ref={dialog}
      data-ui="Player"
      class={styles.player}
      role="dialog"
      aria-modal="true"
      aria-label={`${props.board}: ${props.title}`}
      tabindex="-1"
    >
      <header class={styles.bar}>
        <span class={styles.heading}>
          <span class={styles.board}>{props.board}</span>
          <span class={styles.title}>{props.title}</span>
        </span>
        <span class={styles.sep} />
        <Choice
          label="Device"
          icon={
            props.width < 600 ? (
              <Smartphone {...ICON} />
            ) : props.width < 1024 ? (
              <Tablet {...ICON} />
            ) : (
              <Monitor {...ICON} />
            )
          }
          options={deviceOptions()}
          value={device()}
          onChange={(id) => {
            const picked = props.devices.find((d) => d.id === id)
            if (picked !== undefined) props.onSize?.(picked.width, picked.height)
          }}
        />
        <span class={styles.size}>
          <input
            class={styles.number}
            type="number"
            min={MIN}
            aria-label="Width"
            value={props.width}
            onChange={(e) =>
              props.onSize?.(
                Math.max(MIN, number(e.currentTarget.value, props.width)),
                props.height,
              )
            }
          />
          <span aria-hidden="true">×</span>
          <input
            class={styles.number}
            type="number"
            min={0}
            aria-label="Height (0 for the whole page)"
            title="Height: 0 for the whole page"
            value={props.height}
            onChange={(e) =>
              props.onSize?.(props.width, number(e.currentTarget.value, props.height))
            }
          />
        </span>
        <Show when={props.themes.length > 1}>
          <Choice
            label="Theme"
            icon={<SwatchBook {...ICON} />}
            options={props.themes}
            value={props.theme}
            onChange={props.onTheme}
          />
        </Show>
        <Show when={props.languages.length > 1}>
          <Choice
            label="Language"
            icon={<Languages {...ICON} />}
            options={props.languages}
            value={props.language}
            onChange={props.onLanguage}
          />
        </Show>
        <span class={styles.spacer} />
        <button
          type="button"
          class={styles.comment}
          aria-pressed={props.commenting ?? false}
          title="Comment (C)"
          onClick={() => props.onComment?.()}
        >
          <MessageSquare {...ICON} />
          Comment
        </button>
        <button
          type="button"
          class={styles.close}
          aria-label="Close"
          title="Close (Esc)"
          onClick={() => props.onClose?.()}
        >
          <X {...ICON} />
        </button>
      </header>
      <div class={styles.stage}>
        <div class={styles.device} style={{ width: `${props.width}px` }}>
          <div
            class={styles.screen}
            data-fixed={props.height > 0 ? '' : undefined}
            style={props.height > 0 ? { height: `${props.height}px` } : undefined}
          >
            <div class={styles.page}>
              {props.children}
              <div class={styles.overlay}>{props.overlay}</div>
            </div>
          </div>
          <span
            class={styles.handleX}
            role="presentation"
            title="Drag to resize"
            onPointerDown={(e) =>
              drag(e, props.width, 'x', 2, (w) => props.onSize?.(w, props.height))
            }
          />
          <Show when={props.height > 0}>
            <span
              class={styles.handleY}
              role="presentation"
              title="Drag to resize"
              onPointerDown={(e) =>
                drag(e, props.height, 'y', 1, (h) => props.onSize?.(props.width, h))
              }
            />
          </Show>
        </div>
      </div>
    </div>
  )
}
