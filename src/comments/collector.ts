import { readMessage, type Message, type MessageOptions } from './message'
import type { Inbox } from './inbox'
interface Source extends MessageOptions {
  row: string
  body: (row: Element) => Element | Element[] | null
  documentOrder?: boolean
  markers?(row: Element): Pick<Message, 'member' | 'paidColor'>
  id(row: Element): string | undefined
}
export const mutations = { childList: true, subtree: true, characterData: true }
export function createCollector(source: Source, queue: Inbox) {
  const processed = new WeakSet<Element>(),
    waiting = new WeakSet<Element>()

  function collect(records: MutationRecord[]) {
    const candidates = new Set<Element>()
    for (const change of records) {
      // Only retry incomplete rows first inserted during this subscription.
      const target = isElement(change.target) ? change.target : change.target.parentElement
      const parent = target?.closest<Element>(source.row)
      if (parent && waiting.has(parent)) candidates.add(parent)
      for (const node of change.addedNodes) {
        if (!isElement(node)) continue
        if (node.matches(source.row)) candidates.add(node)
        if (node.childElementCount) {
          for (const row of node.querySelectorAll<Element>(source.row)) candidates.add(row)
        }
      }
    }
    const rows =
      source.documentOrder && candidates.size > 1
        ? [...candidates].sort((a, b) =>
            a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
          )
        : candidates
    for (const row of rows) {
      if (processed.has(row) || !row.isConnected) continue
      // A list entry may wrap one or more independently rendered chat rows.
      if (row.querySelector(source.row)) continue
      const body = source.body(row)
      const value = body && readMessage(body, source)
      if (!value?.length) {
        waiting.add(row)
        continue
      }
      waiting.delete(row)
      processed.add(row)
      queue.add(source.id(row), { parts: value, ...source.markers?.(row) })
    }
  }
  return collect
}
// Elements from a chat iframe belong to another JavaScript realm.
function isElement(node: Node): node is Element {
  return node.nodeType === Node.ELEMENT_NODE
}
