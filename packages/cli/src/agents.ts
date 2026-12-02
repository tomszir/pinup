// `pinup agents`: the review loop and the design rules, as one section to paste into AGENTS.md
// or CLAUDE.md.
import type { Loaded } from './config.ts'
import { rules } from './rules.ts'

export function agents({ config }: Loaded): string {
  const ui = config.boundary.ui.map((dir) => `\`${dir}\``).join(', ')
  const file = config.comments ?? 'design/comments.json'
  const tokens = config.tokens
  const tokenRule =
    tokens === undefined
      ? ''
      : `- Colours, space, radii, type and motion come from \`${tokens.source}\` via \`var(--${tokens.prefix}-*)\`.
  Edit the tokens, then \`pinup tokens\`; never edit \`${tokens.css}\`.
`
  const locales =
    config.locales === undefined || config.locales.length === 0
      ? ''
      : `- The UI ships in ${config.locales.map((l) => `${l.label} (\`${l.id}\`)`).join(', ')}. No hard-coded strings; check
  "All languages" on the canvas.
`
  return `## Design review (Pinup)

UI lives in ${ui}: presentational components that take data and callbacks as props. Apps import
them and do the routing, data and state. Every component, screen and state is on the Pinup canvas
(\`pinup dev\`), where the reviewer pins comments. Comments land in \`${file}\`.

1. \`pinup comments\` lists open comments: the board file, the artboard, the \`data-ui\` chain
   (\`Screen:Home > PostCard > Avatar\`), an element path, the text there, and the theme.
2. The board file is where to start. A \`data-ui\` name maps to a component folder:
   \`PostCard\` is \`<ui package>/src/post-card/\`.
3. Fix it. A colour, size or spacing problem is usually a design token, not a component edit.
4. \`pinup resolve <id> "what changed"\` resolves it with a reply. Use \`pinup reply <id> "..."\`
   to ask or disagree. The canvas updates live.

Never resolve a comment without saying what changed. Never delete comments.

### Rules for UI code (\`pinup check\` enforces them)

- UI never imports an app, a router or a data layer. Props in, events out.
- Every component root sets \`data-ui="<Name>"\`; screens use \`data-ui="Screen:<Name>"\`.
- Lay out with \`@container\`, never width \`@media\` queries: artboards are containers.
- Heights use \`var(--pinup-vh, 100svh)\`, never bare \`vh\`.
- Scope theme tokens to the theme attributes (\`[data-theme="dark"]\`), never only \`:root\`.
- A new component gets a \`<name>.pinup.tsx\` board next to it, showing each variant and state.
${tokenRule}${locales}
${rules()
  .replace(/^# Design rules/m, '## Design rules')
  .replace(/^## (\d)/gm, '### $1')}`
}
