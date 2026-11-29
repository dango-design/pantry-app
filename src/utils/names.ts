// Comparing food names by whole words, ignoring case, punctuation, and plurals

// "tomatoes" and "potatoes" lose "es"; other plurals lose the "s"
function singular(word: string): string {
  if (word.length <= 3 || !word.endsWith('s') || word.endsWith('ss')) return word
  return word.endsWith('oes') ? word.slice(0, -2) : word.slice(0, -1)
}

// Lowercase words with a plural dropped, so "Eggs" and "egg" compare equal
function nameWords(name: string): string[] {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
    .map(singular)
}

/**
 * A name with case, punctuation, and plurals removed: "Eggs!" gives "egg".
 * Empty when the name has no letters a to z or digits.
 */
export function normalizeName(name: string): string {
  return nameWords(name).join(' ')
}

/** Same item name, ignoring case, punctuation, and plurals */
export function isSameName(a: string, b: string): boolean {
  const key = normalizeName(a)
  return key.length > 0 && key === normalizeName(b)
}

/**
 * Every word of `query` appears in `name`: "milk" is in "Almond Milk", but
 * "egg" is not in "Eggplant". False when `query` has no words.
 */
export function nameContains(name: string, query: string): boolean {
  const words = new Set(nameWords(name))
  const queryWords = nameWords(query)
  return queryWords.length > 0 && queryWords.every((word) => words.has(word))
}
