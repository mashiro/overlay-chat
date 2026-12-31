import type { CommentReader } from '../sites/site'
import type { Message } from '../comments/message'
import type { View } from './view'
import { mountRows } from './message'
import type { Settings } from './preferences'
import { rowMetrics } from './layout'
import {
  fadeRemoved,
  popupSizesUnchanged,
  positionPopup,
  resetPositions,
  scrollRows,
} from './arrange'

export function createFeed(
  { host, $ }: View,
  settings: Settings,
  getReader: () => CommentReader | undefined,
  dragging: () => boolean,
) {
  const box = $('#box')
  const feed = $('#feed')
  const exits = $('#exits')
  const { rows, setRows, dispose } = mountRows(feed)
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  let motion: Animation | undefined
  let scrollCapacity = 1
  let gap = 0
  const popupLifetime = 10000

  function arrangeScroll() {
    const count = scrollRows(feed, gap)
    if (count < rows().length) setRows(rows().slice(-count))
  }

  function reflow(font: number) {
    const popup = settings.flow === 'popup'
    motion?.cancel()
    exits.replaceChildren()
    const changedMode = feed.classList.contains('pop') !== popup
    feed.classList.toggle('pop', popup)
    feed.classList.toggle('right', settings.frame.x > 0.5)
    const metrics = rowMetrics(feed.clientHeight, font, settings.flow, settings.densityLevel)
    gap = metrics.gap
    const wrapChanged = box.classList.contains('wrap') !== settings.wrap
    box.classList.toggle('wrap', settings.wrap)
    if (settings.wrap) feed.style.setProperty('--lines', String(metrics.lines))
    feed.style.setProperty('--row-padding', metrics.padding + 'px')
    if (popup && !changedMode && wrapChanged && popupSizesUnchanged(feed)) return
    if (changedMode && popup) {
      const expires = performance.now() + popupLifetime
      for (const row of rows()) row.expires = expires
    }
    resetPositions(feed)
    if (!popup) {
      scrollCapacity = metrics.capacity
      if (rows().length > scrollCapacity) setRows(rows().slice(-scrollCapacity))
      arrangeScroll()
      return
    }
    // Give the newest messages first choice of space when the frame shrinks.
    const visible = rows()
      .toReversed()
      .filter((_, index) =>
        positionPopup(feed, feed.children[rows().length - 1 - index] as HTMLElement),
      )
      .reverse()
    if (visible.length !== rows().length) setRows(visible)
  }

  function append(messages: Message[], now: number) {
    const popup = settings.flow === 'popup'
    const expires = now + popupLifetime
    const previous = popup && !reducedMotion.matches ? Array.from(feed.children) : undefined
    const incoming = messages.map((message) => ({ message, expires }))
    const next = [...rows(), ...incoming]
    setRows(popup ? next : next.slice(-scrollCapacity))
    if (!popup) {
      arrangeScroll()
      motion?.cancel()
      // Keep new live text fully visible even when arrivals interrupt the motion.
      if (!reducedMotion.matches && messages.length === 1) {
        motion = feed.animate([{ transform: 'translateY(4px)' }, { transform: 'translateY(0)' }], {
          duration: 120,
          easing: 'ease',
        })
      }
      return
    }
    const added = Array.from(feed.children).slice(-incoming.length)
    for (const el of added) {
      while (el.parentNode === feed && !positionPopup(feed, el as HTMLElement)) {
        setRows(rows().slice(1))
      }
    }
    if (previous) fadeRemoved(feed, exits, previous)
  }
  function tick() {
    const reader = getReader()
    if (dragging() || !reader || document.hidden || host.style.visibility === 'hidden') return
    const now = performance.now()
    if (settings.flow === 'popup' && rows().some((row) => row.expires <= now)) {
      const previous = Array.from(feed.children)
      setRows(rows().filter((row) => row.expires > now))
      if (!reducedMotion.matches) fadeRemoved(feed, exits, previous)
    }
    // Two popups may need the same space. Give each a frame before it can be displaced.
    const messages = reader.takeLive(settings.flow === 'popup' ? 1 : scrollCapacity)
    if (messages.length) append(messages, now)
  }
  return {
    tick,
    reflow,
    clear() {
      motion?.cancel()
      exits.replaceChildren()
      setRows([])
    },
    dispose() {
      motion?.cancel()
      dispose()
    },
  }
}
