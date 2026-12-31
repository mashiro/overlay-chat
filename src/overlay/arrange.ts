import { place, type Position } from './layout'

type Rect = NonNullable<ReturnType<typeof place>>
const coordinates = new WeakMap<Element, Rect>()

// Only measure newly inserted popups. Keep existing ones stationary.
export function positionPopup(feed: HTMLElement, el: HTMLElement, pos: Position) {
  const occupied: Rect[] = []
  for (const sibling of feed.children) {
    const rect = coordinates.get(sibling)
    if (rect && sibling !== el) occupied.push(rect)
  }
  const point = place(
    feed.clientWidth,
    feed.clientHeight,
    el.offsetWidth,
    el.offsetHeight,
    occupied,
    pos,
  )
  if (!point) return false
  coordinates.set(el, point)
  el.style.transform = 'translate(' + point.x + 'px,' + point.y + 'px)'
  return true
}

export function scrollRows(feed: HTMLElement, spacing: number) {
  let index = 0
  for (let node = feed.lastElementChild; node; node = node.previousElementSibling) {
    const el = node as HTMLElement
    el.style.transform = 'translateY(' + -spacing * index + 'px)'
    index++
  }
}

export function resetPositions(feed: HTMLElement) {
  for (const el of feed.children) {
    coordinates.delete(el)
    el.removeAttribute('style')
  }
}

// Reuse detached popups (including canvases) without delaying the next message.
export function fadeRemoved(feed: HTMLElement, exits: HTMLElement, previous: Element[]) {
  const removed = previous.filter((el) => !el.parentNode)
  if (!removed.length && !exits.childElementCount) return
  const current = Array.from(feed.children, (el) => coordinates.get(el))
  exits.style.cssText = feed.style.cssText
  for (const el of [...exits.children, ...removed]) {
    const rect = coordinates.get(el)
    if (
      !rect ||
      current.some(
        (r) =>
          r &&
          r.x < rect.x + rect.w &&
          rect.x < r.x + r.w &&
          r.y < rect.y + rect.h &&
          rect.y < r.y + r.h,
      )
    ) {
      el.remove()
      continue
    }
    if (el.parentNode === exits) continue
    exits.append(el)
    const fade = el.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 150,
      easing: 'ease-out',
      fill: 'forwards',
    })
    fade.onfinish = () => el.remove()
  }
}
