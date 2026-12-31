import { createCollector, mutations } from '../comments/collector'
import { inbox } from '../comments/inbox'
import { isCurrentFrame } from './site'
import { createHyperChat } from './hyperchat'

const paidRows = 'yt-live-chat-paid-message-renderer, yt-live-chat-paid-sticker-renderer'
const membershipRows = [
  'yt-live-chat-membership-item-renderer',
  'ytd-sponsorships-live-chat-gift-purchase-announcement-renderer',
  'ytd-sponsorships-live-chat-gift-redemption-announcement-renderer',
].join(',')

function paidColor(row: Element) {
  const style = getComputedStyle(row)
  for (const key of [
    '--yt-live-chat-paid-message-primary-color',
    '--yt-live-chat-paid-sticker-chip-background-color',
    '--yt-live-chat-paid-sticker-background-color',
  ]) {
    const color = style.getPropertyValue(key).trim()
    if (CSS.supports('color', color)) return color
  }
  const card = row.querySelector('#header, #card, #purchase-amount-chip') ?? row
  const color = getComputedStyle(card).backgroundColor
  return color === 'rgba(0, 0, 0, 0)' ? '#2196f3' : color
}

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
        paidRows,
        membershipRows,
      ].join(','),
      markers(row) {
        const paid = row.matches(paidRows)
        const member =
          row.matches(membershipRows) ||
          row.getAttribute('author-type') === 'member' ||
          !!row.querySelector(
            '#author-name.member, #author-name[author-type="member"], yt-live-chat-author-badge-renderer[type="member"]',
          )
        return { member, paidColor: paid ? paidColor(row) : undefined }
      },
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
