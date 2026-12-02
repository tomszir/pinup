// What an agent did, the way a reviewer would say it: "Edit thread.module.css", "$ pnpm check".
// Every backend names its tools differently; they all end up as these few phrases.
import { isAbsolute, relative } from 'node:path'

export const clip = (text: string, max = 160): string => {
  const line = text.replace(/\s+/g, ' ').trim()
  return line.length > max ? `${line.slice(0, max - 1)}…` : line
}

/** A path as it reads from the project. */
export const fromRoot = (root: string, path: string): string =>
  isAbsolute(path) ? relative(root, path) || '.' : path

/** A shell command as it reads from the project: first line, no `cd <root> &&`, paths relative. */
export function shortCommand(root: string, command: string): string {
  const first = command.split('\n')[0] ?? ''
  const prefix = `${root.replace(/\/$/, '')}/`
  return (
    first
      // Codex wraps commands in a login shell: `bash -lc 'pnpm check'`.
      .replace(/^\s*(?:\/\S+\/)?(?:ba|z)?sh\s+-l?c\s+(['"])(.*)\1\s*$/, '$2')
      .replace(/^\s*cd\s+("[^"]*"|'[^']*'|\S+)\s*(&&|;)\s*/, '')
      .replaceAll(prefix, '')
      .replaceAll(root, '.')
  )
}

export const commandStep = (root: string, command: string): string =>
  `$ ${clip(shortCommand(root, command), 100)}`

/** One tool call, by kind. Backends map their own tool names onto these. */
export function toolStep(
  root: string,
  kind: 'edit' | 'write' | 'read' | 'search' | 'find' | 'run' | 'other',
  detail: string,
): string {
  switch (kind) {
    case 'edit':
      return `Edit ${fromRoot(root, detail)}`
    case 'write':
      return `Write ${fromRoot(root, detail)}`
    case 'read':
      return `Read ${fromRoot(root, detail)}`
    case 'search':
      return `Search "${clip(detail, 60)}"`
    case 'find':
      return `Find ${clip(detail, 60)}`
    case 'run':
      return commandStep(root, detail)
    default:
      return clip(detail, 80)
  }
}

const str = (value: unknown): string => (typeof value === 'string' ? value : '')

/** Claude Code's tools. */
export function describeTool(root: string, name: string, input: Record<string, unknown>): string {
  const file = str(input['file_path'])
  switch (name) {
    case 'Edit':
    case 'MultiEdit':
      return toolStep(root, 'edit', file)
    case 'Write':
      return toolStep(root, 'write', file)
    case 'Read':
      return toolStep(root, 'read', file)
    case 'Bash':
      return toolStep(root, 'run', str(input['command']))
    case 'Grep':
      return toolStep(root, 'search', str(input['pattern']))
    case 'Glob':
      return toolStep(root, 'find', str(input['pattern']))
    default:
      return name
  }
}

/** Gemini CLI's tools. */
export function describeGeminiTool(
  root: string,
  name: string,
  input: Record<string, unknown>,
): string {
  const file = str(input['file_path']) || str(input['absolute_path']) || str(input['path'])
  switch (name) {
    case 'replace':
    case 'edit':
      return toolStep(root, 'edit', file)
    case 'write_file':
      return toolStep(root, 'write', file)
    case 'read_file':
    case 'read_many_files':
      return toolStep(root, 'read', file || str(input['paths']))
    case 'run_shell_command':
      return toolStep(root, 'run', str(input['command']))
    case 'search_file_content':
    case 'grep':
      return toolStep(root, 'search', str(input['pattern']))
    case 'glob':
      return toolStep(root, 'find', str(input['pattern']))
    case 'list_directory':
      return `List ${fromRoot(root, file)}`
    default:
      return name
  }
}
