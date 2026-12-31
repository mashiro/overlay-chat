import type { Preferences } from './preferences'
import type { View } from './view'
import * as layout from './layout'
interface Drag {
  id: number
  x: number
  y: number
  resize: 'primary' | 'opposite' | null
  g: layout.Geometry
  pos: layout.Position
}
export function bindPosition({ host, $ }: View, { settings, save }: Preferences, draw: () => void) {
  let drag: Drag | undefined
  const box = $('#box'),
    handle = $('#handle'),
    opposite = $('#opposite'),
    targets = $('#targets')
  const geometry = () =>
    layout.geometry(settings.pos, host.clientWidth, host.clientHeight, settings.sizes[settings.pos])
  function positionBox() {
    const g = geometry()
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
    const g = positionBox()
    box.dataset.position = String(settings.pos)
    function placeGrip(grip: HTMLElement, left: boolean, top: boolean) {
      // Keep the upper grip reachable below the folded toolbar at full height.
      const belowToolbar = top && !left && g.left + g.w > g.W - 288
      Object.assign(grip.style, {
        left: left ? '-10px' : 'calc(100% - 16px)',
        top: top
          ? belowToolbar
            ? Math.max(-10, 46 - g.top) + 'px'
            : '-10px'
          : 'calc(100% - 16px)',
        cursor: left === top ? 'nwse-resize' : 'nesw-resize',
      })
    }
    placeGrip(handle, g.x === 2, g.y === 2)
    opposite.hidden = g.x !== 1 && g.y !== 1
    if (!opposite.hidden) placeGrip(opposite, g.x !== 0, g.y !== 0)
  }
  box.onpointerdown = (e) => {
    if (drag || e.button !== 0) return
    box.setPointerCapture(e.pointerId)
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      resize: e.target === handle ? 'primary' : e.target === opposite ? 'opposite' : null,
      g: geometry(),
      pos: settings.pos,
    }
  }
  function updateDrag(e: PointerEvent) {
    if (!drag || drag.id !== e.pointerId) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    if (drag.resize) {
      settings.sizes[settings.pos] = layout.resize(drag.g, dx, dy, drag.resize === 'opposite')
      positionBox()
      return
    }
    if (Math.hypot(dx, dy) < 3) return
    const r = host.getBoundingClientRect()
    drag.pos = layout.nearest((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height)
    targets.hidden = false
    for (const target of targets.querySelectorAll('i'))
      target.classList.toggle('active', Number(target.dataset.id) === drag.pos)
    box.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'
    box.style.opacity = '0.3'
  }
  box.onpointermove = updateDrag
  // Chrome may coalesce the last move into the pointer release.
  box.onpointerup = updateDrag
  box.onlostpointercapture = (e) => {
    if (!drag || drag.id !== e.pointerId) return
    const changedPosition = settings.pos !== drag.pos
    const resized = drag.resize !== null
    settings.pos = drag.pos
    drag = undefined
    targets.hidden = true
    box.style.transform = box.style.opacity = ''
    draw()
    if (resized) save('sizes')
    else if (changedPosition) save('pos')
  }
  return { render: position, dragging: () => !!drag }
}
