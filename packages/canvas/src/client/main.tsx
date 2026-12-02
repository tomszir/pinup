// The canvas page: every board file's artboards, grouped and laid out on one infinite board, in a
// shell made of @zvirb/pinup-chrome. Boards arrive from `virtual:pinup` (see ../vite.ts); editing one
// re-renders the board in place, and editing a component hot-reloads through its framework's HMR.
import '@zvirb/pinup-chrome/styles.css'
import '../canvas.css'
import { config } from 'virtual:pinup'
import { render } from 'solid-js/web'
import { load } from './api.ts'
import { App } from './app.tsx'
import { adaptStyles } from './styles.ts'

if (config.adaptCss) adaptStyles()
render(() => <App />, document.body)
void load()
