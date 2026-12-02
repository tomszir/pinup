# Design rules

Rules for anyone, person or agent, who writes UI in a Pinup project. Paste them into `AGENTS.md`
or `CLAUDE.md` (`pinup rules >> AGENTS.md`). They are short on purpose: each one is a decision
already made, so nobody makes it again.

`pinup check` enforces what a machine can see (tokens, contrast pairings, literal colours and
radii, and container queries with `containerQueries: true`). The canvas's **Checks** (press R) shows what only rendering reveals:
the contrast of every text run on what is really behind it, text under 12px, targets under
24px, clipped text, over-long lines, controls with no name. The rest is review.

## 1. Tokens are the design

- Every colour, space, radius, shadow, duration and type style comes from the project's
  `tokens.json`, through its generated CSS variables (`var(--<prefix>-color-ink)`). Never a
  literal. If a value is missing, add a token; don't inline it. A line that really needs a
  literal says why with `pinup-allow` in a comment.
- Colours are named by **role**, not hue: `bg`, `surface`, `surface-2`, `ink`, `ink-2`,
  `ink-3`, `line`, `line-strong`, `accent`, `on-accent`, `accent-ink`, `danger`, `on-danger`,
  `danger-ink`, `success-ink`, `warning-ink`, `focus`. Use the one that matches the job, not the
  one that looks right in light mode.
  - Text goes in `ink*` or `*-ink`. Never `accent` or `line` for text.
  - Text on a fill uses its pair: `on-accent` on `accent`, `on-danger` on `danger`.
  - `line` is decoration only. The edge of an input, checkbox or outline button is
    `line-strong`, which is 3:1.
  - A colour a project adds says its role in `$extensions.pinup.role`, so it is checked too.
- Every combination the roles allow is contrast-checked in every theme by `pinup tokens`: text
  4.5:1 on every surface, control edges and fills 3:1, each `on-*` 4.5:1 on its fill. A
  surface must also stand out from the surfaces it sits on (`over`): a card that disappears
  into its page is a bug, not a style. Translucent colours are composited before checking.
- Fix a design-wide problem in `tokens.json`, not in a component.

## 2. Space and shape

- Space comes from the 4px scale only: `space-1` (4), `2` (8), `3` (12), `4` (16), `5`, `6`,
  `8`, `10`, `12`, `16`. Related things sit closer together than unrelated ones: the gap inside
  a group is smaller than the gap between groups.
- Four radii: `radius-sm` for chips, badges and small controls; `radius-md` for buttons, inputs
  and rows; `radius-lg` for cards, panels and popovers; `radius-full` for pills and avatars.
  Pick by what the element is, not one radius for everything.
- **Nested corners are concentric**: inner radius = outer radius - the padding between them
  (`calc(var(--radius-lg) - var(--space-1))`), never larger than the outer one.
- Pick a border **or** a shadow for a surface, not heavy amounts of both. On dark themes,
  shadows disappear: separate with a lighter surface or a hairline.
- Controls are at least `size-control-sm` (24px) in both directions, and `size-target` (44px)
  on touch. If an icon must look smaller, pad its hit area; don't shrink the target.

## 3. Type

- Six roles, from `type.*`: `caption`, `body`, `label`, `heading`, `title`, `display`. Set
  them with the shorthand (`font: var(--<prefix>-font-body)`), not piecemeal sizes.
- Nothing is smaller than 12px. Reading text on the web is 16px or more, and inputs are 16px
  or more (iOS zooms in on anything smaller).
- Body line height is 1.4 to 1.7 times the size; headings 1.1 to 1.3. Reading text is capped at
  about `65ch` wide.
- Make secondary text quieter with colour (`ink-2`, `ink-3`) or size, not by thinning the
  weight. Emphasis is weight 600 to 700. Use at most 3 weights.
- Headings get `text-wrap: balance`, paragraphs `text-wrap: pretty`. Numbers that change or
  line up (counts, prices, tables, timers) get `font-variant-numeric: tabular-nums`.
- Capitals only for a few words, tracked out slightly (+0.05em). No tracked uppercase eyebrow
  label on every section.
- Real punctuation: curly quotes, the ellipsis character (…), and non-breaking spaces between a
  number and its unit.

## 4. Readability and accessibility

- **No background on a background that you can't read.** Text on a tinted chip, a hovered row,
  a selected item or an image still needs 4.5:1 against what is actually behind it. Check the
  canvas's Checks before calling anything done.
- Never dim content with `opacity`: it drops the text below 4.5:1. A disabled or de-emphasised
  state changes its colours to tokens that still pass (`ink-3` on `surface-2`).
- Colour is never the only signal. An error, a status, a selection or a chart series also has
  text, an icon or a shape.
