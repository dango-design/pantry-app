/**
 * The words of a name, lowercased, with punctuation removed and a plural "s"
 * dropped, so "Eggs" and "egg" compare equal. Words of three letters or fewer
 * and words ending in "ss" keep their "s" ("gas", "Swiss").
 */
export function nameWords(name: string): string[] {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
    .map((word) => (word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word))
}
