export type Geometry = ReturnType<typeof geometry>
// x and y are fractions of available travel. Width and height are fractions of the player.
export type Frame = Rect
interface Rect {
  x: number
  y: number
  w: number
  h: number
}
const positions = [0, 1, 2, 3, 5, 6, 7, 8] as const
export type Position = (typeof positions)[number]
export const names = {
  0: 'topLeft',
  1: 'top',
  2: 'topRight',
  3: 'left',
  5: 'right',
  6: 'bottomLeft',
  7: 'bottom',
  8: 'bottomRight',
} as const satisfies Record<Position, string>
export const anchors = positions.map((id) => ({
  id,
  name: names[id],
  x: 0.13 + 0.37 * (id % 3),
  y: 0.14 + 0.34 * Math.floor(id / 3),
}))

export const isPopup = (id: Position) => id === 1 || id === 7
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
export type Flow = 'popup' | 'scroll'
export interface Layout {
  frame: Frame
  flow: Flow
}

// Convert the original preset proportions to fractions of the whole player.
export function preset(id: Position, height: number): Layout {
  const popup = isPopup(id)
  const side = id === 3 || id === 5
  const frame = {
    x: (id % 3) / 2,
    y: Math.floor(id / 3) / 2,
    w: popup ? 1 : side ? 0.32 : 0.36,
    h: side ? 1 : relativeHeight(popup ? 0.34 : 0.39, height),
  }
  return { frame, flow: popup ? 'popup' : 'scroll' }
}
export function relativeHeight(fraction: number, height: number) {
  return (fraction * Math.max(78, height - 52)) / Math.max(78, height)
}
export function nearest(x: number, y: number, W: number, H: number) {
  return anchors.find((a) => Math.hypot(x - a.x * W, y - a.y * H) <= 24)?.id
}

// Store position as a fraction of available travel so both edges survive player resizing.
export function geometry(frame: Frame, W: number, H: number) {
  const w = clamp(frame.w * W, 115, W - 24),
    h = clamp(frame.h * H, 54, H - 24)
  return {
    frame,
    W,
    H,
    w,
    h,
    left: 12 + frame.x * (W - 24 - w),
    top: 12 + frame.y * (H - 24 - h),
  }
}
export type Grip = { left: boolean; top?: boolean } | { left?: boolean; top: boolean }
export function transformFrame(g: Geometry, dx: number, dy: number, grip: Grip | null): Frame {
  const { W, H, left, top } = g
  const w =
    grip?.left !== undefined
      ? clamp(g.w + (grip.left ? -dx : dx), 115, grip.left ? left + g.w - 12 : W - left - 12)
      : g.w
  const h =
    grip?.top !== undefined
      ? clamp(g.h + (grip.top ? -dy : dy), 54, grip.top ? top + g.h - 12 : H - top - 12)
      : g.h
  const x = left + (grip?.left ? g.w - w : grip ? 0 : dx)
  const y = top + (grip?.top ? g.h - h : grip ? 0 : dy)
  const fraction = (value: number, travel: number) =>
    travel > 0 ? clamp((value - 12) / travel, 0, 1) : 0.5
  return {
    x: fraction(x, W - 24 - w),
    y: fraction(y, H - 24 - h),
    w: w === g.w ? g.frame.w : w === W - 24 ? 1 : w / W,
    h: h === g.h ? g.frame.h : h === H - 24 ? 1 : h / H,
  }
}
export const standardDensity = 5
export const maxDensity = 8

export function rowMetrics(height: number, font: number, flow: Flow, scrollDensity: number) {
  const density = flow === 'popup' ? standardDensity : scrollDensity
  const padding = 1 + maxDensity - density
  const gap = padding + 2
  const step = Math.ceil(font * 1.45) + 2 * padding + gap
  // The last row needs only the bottom inset, not another gap.
  const capacity = Math.max(1, Math.floor((height - 4 + gap) / step))
  return { padding, step, capacity }
}

// Probe continuous heights. Every free region starts at the
// frame edge or below an existing popup, so those edges cover narrow gaps too.
function* heights(H: number, h: number, occupied: Rect[]) {
  for (let i = 0; i < 12; i++) yield Math.floor(Math.random() * (H - h + 1))
  yield 0
  for (const rect of occupied) {
    const y = rect.y + rect.h + 5
    if (y + h <= H) yield y
  }
}

export function place(W: number, H: number, w: number, h: number, occupied: Rect[]) {
  if (w > W || h > H) return null
  const ordered = occupied.slice().sort((a, b) => a.x - b.x)
  for (const y of heights(H, h, occupied)) {
    let left = 0
    const gaps: [number, number][] = []
    for (const o of ordered) {
      if (y + h + 5 <= o.y || o.y + o.h + 5 <= y) continue
      if (left + w + 8 <= o.x) gaps.push([left, o.x - 8 - w])
      left = Math.max(left, o.x + o.w + 8)
    }
    if (left + w <= W) gaps.push([left, W - w])
    if (!gaps.length) continue
    const [min, max] = gaps[Math.floor(Math.random() * gaps.length)]!
    let x = min + Math.floor(Math.random() * (max - min + 1))
    // Avoid splitting a two-message gap into two unusable fragments.
    const stride = w + 8
    if (max - min >= stride && x - min < stride && max - x < stride) {
      const offset = Math.floor(Math.random() * (max - min - stride + 1))
      x = Math.random() < 0.5 ? min + offset : max - offset
    }
    return { x, y, w, h }
  }
  return null
}
