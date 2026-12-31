import { createCollector, mutations } from '../comments/collector'
import { inbox } from '../comments/inbox'
import { isCurrentFrame } from './site'
import { createHyperChat } from './hyperchat'

export function createYouTubeChat(seen: Set<string>, onLive: () => void) {
  const queue = inbox(onLive, seen)
  const collect = createCollector(
    {
      ignore:
        '#author-name, #author-photo, #timestamp, #author-badges, button, [hidden], script, style',
      emojiSelector: 'img.emoji, img[data-emoji-id], #sticker img, img#sticker, #gift-image img',
      id: (row) => row.id || row.getAttribute('data-id') || undefined,
      row: [
        'yt-live-chat-item-list-renderer #items > *',
        'yt-live-chat-text-message-renderer',
        'yt-live-chat-paid-message-renderer',
        'yt-live-chat-membership-item-renderer',
        'yt-live-chat-paid-sticker-renderer',
        'ytd-sponsorships-live-chat-gift-purchase-announcement-renderer',
        'ytd-sponsorships-live-chat-gift-redemption-announcement-renderer',
      ].join(','),
      body(row) {
        const message = row.querySelector('#message')
        if (message?.textContent?.trim() || message?.querySelector('img')) return message
        return (
          row.querySelector('#sticker img, img#sticker, #gift-image img') ??
          row.querySelector('#header-primary-text, #primary-text') ??
          row.querySelector('#header-subtext, #purchase-amount, #purchase-amount-chip, #text') ??
          (row.parentElement?.id === 'items' ? row : null)
        )
      },
    },
    queue,
  )
  const hyper = createHyperChat(queue)

  let outer: Document | null = null
  const observer = new MutationObserver((records) => {
    if (!isCurrentFrame(outer)) return
    hyper.sync()
    if (!hyper.active) collect(records)
  })

  function observe(doc: Document | null) {
    observer.disconnect()
    outer = doc
    hyper.observe(doc)
    if (doc) observer.observe(doc, mutations)
  }

  return {
    observe,
    take: queue.take,
  }
}
