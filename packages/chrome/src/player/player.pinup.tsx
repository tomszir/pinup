import { defineBoard } from '@zvirb/pinup-solid'
import { projectLanguages, projectThemes } from '../fixtures.ts'
import { MiniScreen } from '../mini-screen/mini-screen.tsx'
import { Pin } from '../pin/pin.tsx'
import { Player, type PlayerDevice, type PlayerProps } from './player.tsx'

const devices: PlayerDevice[] = [
  { id: 'desktop', label: 'Desktop', width: 1280, height: 860 },
  { id: 'tablet', label: 'Tablet', width: 834, height: 1112 },
  { id: 'mobile', label: 'Mobile', width: 390, height: 844 },
]

const base: Omit<PlayerProps, 'children' | 'width' | 'height'> = {
  title: 'Mobile',
  board: 'Feed',
  devices,
  themes: projectThemes.filter((t) => t.id !== 'all'),
  theme: 'light',
  languages: projectLanguages.filter((l) => l.id !== 'all'),
  language: 'en',
}

const frame = { position: 'relative', height: 'var(--pinup-vh)' } as const

export default defineBoard({
  title: 'Player',
  group: 'Canvas',
  note: 'One artboard at 100%, with its real controls: ▶ on an artboard opens it. Esc closes.',
  order: 1,
  artboards: [
    {
      id: 'mobile',
      title: 'A phone screen',
      width: 1180,
      height: 760,
      render: () => (
        <div style={frame}>
          <Player {...base} width={390} height={560}>
            <MiniScreen kind="feed-mobile" />
          </Player>
        </div>
      ),
    },
    {
      id: 'commenting',
      title: 'Commenting, at a custom size',
      width: 1180,
      height: 760,
      render: () => (
        <div style={frame}>
          <Player
            {...base}
            title="Desktop"
            width={720}
            height={480}
            commenting
            overlay={
              <span style={{ left: '320px', top: '120px' }}>
                <Pin state="open" number={4} />
              </span>
            }
          >
            <MiniScreen kind="feed-desktop" />
          </Player>
        </div>
      ),
    },
  ],
})
