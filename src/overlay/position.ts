import type { Preferences } from './preferences'
import type { View } from '../components/View'
import * as layout from './layout'
interface Drag {
  id: number
  x: number
  y: number
  resize: layout.Grip | null
  g: layout.Geometry
  preview?: layout.Layout
  frame?: layout.Frame
}
export function bindPosition(
  { host, box, targets, grips }: View,
  { settings, update, save }: Preferences,
  draw: () => void,
) {
  let drag: Drag | undefined
  let motion: Animation | undefined
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const geometry = (frame = settings.frame) =>
    layout.geometry(frame, host.clientWidth, host.clientHeight)
  function positionBox(frame: layout.Frame, animate = false) {
    const g = geometry(frame)
    host.style.visibility = g.W < 200 || host.clientHeight < 90 ? 'hidden' : 'visible'
    const next = {
      left: g.left + 'px',
      top: g.top + 'px',
      width: g.w + 'px',
      height: g.h + 'px',
    }
    if (animate && !reducedMotion.matches) {
      // Start at the visible bounds, including any interrupted transition.
      const { left, top, width, height } = getComputedStyle(box)
      motion?.cancel()
      Object.assign(box.style, next)
      // The implicit end follows the pointer when leaving a snap target.
      motion = box.animate([{ left, top, width, height }, {}], {
        duration: 160,
        easing: 'ease-out',
      })
      motion.onfinish = (event) => {
        if (event.target !== motion) return
        motion = undefined
        if (!drag) draw()
      }
    } else Object.assign(box.style, next)
  }
  function position() {
    positionBox(drag?.preview?.frame ?? drag?.frame ?? settings.frame)
    for (const [grip, { left, top }] of grips) {
      const center = 'calc(50% - 13px)'
      Object.assign(grip.style, {
        left: left === undefined ? center : left ? '-10px' : 'calc(100% - 16px)',
        top: top === undefined ? center : top ? '-10px' : 'calc(100% - 16px)',
        cursor:
          left === undefined
            ? 'ns-resize'
            : top === undefined
              ? 'ew-resize'
              : left === top
                ? 'nwse-resize'
                : 'nesw-resize',
      })
    }
  }
  box.onpointerdown = (e) => {
    if (drag || e.button !== 0) return
    if (motion) {
      motion.cancel()
      motion = undefined
      draw()
    }
    box.setPointerCapture(e.pointerId)
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      resize: e.target instanceof HTMLElement ? (grips.get(e.target) ?? null) : null,
      g: geometry(),
    }
  }
  function updateDrag(e: PointerEvent) {
    if (!drag || drag.id !== e.pointerId) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    if (!drag.frame && Math.hypot(dx, dy) < (drag.resize ? 1 : 3)) return
    const previous = drag.preview?.frame ?? drag.frame ?? settings.frame
    drag.frame = layout.transformFrame(drag.g, dx, dy, drag.resize)
    if (drag.resize) {
      positionBox(drag.frame)
      return
    }
    const r = host.getBoundingClientRect()
    const snap = e.altKey
      ? undefined
      : layout.nearest(e.clientX - r.left, e.clientY - r.top, r.width, r.height)
    const preview = snap === undefined ? undefined : layout.preset(snap, host.clientHeight)
    const next = preview?.frame ?? drag.frame
    positionBox(next, previous.w !== next.w || previous.h !== next.h)
    drag.preview = preview
    targets.hidden = false
    for (const target of targets.querySelectorAll('i'))
      target.classList.toggle('active', Number(target.dataset.id) === snap)
    box.style.opacity = drag.preview ? '1' : '0.55'
  }
  box.onpointermove = updateDrag
  box.onpointerup = (e) => {
    if (drag?.id !== e.pointerId) return
    updateDrag(e)
    const { preview, frame } = drag
    if (preview) {
      update((draft) => {
        Object.assign(draft, preview)
      })
      save('layout')
    } else if (frame) {
      update((draft) => {
        draft.frame = frame
      })
      save('frame')
    }
  }
  box.onlostpointercapture = (e) => {
    if (drag?.id !== e.pointerId) return
    drag = undefined
    targets.hidden = true
    box.style.opacity = ''
    // Measure chat capacity only after the frame has reached its final size.
    if (!motion) draw()
  }
  return { render: position, dragging: () => !!drag || !!motion }
}
