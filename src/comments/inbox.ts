import { maxPending } from './limits'
import type { Message } from './message'

export function inbox(onPending?: () => void, seen = new Set<string>()) {
  const pending: (Message | undefined)[] = []
  let head = 0
  let size = 0
  return {
    add(id: string | undefined, message: Message) {
      if (!message.parts.length || (id && seen.has(id))) return
      if (id) {
        seen.add(id)
        if (seen.size > 4000) seen.delete(seen.values().next().value!)
      }
      // When full, the next write replaces the oldest unread message.
      pending[(head + size) % maxPending] = message
      if (size === maxPending) head = (head + 1) % maxPending
      else {
        size++
        if (size === 1) onPending?.()
      }
    },
    take(limit: number) {
      const batch: Message[] = []
      while (size && batch.length < limit) {
        batch.push(pending[head]!)
        pending[head] = undefined
        head = (head + 1) % maxPending
        size--
      }
      if (size) onPending?.()
      return batch
    },
  }
}
export type Inbox = ReturnType<typeof inbox>
