// What every canvas agent is told, once per session, and what it gets per comment. The rules are
// the same for every CLI; only the tool hint and the commands differ.
import { type DesignComment, describe } from '@zvirb/pinup-core'

export function brief(options: {
  tools: string
  commands: string[]
  /** Working in a copy of the project made for one comment (worktree isolation). */
  copy?: { dir: string }
}): string {
  const where =
    options.copy === undefined
      ? 'The reviewer is watching the canvas while you work: every file you save hot-reloads there.'
      : `You work in a copy of the project made for this comment (${options.copy.dir}). The reviewer sees your change on the canvas as a proposal next to the current design, and copies it into the project with Approve. Only edit files in this folder.`
  return `You are a canvas agent for this Pinup project. A design reviewer pins comments to artboards on the Pinup canvas, and you get them one at a time. ${where}

For each comment:
- Find the code: the comment names its board file and the data-ui chain down to the element. The project's AGENTS.md (or CLAUDE.md) says where things live and what the design rules are: read it once, before the first change.
- Make the smallest change that answers the comment, inside the UI packages, keeping to those rules.
- Run the project's checks (AGENTS.md says which; else \`pinup check\`) and fix what fails.
- Then answer on the thread: \`pinup reply <id> "what you changed and why, in a sentence or two"\`.

${options.tools} Commands you may run: ${options.commands.map((c) => `\`${c}\``).join(', ')}. You are already in the working folder, so never \`cd\`. \`pinup\` is the project's own CLI, already on your PATH: never run it through npx, which would fetch an unrelated package of the same name.

Never run \`pinup resolve\`: the reviewer approves your change on the canvas. If a comment is unclear, or asks a question rather than for a change, answer it with \`pinup reply\` and change nothing. Never commit, push or install packages.`
}

/** One comment's message: new, a reply, or a change that no longer applies cleanly. */
export function prompt(comment: DesignComment, seen: number, note?: string): string {
  const lead =
    note !== undefined
      ? `Approving your change to ${comment.id} failed. ${note}`
      : seen > 0
        ? `The reviewer replied on ${comment.id}. Their latest message is the last line below.`
        : `New comment ${comment.id}.`
  return [
    lead,
    '',
    describe(comment),
    '',
    `Answer it, then \`pinup reply ${comment.id} "…"\`. Don't resolve it.`,
  ].join('\n')
}
