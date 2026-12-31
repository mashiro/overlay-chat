import type { CommentReader } from '../sites/site'
import type { Message } from '../comments/message'
import type { View } from './view'
import { mountRows } from './message'
import type { Settings } from './preferences'
import { rowMetrics } from './layout'
import { fadeRemoved, positionPopup, resetPositions, scrollRows } from './arrange'

export function createFeed(
  { host, $ }: View,
  settings: Settings,
  getReader: () => CommentReader | undefined,
  dragging: () => boolean,
) {
  const feed = $('#feed')
  const exits = $('#exits')
  const { rows, setRows, dispose } = mountRows(feed)
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  let motion: Animation | undefined
  let capacity = settings.count
  let spacing = 0
  const popupLifetime = 10000

  function reflow() {
    const popup = settings.flow === 'popup'
    exits.replaceChildren()
    motion?.cancel()
    const changedMode = feed.classList.contains('pop') !== popup
    feed.classList.toggle('pop', popup)
    feed.classList.toggle('right', settings.free ? settings.free.x > 0.5 : settings.pos % 3 === 2)
    feed.style.fontSize = settings.font + 'px'
    const metrics = rowMetrics(
      feed.clientHeight,
      settings.font,
      settings.flow,
      settings.sideDensity,
    )
    spacing = metrics.step
    feed.style.setProperty('--row-padding', metrics.padding + 'px')
    capacity = popup ? settings.count : metrics.capacity
    if (rows().length > capacity) setRows(rows().slice(-capacity))
    if (changedMode && popup) {
      const expires = performance.now() + popupLifetime
      for (const row of rows()) row.expires = expires
    }
    resetPositions(feed)
    if (!popup) {
      scrollRows(feed, spacing)
      return
    }
    const visible = rows().filter((_, index) =>
      positionPopup(feed, feed.children[index] as HTMLElement),
    )
    if (visible.length !== rows().length) setRows(visible)
  }

  function append(messages: Message[], now: number) {
    const popup = settings.flow === 'popup'
    const previous = popup && !reducedMotion.matches ? Array.from(feed.children) : undefined
    const expires = now + popupLifetime
    const incoming = messages.map((message) => ({ message, expires }))
    setRows([...rows(), ...incoming].slice(-capacity))
    if (!popup) {
      scrollRows(feed, spacing)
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
    const messages = reader.takeLive(settings.flow === 'popup' ? 1 : capacity)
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
