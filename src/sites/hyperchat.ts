import { createCollector, mutations } from '../comments/collector'
import type { Inbox } from '../comments/inbox'
import { isCurrentFrame } from './site'

export function createHyperChat(queue: Inbox) {
  const collect = createCollector(
    {
      // HyperChat can insert a batch from bottom to top.
      documentOrder: true,
      row: '.hyperchat-root .content .hover-highlight',
      markers(row) {
        const card = row.querySelector<HTMLElement>(':scope > .flex-col')
        const paid = card && card.querySelector('.rounded-t .float-right')
        return {
          paidColor: paid ? card.style.backgroundColor || '#2196f3' : undefined,
          member: !!row.querySelector('.text-member-light, .flex-col .clear-both'),
        }
      },
      body(row) {
        // Prefer the author's message to the membership or payment header.
        return (
          row.querySelector(
            'span.cursor-auto.align-middle:not(.float-right):not(.clear-both):not(.text-base)',
          ) ??
          row.querySelector('img.max-h-20') ??
          row.querySelector('span.cursor-auto.clear-both') ??
          row.querySelector('span.float-right')
        )
      },
      emojiSelector: 'img',
      // HyperChat keys rows internally but does not expose the message ID in the DOM.
      id: () => undefined,
    },
    queue,
  )

  let outer: Document | null = null
  let inner: Document | null = null
  const observer = new MutationObserver((records) => {
    if (isCurrentFrame(outer) && isCurrentFrame(inner)) collect(records)
  })

  function sync() {
    const frame = outer?.getElementById('hyperchat') as HTMLIFrameElement | null
    const doc = frame?.contentDocument
    const next = doc?.URL.startsWith('https://www.youtube.com/embed/hyperchat_embed?') ? doc : null
    if (next === inner) return
    observer.disconnect()
    inner = next
    if (inner) observer.observe(inner, mutations)
  }

  function loaded(event: Event) {
    if ((event.target as Element)?.id === 'hyperchat') sync()
  }

  function observe(doc: Document | null) {
    outer?.removeEventListener('load', loaded, true)
    outer = doc
    outer?.addEventListener('load', loaded, true)
    sync()
  }

  return {
    observe,
    sync,
    get active() {
      return inner !== null
    },
  }
}
