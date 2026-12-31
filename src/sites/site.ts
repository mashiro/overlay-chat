import type { Message } from '../comments/message'
export interface CommentReader {
  readonly title: string
  update(records: MutationRecord[]): void
  takeLive(limit: number): Message[]
  readonly available: boolean
  dispose?(): void
}
export function createHistory() {
  return new Set<string>()
}
export type CommentHistory = ReturnType<typeof createHistory>

export interface Site {
  player: string
  observeText?: boolean
  key(): string | undefined
  navigationEvent?: string
  videoIdentity?: { attribute: string; selector: () => string | undefined }
  subscribe(
    history: CommentHistory,
    onAvailabilityChange: () => void,
    onLive: () => void,
  ): CommentReader
}

export function isCurrentFrame(doc: Document | null) {
  const frame = doc?.defaultView?.frameElement as HTMLIFrameElement | null
  return frame?.isConnected && frame.contentDocument === doc
}
