// Opens a project file in the developer's editor, through Vite's own `/__open-in-editor` (it
// honours $LAUNCH_EDITOR, else finds the running editor).
export function openInEditor(file: string): void {
  void fetch(`/__open-in-editor?file=${encodeURIComponent(file)}`)
}
