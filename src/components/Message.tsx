import { For, createSignal, flush } from 'solid-js'
import { render } from '@solidjs/web'
import type { Emoji, Message } from '../comments/message'

// Use the exact loaded resource so Chrome can share the animation with chat.
function renderEmoji({ image, label, animationSource }: Emoji) {
  const source = image.deref()
  if (!source) return label
  const fallback = document.createElement('span')
  fallback.className = 'pending-emoji'
  fallback.textContent = label
  function paint(img: HTMLImageElement) {
    if (!img.naturalWidth) return fallback
    const url = animationSource?.(img)
    if (url && img.isConnected && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const emote = document.createElement('img')
      emote.alt = label
      emote.setAttribute('aria-label', label)
      emote.draggable = false
      if (img.crossOrigin !== null) emote.crossOrigin = img.crossOrigin
      emote.onerror = () => emote.replaceWith(fallback)
      emote.referrerPolicy = 'no-referrer'
      emote.src = url
      return emote
    }
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 48
    canvas.setAttribute('role', 'img')
    canvas.setAttribute('aria-label', label)
    const ctx = canvas.getContext('2d')
    if (!ctx) return fallback
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    return canvas
  }
  if (source.naturalWidth) return paint(source)
  if (source.complete && source.currentSrc) return label
  source.addEventListener(
    'load',
    () => {
      if (fallback.isConnected) fallback.replaceWith(paint(source))
    },
    { once: true, signal: AbortSignal.timeout(5000) },
  )
  return fallback
}

interface Row {
  message: Message
  expires: number
}

export function mountRows(feed: HTMLElement) {
  const [rows, updateRows] = createSignal<Row[]>([])
  const dispose = render(
    () => (
      <For each={rows()}>
        {(row) => (
          <span
            class="msg"
            dir="auto"
            data-member={row.message.member || undefined}
            data-paid={row.message.paidColor ? true : undefined}
            style={{ '--paid-color': row.message.paidColor }}
          >
            {row.message.parts.map((part) => (typeof part === 'string' ? part : renderEmoji(part)))}
          </span>
        )}
      </For>
    ),
    feed,
  )
  function setRows(next: Row[]) {
    updateRows(next)
    // The feed measures and positions the new DOM nodes immediately after each update.
    flush()
  }
  return { rows, setRows, dispose }
}