- Every interactive thing has hover, active, `:focus-visible` (a 2px `focus` ring, never
  `outline: none` without a replacement), disabled and, where it applies, loading states.
- Every input has a visible label. A placeholder is an example (`e.g. ada@example.com`), never
  the label.
- Icon-only buttons have an `aria-label` and a tooltip. Images have `alt` (`alt=""` if
  decorative). Decorative icons are `aria-hidden`.
- Honour `prefers-reduced-motion`: remove movement, keep opacity fades.
- Sticky headers and footers never cover the focused element.

## 5. Languages

- Every user-visible string comes from the locale, never hard-coded in a component. Components
  take their strings as props or from the app's i18n layer, so a board can show each language.
- Design for the longest language, not English. Labels wrap; they don't clip. A fixed-width
  button that only fits English is a bug. Check **All languages** on the canvas before calling a
  component done; Checks flags clipped text in every language on the board.
- Use logical properties (`margin-inline-start`, `padding-inline`, `inset-inline-end`), so
  right-to-left languages work without a second stylesheet.
- Format numbers, dates and currencies with `Intl`, in the locale's own conventions.
- Brand names and code are wrapped in `translate="no"`.

## 6. States and behaviour

- Every view that shows data has five states, each on a board: empty, loading, error, partial
  and full. An empty state says why it's empty and offers the next step as a button.
- Loading feedback follows the wait: nothing under 0.1s; a subtle change up to 1s; a skeleton
  that matches the final layout up to 10s; past 10s, progress and a way to cancel. Show a
  spinner only after 150 to 300ms, and keep it at least 300ms once shown.
- Every async action has an end: a timeout that turns into an error with a retry.
- Validate a field when the user leaves it, not while they type. Clear the error as soon as it's
  fixed. Errors sit next to the field, say what is wrong and how to fix it, in plain words, and
  keep what was typed. On submit, focus the first invalid field.
- Keep the submit button enabled; show what's missing when it's pressed. Disable it only while
  the request is in flight.
- Modals are for decisions that would otherwise lose work or can't be undone. No modal on page
  load.
- Motion explains a change of state. 100 to 300ms (exits shorter than entrances), with
  `motion.*` tokens. Animate `transform` and `opacity` only; never `transition: all`. No bounce
  or elastic easing on interface chrome.
- Reserve space for images and late content (`width` and `height` on every image), so nothing
  jumps.

## 7. Copy

- Buttons say what they do: "Save changes", "Delete project", not "Submit" or "OK". A menu item
  that opens a dialog ends with "…" ("Rename…").
- Specific beats clever. "Card number is 16 digits, you entered 15" beats "Invalid input". Error
  messages blame the system, not the user, and are never jokes.
- One case style everywhere (sentence case by default).
- No slogans the product team wouldn't say out loud ("Supercharge your workflow"), no invented
  numbers ("10× faster", "99.9%"), no fake testimonials or logo walls.

## 8. Not generic

What makes an interface look generated, and what to do instead:

| Avoid                                                                       | Instead                                                            |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| A purple-to-blue gradient as a background, button or text fill              | One dominant colour and one sharp accent, from the tokens          |
| Gradient-clipped headings and stat numbers                                  | Solid `ink`; emphasis through size and weight                      |
| The same radius and shadow on every box; cards inside cards                 | The radius scale by element type; flat sections separated by space |
| A coloured stripe down one side of a rounded card                           | A status icon and words                                            |
| Hero, subline, two buttons, three identical icon-over-heading feature cards | A layout shaped by the content; the most important thing biggest   |
| Everything centred                                                          | Left-aligned text; centre only one to three short lines            |
| One font that's the default of every tool, as the only typeface             | The project's own `font.family.sans`, used with a clear type scale |
| Glassmorphism everywhere, neon glows on dark                                | Solid surfaces; dark themes lift by lighter surfaces               |
| Sparkle icons for "AI", emoji as section icons, pulsing "New" badges        | Words, and an icon from the project's one icon set where it helps  |
| The same fade-in on every element, hover-zoom on every image                | One motion that explains a state change                            |

Before calling a screen done, ask: where does the eye go first, and should it? Does it work at
320px and in the longest language? Would it still look like this product with the logo removed?

## 9. On the canvas

- Every component has a `<name>.pinup.tsx` board next to it: each variant, each state, each
  size it is used at. A screen's board shows its five states.
- Look at the board in **All themes** and **All languages** before calling anything done, and
  leave Checks at zero, or pin the ones you can't fix as comments with a reason.
- A reviewer's comment is the brief. Resolve it with what changed (`pinup resolve <id> "..."`);
  if you disagree, reply (`pinup reply <id> "..."`) instead.
