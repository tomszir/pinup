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

/** A project's own mark, as `logo` in pinup.config. */
const logo = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><circle cx="10" cy="10" r="10" fill="#f97316"/><path d="M6 11.5c2.5 0 4-1.5 4-5 1.5 2 4 3 4 6a4 4 0 0 1-8 0" fill="#fff"/></svg>',
)}`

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
    {
      id: 'logo',
      title: "With the project's logo",
      note: 'logo in pinup.config: an image file in the project, or a URL',
      width: 1180,
      render: () => (
        <div style={pad}>
          <Toolbar {...base} logo={logo} />
        </div>
      ),
    },
  ],
})
