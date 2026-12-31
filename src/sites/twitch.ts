import { inbox } from '../comments/inbox'
import type { Site } from './site'
import { createCollector } from '../comments/collector'

const emotes =
  'img.chat-line__message--emote, img.chat-line__message--emote-gigantified, [data-a-target="emote-name"] img, [data-test-selector="emote-button"] img'
const text =
  '[data-a-target="chat-message-text"], [data-a-target="chat-message-link"], .text-fragment, .mention-fragment, .link-fragment, .chat-line__message--cheer-amount'
const notice = '.user-notice-line, [data-test-selector="user-notice-line"], .room-message'
const line =
  '.chat-line__message, .vod-message, .video-chat__message, .paid-pinned-chat-message-content-wrapper'
const entry = '.chat-scrollable-area__message-container > *'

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
  player: '.video-player, [data-a-target="video-player"]',
  observeText: true,
  key: () => (location.pathname === '/' ? undefined : location.pathname),
  subscribe(history, _onAvailabilityChange, onLive) {
    const queue = inbox(onLive, history)
    const collect = createCollector(
      {
        row: [line, notice, entry].join(','),
        ignore:
          '.chat-author__display-name, .chat-line__username, .chat-line__username-container, .chat-badge, [data-a-target="chat-badge"], .chat-line__timestamp, button:not(:has(img)), [hidden], script, style',
        body: messageBody,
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
