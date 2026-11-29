// Small text helpers every tab uses. Owned by the app shell.

/** "1 item", "3 items". Pass `many` for a word that does not just add an s. */
export function plural(count: number, word: string, many = `${word}s`): string {
  return `${count} ${count === 1 ? word : many}`
}

/** "today" becomes "Today" */
export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}
