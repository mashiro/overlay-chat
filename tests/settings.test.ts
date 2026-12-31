import { test, expect } from 'vite-plus/test'
import {
  decodeSettings,
  defaults,
  preferencePatch,
  readPreferences,
} from '../src/overlay/preferences'

test('keeps previous extension settings, including per-anchor sizes', () => {
  const saved = { pos: 8, sizes: { 8: [0.4, 0.4] }, font: 22, alpha: 25 }
  expect(decodeSettings({ ...saved, enabled: false })).toEqual({ ...defaults(), ...saved })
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
    expect(defaults(pos)).toEqual({ ...defaults(), pos })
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
    design: { bold: true, ink: '#fff000', shadow: false },
  })
  Object.assign(data, preferencePatch(defaults(1), 'reset'))
  expect(readPreferences(data)).toEqual(defaults(1))
})

test('resizing a frame in a stale tab does not move the saved position or overwrite other frames', () => {
  const a = defaults(1)
  const b = defaults(7)
  a.sizes[1] = [0.45, 0.5]
  b.sizes[7] = [0.7, 0.3]
  const data = {
    ...preferencePatch(a, 'pos'),
    ...preferencePatch(a, 'sizes'),
    ...preferencePatch(b, 'sizes'),
  }
  expect(readPreferences(data)).toMatchObject({ pos: 1, sizes: { ...a.sizes, ...b.sizes } })
})
