import { maxVisible } from '../comments/limits'
import { standard, decodeDesign, type Design } from './design'
import {
  anchors,
  preset,
  relativeHeight,
  standardDensity,
  maxDensity,
  type Layout,
  type Frame,
} from './layout'

export interface Settings extends Layout {
  design: Design
  count: number
  // Keep the original storage key for the density shared by all scroll positions.
  sideDensity: number
  font: number
  alpha: number
}
export interface Preferences {
  settings: Settings
  save(field: PreferenceField): Promise<void>
}
export function defaults(height: number): Settings {
  return {
    design: { ...standard },
    ...preset(7, height),
    count: 10,
    sideDensity: standardDensity,
    font: 15,
    alpha: 90,
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}
function unit(v: unknown): v is number {
  return typeof v === 'number' && v >= 0 && v <= 1
}
function isFrame(f: unknown): f is Frame {
  return isRecord(f) && unit(f.x) && unit(f.y) && unit(f.w) && f.w > 0 && unit(f.h) && f.h > 0
}

// Older installations stored a free rectangle or one size per target.
// Import only the visible layout. Presets never read saved dimensions.
function readLayout(raw: Record<string, unknown>, height: number): Layout {
  const id = anchors.find((a) => a.id === raw.pos)?.id ?? 7
  const layout = preset(id, height)
  const saved = raw.frame ?? raw.free
  const flow = raw.flow ?? (isRecord(raw.free) ? raw.free.flow : undefined)
  if (flow === 'popup' || flow === 'scroll') layout.flow = flow
  if (isFrame(saved)) {
    const { x, y, w, h } = saved
    layout.frame = { x, y, w, h }
  } else if (!('frame' in raw)) {
    const sizes = isRecord(raw.sizes) ? raw.sizes : {}
    const size = sizes[id] ?? (id === 1 ? sizes[7] : undefined)
    if (Array.isArray(size) && size.length === 2 && size.every((n) => unit(n) && n > 0)) {
      layout.frame.w = size[0]
      layout.frame.h = id === 3 || id === 5 ? size[1] : relativeHeight(size[1], height)
    }
  }
  return layout
}
export function decodeSettings(raw: unknown, height: number): Settings {
  const settings = defaults(height)
  if (!isRecord(raw)) return settings
  Object.assign(settings, readLayout(raw, height))
  settings.design = decodeDesign(raw.design)
  const { count, font, alpha, sideDensity } = raw
  if (
    typeof sideDensity === 'number' &&
    Number.isInteger(sideDensity) &&
    sideDensity >= 0 &&
    sideDensity <= maxDensity
  )
    settings.sideDensity = sideDensity
  if (typeof count === 'number' && Number.isInteger(count) && count >= 1 && count <= maxVisible)
    settings.count = count
  if (typeof font === 'number' && Number.isInteger(font) && font >= 11 && font <= 22)
    settings.font = font
  if (typeof alpha === 'number' && Number.isInteger(alpha) && alpha >= 25 && alpha <= 100)
    settings.alpha = alpha
  return settings
}

type PreferenceField = keyof Settings | keyof Design | 'reset' | 'layout'
const basicFields = ['font', 'alpha', 'count', 'sideDensity'] as const
const designFields = Object.keys(standard) as (keyof Design)[]

export function readPreferences(data: Record<string, unknown>, height: number): Settings {
  const legacy = isRecord(data.settings) ? data.settings : {}
  const design: Record<string, unknown> = isRecord(legacy.design) ? { ...legacy.design } : {}
  for (const key of designFields) if (key in data) design[key] = data[key]
  const sizes: Record<string, unknown> = isRecord(legacy.sizes) ? { ...legacy.sizes } : {}
  for (const { id } of anchors) if ('size.' + id in data) sizes[id] = data['size.' + id]
  return decodeSettings({ ...legacy, ...data, design, sizes }, height)
}

export function preferencePatch(settings: Settings, field: PreferenceField) {
  const patch: Record<string, unknown> = {}
  if (field === 'layout' || field === 'frame') patch.frame = settings.frame
  if (field === 'layout' || field === 'flow') patch.flow = settings.flow
  for (const key of basicFields) if (field === key || field === 'reset') patch[key] = settings[key]
  for (const key of designFields)
    if (field === key || field === 'design' || field === 'reset') patch[key] = settings.design[key]
  return patch
}
