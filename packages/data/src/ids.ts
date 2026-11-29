// Record ids. Every record the app creates gets a uuid v4, so the same id is
// valid in the store, in the outbox and in a Postgres uuid column.

let generator: (() => string) | null = null

/** Set by configurePantryData. */
export function setIdGenerator(next: () => string): void {
  generator = next
}

/** A new uuid v4 from the configured generator. */
export function newId(): string {
  return generator ? generator() : fallbackUuid()
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID.test(value)
}

// Used only before configurePantryData has run (for example a story that
// renders without setup). Math.random is not cryptographically strong, but
// these ids only need to be unique, not secret.
function fallbackUuid(): string {
  const hex = '0123456789abcdef'
  let out = ''
  for (let i = 0; i < 36; i++) {
    if (i === 8 || i === 13 || i === 18 || i === 23) out += '-'
    else if (i === 14) out += '4'
    else if (i === 19) out += hex[8 + Math.floor(Math.random() * 4)]
    else out += hex[Math.floor(Math.random() * 16)]
  }
  return out
}
