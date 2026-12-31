import { inbox } from '../comments/inbox'
import type { Site } from './site'
import { createCollector } from '../comments/collector'

const emotes =
  'img.chat-line__message--emote, img.chat-line__message--emote-gigantified, [data-a-target="emote-name"] img, [data-test-selector="emote-button"] img'
const text =
  '[data-a-target="chat-message-text"], [data-a-target="chat-message-link"], .text-fragment, .mention-fragment, .link-fragment, .chat-line__message--cheer-amount'
const line =
  '.chat-line__message, .vod-message, .video-chat__message, .paid-pinned-chat-message-content-wrapper'
const entry = '.chat-scrollable-area__message-container > *'

const subscriptionNotice = '.user-notice-line, [data-test-selector="user-notice-line"]'
const subscriberBadge = /\bsubscriber\b|サブスクライバー|購読者/i
const subscription =
  /\b(?:resubscribed|subscribed|subscriptions?|sub gifts?|gifted (?:a|[\d,]+) subs?)\b|サブスク(?:ライブ|リプション|を|ギフト)/i

function isSubscriber(row: Element) {
  for (const badge of row.querySelectorAll(
    '.chat-badge, [data-a-target="chat-badge"], [data-a-target="chat-badge"] img',
  )) {
    if (badge.matches('[data-badge="subscriber"], [data-badge-id="subscriber"]')) return true
    for (const attr of ['alt', 'title', 'aria-label']) {
      if (subscriberBadge.test(badge.getAttribute(attr) ?? '')) return true
    }
  }
  // Only inspect the notice header. A viewer's own text is not a subscription signal.
  const event = row.closest(subscriptionNotice)
  if (!event) return false
  for (const node of event.childNodes) {
    if (node.nodeType === Node.ELEMENT_NODE && (node as Element).matches(line)) break
    if (node.contains(row) && row !== event) break
    if (subscription.test(node.textContent ?? '')) return true
  }
  return false
}

function markers(row: Element) {
  const cheer = row.querySelector('.chat-line__message--cheer-amount')
  let paidColor: string | undefined
  if (cheer) {
    const color = getComputedStyle(cheer).color
    paidColor = color === getComputedStyle(row).color ? '#9146ff' : color
  }
  return { member: isSubscriber(row), paidColor }
}

function messageBody(row: Element) {
  const body = row.querySelector(
    '[data-a-target="chat-line-message-body"], [data-test-selector="chat-line-message-body"], .message, .chat-line__message-body--highlighted',
  )
  if (body) return body
  // Older layouts put text and emotes in sibling nodes. Skip nested duplicates.
  const parts = Array.from(row.querySelectorAll(text + ', ' + emotes)).filter(
    (part) => !part.parentElement?.closest(text),
  )
  return parts.length ? parts : row
}

export const twitch: Site = {
  highlights: ['bitsColor', 'subscriberBorder'],
  player: '.video-player, [data-a-target="video-player"]',
  observeText: true,
  key: () => (location.pathname === '/' ? undefined : location.pathname),
  subscribe(history, _onAvailabilityChange, onLive) {
    const queue = inbox(onLive, history)
    const collect = createCollector(
      {
        row: [line, subscriptionNotice, '.room-message', entry].join(','),
        ignore:
          '.chat-author__display-name, .chat-line__username, .chat-line__username-container, .chat-badge, [data-a-target="chat-badge"], .chat-line__timestamp, button:not(:has(img)), [hidden], script, style',
        body: messageBody,
        markers,
        emojiSelector: emotes,
        animationSource(image) {
          const url = image.currentSrc
          return /^https:\/\/static-cdn\.jtvnw\.net\/emoticons\/v2\/[a-zA-Z0-9_-]+\/(default|animated)\/(light|dark)\/[0-9.]+(?:#.*)?$/.test(
            url,
          )
            ? url
            : undefined
        },
        id: (row) => row.id || row.getAttribute('data-id') || undefined,
      },
      queue,
    )
    return {
      title: 'Twitch',
      available: true,
      update: collect,
      takeLive: queue.take,
    }
  },
}
