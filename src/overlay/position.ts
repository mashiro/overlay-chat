import type { Preferences } from './preferences'
import type { View } from './view'
import * as layout from './layout'
interface Drag {
  id: number
  x: number
  y: number
  resize: layout.Grip | null
  g: layout.Geometry
  snap?: layout.Position
  free?: layout.FreeFrame
}
export function bindPosition({ host, $ }: View, { settings, save }: Preferences, draw: () => void) {
  let drag: Drag | undefined
  const box = $('#box'),
    targets = $('#targets')
  const grips = new Map<HTMLElement, layout.Grip>()
  for (const left of [true, false])
    for (const top of [true, false]) {
      const grip = $('#' + (top ? 'top' : 'bottom') + '-' + (left ? 'left' : 'right'))
      grips.set(grip, { left, top })
    }
  grips.set($('#left'), { left: true })
  grips.set($('#right'), { left: false })
  grips.set($('#top'), { top: true })
  grips.set($('#bottom'), { top: false })
  const geometry = () =>
    settings.free
      ? layout.freeGeometry(settings.free, host.clientWidth, host.clientHeight)
      : layout.geometry(
          settings.pos,
          host.clientWidth,
          host.clientHeight,
          settings.sizes[layout.sizeKey(settings.pos)],
        )
  function positionBox(g = geometry()) {
    host.style.visibility = g.W < 200 || host.clientHeight < 90 ? 'hidden' : 'visible'
    Object.assign(box.style, {
      left: g.left + 'px',
      top: g.top + 'px',
      width: g.w + 'px',
      height: g.h + 'px',
    })
    return g
  }
  function position() {
    positionBox()
    box.dataset.position = settings.free ? 'free' : String(settings.pos)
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
    if (!drag.resize && !drag.free && Math.hypot(dx, dy) < 3) return
    if (drag.resize && !settings.free) {
      const { left, top } = drag.resize
      const { x, y } = drag.g
      const pinned =
        left !== undefined &&
        top !== undefined &&
        (x === 1 || left === (x === 2)) &&
        (y === 1 || top === (y === 2))
      if (pinned) {
        settings.sizes[layout.sizeKey(settings.pos)] = layout.resize(
          drag.g,
          dx,
          dy,
          x === 1 ? left : top,
        )
        positionBox()
        return
      }
    }
    if (drag.resize && !drag.free && dx === 0 && dy === 0) return
    drag.free = layout.freeFrame(drag.g, host.clientHeight, dx, dy, drag.resize)
    positionBox(layout.freeGeometry(drag.free, host.clientWidth, host.clientHeight))
    if (drag.resize) return
    const r = host.getBoundingClientRect()
    drag.snap = e.altKey
      ? undefined
      : layout.nearest(e.clientX - r.left, e.clientY - r.top, r.width, r.height)
    targets.hidden = false
    for (const target of targets.querySelectorAll('i'))
      target.classList.toggle('active', Number(target.dataset.id) === drag.snap)
    box.style.opacity = '0.55'
  }
  box.onpointermove = updateDrag
  box.onpointerup = updateDrag
  box.onlostpointercapture = () => {
    if (!drag) return
    const { snap, free, resize } = drag
    drag = undefined
    targets.hidden = true
    box.style.opacity = ''
    if (snap !== undefined) {
      settings.pos = snap
      settings.flow = layout.defaultFlow(snap)
      settings.free = null
    } else if (free) settings.free = free
    draw()
    if (resize) save(free ? 'free' : 'sizes')
    else if (free) save('pos')
  }
  return { render: position, dragging: () => !!drag }
}
