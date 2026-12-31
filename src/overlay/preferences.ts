import { maxVisible } from '../comments/limits'
import { standard, decodeDesign, type Design } from './design'
import { anchors, standardDensity, maxDensity, type Position, type Size } from './layout'

export interface Settings {
  design: Design
  pos: Position
  sizes: Partial<Record<Position, Size>>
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
export function defaults(pos: Position = 7): Settings {
  return {
    design: { ...standard },
    pos,
    sizes: {},
    count: 10,
    sideDensity: standardDensity,
    font: 15,
    alpha: 90,
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}
function isSize(value: unknown): value is Size {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    value.every((n) => typeof n === 'number' && n > 0 && n <= 1)
  )
}
export function decodeSettings(raw: unknown): Settings {
  const settings = defaults()
  if (!isRecord(raw)) return settings
  settings.design = decodeDesign(raw.design)
  const { pos, count, font, alpha, sizes, sideDensity } = raw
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
  for (const { id } of anchors) {
    if (id === pos) settings.pos = id
    const size = isRecord(sizes) ? sizes[id] : undefined
    if (isSize(size)) settings.sizes[id] = size
  }
  return settings
}

type PreferenceField = keyof Settings | keyof Design | 'reset'
const basicFields = ['pos', 'font', 'alpha', 'count', 'sideDensity'] as const
const designFields = Object.keys(standard) as (keyof Design)[]

// Keep the original settings object as a fallback for installations predating per-field storage.
export function readPreferences(data: Record<string, unknown>): Settings {
  const base = decodeSettings(data.settings)
  const design: Record<string, unknown> = { ...base.design }
  const sizes: Record<string, unknown> = { ...base.sizes }
  const merged: Record<string, unknown> = { ...base, design, sizes }
  for (const key of basicFields) {
    if (key in data) merged[key] = data[key]
  }
  for (const key of designFields) {
    if (key in data) design[key] = data[key]
  }
  for (const { id } of anchors) {
    if ('size.' + id in data) sizes[id] = data['size.' + id]
  }
  return decodeSettings(merged)
}

export function preferencePatch(settings: Settings, field: PreferenceField) {
  const patch: Record<string, unknown> = {}
  for (const key of basicFields) {
    if (field === key || (field === 'reset' && key !== 'pos')) patch[key] = settings[key]
  }
  for (const key of designFields) {
    if (field === key || field === 'design' || field === 'reset') patch[key] = settings.design[key]
  }
  for (const { id } of anchors) {
    if (field === 'reset' || (field === 'sizes' && id === settings.pos))
      patch['size.' + id] = settings.sizes[id] ?? null
  }
  return patch
}
