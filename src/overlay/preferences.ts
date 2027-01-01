import { createStore, flush } from 'solid-js'
import type { HighlightKey } from '../sites/site'
import { standard, decodeDesign, type Design, type DesignPreset } from './design'
import { anchors, preset, relativeHeight, maxLevel, type Layout, type Frame } from './layout'

const defaultLevel = maxLevel / 2
const baseFontRatio = 0.025
export function fontPixels(height: number, level: number) {
  return height * baseFontRatio * (0.5 + level / maxLevel)
}

function validLevel(value: unknown, max = maxLevel): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= max
}

function readFontLevel({ fontLevel, fontScale, fontPercent, font }: Record<string, unknown>) {
  if (fontLevel !== undefined) return validLevel(fontLevel) ? fontLevel : defaultLevel
  if (typeof fontScale === 'number' && fontScale >= 50 && fontScale <= 150 && fontScale % 5 === 0)
    return Math.round((fontScale - 50) / 10)
  // Earlier versions stored a percentage of player height or pixels at 540p.
  let ratio: number
  if (
    typeof fontPercent === 'number' &&
    fontPercent >= 2 &&
    fontPercent <= 4.1 &&
    Number.isInteger(fontPercent * 10)
  )
    ratio = fontPercent / 100
  else if (typeof font === 'number' && Number.isInteger(font) && font >= 11 && font <= 22)
    ratio = font / 540
  else return defaultLevel
  return Math.min(maxLevel, Math.round((ratio / baseFontRatio - 0.5) * maxLevel))
}

export interface Settings extends Layout {
  design: Design
  densityLevel: number
  fontLevel: number
  expandVideo: boolean
  wrap: boolean
  alpha: number
  highlights: { key: HighlightKey; enabled: boolean }[]
}
export interface Preferences {
  settings: Settings
  update(change: (draft: Settings) => void): void
  setVideoExpanded?(enabled: boolean): void
  save(field: PreferenceField): Promise<void>
}
export function createPreferences(
  initial: Settings,
  persist: (patch: Record<string, unknown>) => Promise<void>,
): Preferences {
  const [settings, setSettings] = createStore(initial)
  return {
    settings,
    update(change) {
      setSettings(change)
      // Layout and storage read the committed values in the same event.
      flush()
    },
    save(field) {
      return persist(preferencePatch(settings, field))
    },
  }
}

export function defaults(height: number): Settings {
  return {
    design: { ...standard },
    ...preset(7, height),
    densityLevel: defaultLevel,
    fontLevel: defaultLevel,
    expandVideo: true,
    wrap: true,
    alpha: 80,
    highlights: [],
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
  const { alpha, densityLevel, sideDensity } = raw
  if (validLevel(densityLevel)) settings.densityLevel = densityLevel
  else if (densityLevel === undefined && validLevel(sideDensity, 8))
    settings.densityLevel = Math.round((sideDensity / 8) * maxLevel)
  if (typeof raw.wrap === 'boolean') settings.wrap = raw.wrap
  settings.fontLevel = readFontLevel(raw)
  if (typeof alpha === 'number' && Number.isInteger(alpha) && alpha >= 25 && alpha <= 100)
    settings.alpha = alpha
  return settings
}

type PreferenceField = keyof Settings | HighlightKey | keyof Design | 'reset' | 'layout' | 'preset'
const basicFields = ['fontLevel', 'alpha', 'densityLevel', 'wrap'] as const
const designFields = Object.keys(standard) as (keyof Design)[]

export function matchesDesignPreset(settings: Settings, preset: DesignPreset) {
  return (
    settings.highlights.every(({ enabled }) => enabled === preset.highlightsEnabled) &&
    designFields.every((key) => settings.design[key] === preset.design[key])
  )
}

export function applyDesignPreset(preferences: Preferences, preset: DesignPreset) {
  preferences.update((draft) => {
    draft.design = { ...preset.design }
    for (const highlight of draft.highlights) highlight.enabled = preset.highlightsEnabled
  })
  return preferences.save('preset')
}

export function readExpandVideo(data: Record<string, unknown>) {
  return data.expandVideo !== false
}

export function readPreferences(
  data: Record<string, unknown>,
  height: number,
  keys: readonly HighlightKey[] = [],
): Settings {
  const legacy = isRecord(data.settings) ? data.settings : {}
  const design: Record<string, unknown> = isRecord(legacy.design) ? { ...legacy.design } : {}
  for (const key of designFields) if (key in data) design[key] = data[key]
  const sizes: Record<string, unknown> = isRecord(legacy.sizes) ? { ...legacy.sizes } : {}
  for (const { id } of anchors) if ('size.' + id in data) sizes[id] = data['size.' + id]
  const settings = decodeSettings({ ...legacy, ...data, design, sizes }, height)
  settings.expandVideo = readExpandVideo(data)
  settings.highlights = keys.map((key) => ({ key, enabled: data[key] !== false }))
  return settings
}

export function preferencePatch(settings: Settings, field: PreferenceField) {
  const patch: Record<string, unknown> = {}
  if (field === 'expandVideo') patch.expandVideo = settings.expandVideo
  if (field === 'layout' || field === 'frame') patch.frame = { ...settings.frame }
  if (field === 'layout' || field === 'flow') patch.flow = settings.flow
  const includePreset = field === 'preset' || field === 'reset'
  for (const { key, enabled } of settings.highlights)
    if (field === key || includePreset) patch[key] = enabled
  for (const key of basicFields) if (field === key || field === 'reset') patch[key] = settings[key]
  for (const key of designFields)
    if (field === key || field === 'design' || includePreset) patch[key] = settings.design[key]
  return patch
}
