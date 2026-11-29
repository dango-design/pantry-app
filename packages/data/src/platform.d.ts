// Globals that exist in browsers, Node and React Native (Hermes) alike. The
// package's tsconfig has no DOM or Node types, so they are declared here.
// Do not add window, document, localStorage or anything else that only one
// platform has: pass it in through configurePantryData instead.

declare function setTimeout(callback: () => void, ms?: number): unknown
declare function clearTimeout(handle: unknown): void

declare const console: {
  log(...args: unknown[]): void
  warn(...args: unknown[]): void
  error(...args: unknown[]): void
}

// The fetch API, as far as @allergy/food-data uses it for barcode lookups.
// Browsers and React Native both have it. (React Native's URLSearchParams is
// incomplete without react-native-url-polyfill, which the phone app installs
// for supabase-js anyway.)
interface AbortSignal {
  readonly aborted: boolean
}

declare class AbortController {
  readonly signal: AbortSignal
  abort(reason?: unknown): void
}

interface FetchResponse {
  readonly ok: boolean
  readonly status: number
  text(): Promise<string>
  json(): Promise<unknown>
}

declare function fetch(
  url: string,
  init?: { method?: string; headers?: Record<string, string>; body?: string; signal?: AbortSignal },
): Promise<FetchResponse>

declare class URLSearchParams {
  constructor(init?: Record<string, string> | string)
  append(name: string, value: string): void
  set(name: string, value: string): void
  toString(): string
}
