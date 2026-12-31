import { place } from './layout'

type Rect = NonNullable<ReturnType<typeof place>>
const coordinates = new WeakMap<Element, Rect>()

// Only measure newly inserted popups. Keep existing ones stationary.
export function positionPopup(feed: HTMLElement, el: HTMLElement) {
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
  )
  if (!point) return false
  coordinates.set(el, point)
  el.style.translate = point.x + 'px ' + point.y + 'px'
  return true
}

export function scrollRows(feed: HTMLElement, gap: number) {
  const available = feed.clientHeight - 4
  let offset = 0
  let count = 0
  for (let node = feed.lastElementChild; node; node = node.previousElementSibling) {
    const el = node as HTMLElement
    const height = el.getBoundingClientRect().height
    if (count && offset + height > available) break
    el.style.transform = 'translateY(' + -offset + 'px)'
    offset += height + gap
    count++
  }
  return count
}

export function popupSizesUnchanged(feed: HTMLElement) {
  for (const child of feed.children) {
    const rect = coordinates.get(child)
    const el = child as HTMLElement
    if (!rect || rect.w !== el.offsetWidth || rect.h !== el.offsetHeight) return false
  }
  return true
}

export function resetPositions(feed: HTMLElement) {
  for (const el of feed.children) {
    coordinates.delete(el)
    const style = (el as HTMLElement).style
    style.translate = ''
    style.transform = ''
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
      duration: 80,
      easing: 'ease-out',
      fill: 'forwards',
    })
    fade.onfinish = () => el.remove()
  }
}
