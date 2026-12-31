import { test, expect } from 'vite-plus/test'
import {
  decodeSettings,
  defaults,
  preferencePatch,
  readPreferences,
} from '../src/overlay/preferences'

test('keeps previous extension settings, including per-anchor sizes', () => {
  const saved = { pos: 8, sizes: { 8: [0.4, 0.4] }, font: 22, alpha: 25 }
  expect(decodeSettings({ ...saved, enabled: false })).toEqual({ ...defaults(8), ...saved })
})
test('malformed storage cannot select the center or set invalid dimensions', () => {
  expect(
    decodeSettings({
      pos: 4,
      font: 99,
      count: 21,
      alpha: null,
      enabled: 'yes',
      sizes: { 4: [1, 1], 0: [-1, 1], 1: null },
    }),
  ).toEqual(defaults())
  expect(decodeSettings(undefined)).toEqual(defaults())
})

test('comments default to bold and respect saved regular weight', () => {
  expect(readPreferences({}).design.bold).toBe(true)
  expect(readPreferences({ bold: false }).design.bold).toBe(false)
  expect(readPreferences({ settings: { design: { bold: false } } }).design.bold).toBe(false)
  expect(preferencePatch(defaults(), 'reset').bold).toBe(true)
})

test('design overrides survive reload and reject unsafe or invalid values', () => {
  const design = {
    ink: '#12abef',
    paper: '#654321',
    density: 0,
    radius: 18,
    bold: true,
    shadow: false,
  }
  expect(decodeSettings({ design }).design).toEqual(design)
  expect(
    decodeSettings({
      design: { ink: 'url(x)', paper: '#fff', density: 101, radius: -1, bold: 1, shadow: 'on' },
    }).design,
  ).toEqual(defaults().design)
  const first = defaults()
  first.design.ink = '#000000'
  expect(defaults().design.ink).toBe('#ffffff')
})

test('side density preserves zero and rejects invalid slider values', () => {
  expect(defaults().sideDensity).toBe(5)
  for (const sideDensity of [0, 4, 8])
    expect(decodeSettings({ sideDensity }).sideDensity).toBe(sideDensity)
  for (const sideDensity of [-1, 9, 1.5, null, '8'])
    expect(decodeSettings({ sideDensity }).sideDensity).toBe(5)
})

test('reset keeps the selected anchor and restores other settings', () => {
  for (const pos of [0, 1, 2, 3, 5, 6, 7, 8] as const)
    expect(defaults(pos)).toEqual({
      ...defaults(),
      pos,
      flow: pos === 1 || pos === 7 ? 'popup' : 'scroll',
    })
})

test('independent writes preserve legacy values and reset clears old sizes and design', () => {
  const legacy = { font: 20, pos: 1, sizes: { 1: [0.6, 0.4] }, design: { bold: true } }
  const data = { settings: legacy }
  const a = readPreferences(data)
  const b = readPreferences(data)
  a.design.ink = '#fff000'
  b.design.shadow = false
  Object.assign(data, preferencePatch(a, 'ink'), preferencePatch(b, 'shadow'))
  expect(readPreferences(data)).toMatchObject({
    ...legacy,
    sizes: { 7: [0.6, 0.4] },
    design: { bold: true, ink: '#fff000', shadow: false },
  })
  Object.assign(data, preferencePatch(defaults(1), 'reset'))
  expect(readPreferences(data)).toEqual(defaults(1))
})

test('resizing a frame in a stale tab does not move the saved position or overwrite other frames', () => {
  const a = defaults(0)
  const b = defaults(7)
  a.sizes[0] = [0.45, 0.5]
  b.sizes[7] = [0.7, 0.3]
  const data = {
    ...preferencePatch(a, 'pos'),
    ...preferencePatch(a, 'sizes'),
    ...preferencePatch(b, 'sizes'),
  }
  expect(readPreferences(data)).toMatchObject({ pos: 0, sizes: { ...a.sizes, ...b.sizes } })
})

test('free frames survive reload until the next snap', () => {
  const settings = defaults()
  settings.free = { x: 0.3, y: 0.7, w: 0.4, h: 0.2 }
  const saved = preferencePatch(settings, 'pos')
  expect(readPreferences(saved).free).toEqual(settings.free)
  expect(readPreferences({ ...saved, free: { ...settings.free, x: -1 } }).free).toBeNull()
  expect(readPreferences({ ...saved, ...preferencePatch(defaults(3), 'pos') }).free).toBeNull()
})

test('top and bottom share the active saved popup size', () => {
  const data = { pos: 1, 'size.1': [0.6, 0.4], 'size.7': [0.7, 0.3] }
  const settings = readPreferences(data)
  expect(settings.sizes[7]).toEqual([0.6, 0.4])
  settings.sizes[7] = [0.8, 0.5]
  const saved = { ...data, ...preferencePatch(settings, 'sizes') }
  for (const pos of [1, 7]) expect(readPreferences({ ...saved, pos }).sizes[7]).toEqual([0.8, 0.5])
})

test('a manual display mode overrides the default at the saved position', () => {
  const s = readPreferences({ pos: 3 })
  expect(s.flow).toBe('scroll')
  s.flow = 'popup'
  const patch = preferencePatch(s, 'flow')
  expect(patch).toEqual({ flow: 'popup' })
  expect(readPreferences({ ...patch, pos: 3 }).flow).toBe('popup')
  expect(readPreferences({ flow: 'scroll', pos: 1 }).flow).toBe('scroll')
  expect(readPreferences({ pos: 7, free: { x: 0, y: 0, w: 1, h: 1, flow: 'scroll' } }).flow).toBe(
    'scroll',
  )
})

test('snapping saves the position and its mode together', () => {
  const settings = defaults(1)
  expect(preferencePatch(settings, 'pos')).toEqual({ pos: 1, free: null, flow: 'popup' })
  settings.free = { x: 0.3, y: 0.2, w: 0.4, h: 0.6 }
  expect(preferencePatch(settings, 'pos')).not.toHaveProperty('flow')
})
