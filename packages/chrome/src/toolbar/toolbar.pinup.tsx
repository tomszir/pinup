import { defineBoard } from '@zvirb/pinup-solid'
import { people, projectLanguages, projectThemes } from '../fixtures.ts'
import { Toolbar, type ToolbarProps } from './toolbar.tsx'

const base: ToolbarProps = {
  name: 'Chirp',
  branch: 'feat/feed',
  themes: projectThemes,
  theme: 'light',
  languages: projectLanguages,
  language: 'en',
  failing: 2,
  zoom: 0.62,
  mode: 'light',
  people: [people.ieva, people.marta, people.agent],
  open: 3,
  panelOpen: true,
}

const pad = { padding: 'var(--pu-space-5)' }

export default defineBoard({
  title: 'Toolbar',
  group: 'Navigation',
  note: 'View on the left (theme, language), actions on the right. No page tabs.',
  artboards: [
    {
      id: 'default',
      title: 'Default',
      width: 1180,
      render: () => (
        <div style={pad}>
          <Toolbar {...base} />
        </div>
      ),
    },
    {
      id: 'commenting',
      title: 'Commenting',
      width: 1180,
      render: () => (
        <div style={pad}>
          <Toolbar {...base} commenting />
        </div>
      ),
    },
    {
      id: 'all-languages',
      title: 'All themes, all languages, checks open and passing',
      width: 1180,
      render: () => (
        <div style={pad}>
          <Toolbar {...base} theme="all" language="all" checking failing={0} />
        </div>
      ),
    },
    {
      id: 'bare',
      title: 'No branch, no locales, nobody else here',
      width: 1180,
      render: () => (
        <div style={pad}>
          <Toolbar {...base} branch={undefined} languages={[]} people={[]} open={0} />
        </div>
      ),
    },
  ],
})
