import { defineBoard } from '@zvirb/pinup-solid'
import { CodeNote } from '../code-note/code-note.tsx'
import { SampleButton, VariantMatrix } from './variant-matrix.tsx'

const CODE = `import { defineBoard, matrix } from '@zvirb/pinup-react'

export default defineBoard({
  title: 'Button',
  artboards: [
    matrix('states', {
      rows: { variant: ['primary', 'quiet', 'danger'] },
      cols: { state: ['rest', 'hover', 'disabled', 'loading'] },
      render: (props) => <Button {...props}>Post</Button>,
    }),
  ],
})`

const ALT = `On the canvas, without code:

  Alt-drag an artboard      duplicate it as a variant draft
  type what should differ   "bigger, outline only"
  → a comment for the agent, who adds the
    variant to the board file and resolves it`

export default defineBoard({
  title: 'Variants',
  group: 'Making variants',
  note: 'Two prop axes become a grid. One line per axis, not one artboard per combination.',
  artboards: [
    {
      id: 'matrix',
      title: 'Matrix artboard',
      width: 720,
      render: () => (
        <div style={{ padding: '24px' }}>
          <VariantMatrix
            rows={{ name: 'variant', values: ['primary', 'quiet', 'danger'] }}
            cols={{ name: 'state', values: ['rest', 'hover', 'disabled', 'loading'] }}
            cell={(variant, state) => <SampleButton variant={variant} state={state} />}
          />
        </div>
      ),
    },
    {
      id: 'api',
      title: 'Board file',
      width: 520,
      render: () => (
        <div style={{ padding: '24px' }}>
          <CodeNote title="button.pinup.tsx" code={CODE} />
        </div>
      ),
    },
    {
      id: 'alt-drag',
      title: 'From the canvas',
      width: 420,
      render: () => (
        <div style={{ padding: '24px' }}>
          <CodeNote title="Duplicate as variant" code={ALT} />
        </div>
      ),
    },
  ],
})
