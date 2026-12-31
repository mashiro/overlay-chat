import type { Message } from './message'

export function inbox(onPending?: () => void, seen = new Set<string>()) {
  const pending: Message[] = []
  let head = 0
  return {
    add(id: string | undefined, text: Message) {
      if (!text.length || (id && seen.has(id))) return
      if (id) {
        seen.add(id)
        if (seen.size > 4000) seen.delete(seen.values().next().value!)
      }
      pending.push(text)
      if (pending.length === 1) onPending?.()
    },
    take(limit: number) {
      if (!pending.length) return []
      const batch = pending.slice(head, head + limit)
      head += batch.length
      // Avoid shifting the whole backlog on every animation frame.
      if (head * 2 >= pending.length) {
        pending.splice(0, head)
        head = 0
      }
      if (pending.length) onPending?.()
      return batch
    },
  }
}
export type Inbox = ReturnType<typeof inbox>
