import { test, expect } from 'vite-plus/test'
import {
  decodeSettings,
  defaults,
  preferencePatch,
  readPreferences,
} from '../src/overlay/preferences'

import { preset } from '../src/overlay/layout'
test('imports just the active legacy rectangle and mode', () => {
  const legacy = {
    settings: { pos: 8, sizes: { 8: [0.4, 0.4] }, font: 22 },
    'size.3': [0.2, 1],
    flow: 'popup',
  }
  const settings = readPreferences(legacy, 540)
  expect(settings).toEqual({
    ...defaults(540),
    frame: { x: 1, y: 1, w: 0.4, h: (0.4 * 488) / 540 },
    font: 22,
  })
  expect(readPreferences({ ...legacy, pos: 1, 'size.7': [0.7, 0.3] }, 540).frame.w).toBe(0.7)
  const frame = { x: 0.34, y: 0.4, w: 0.6, h: 0.2 }
  expect(readPreferences({ ...legacy, free: frame }, 540).frame).toEqual(frame)
  expect(readPreferences({ ...legacy, frame, free: { ...frame, w: 1 } }, 540).frame).toEqual(frame)
})
test('malformed storage cannot select the center or set invalid dimensions', () => {
  expect(
    decodeSettings(
      {
        pos: 4,
        font: 99,
        count: 21,
        alpha: null,
        enabled: 'yes',
        sizes: { 4: [1, 1], 0: [-1, 1], 1: null },
      },
      540,
    ),
  ).toEqual(defaults(540))
  expect(decodeSettings(undefined, 540)).toEqual(defaults(540))
})

test('comments default to bold and respect saved regular weight', () => {
  expect(readPreferences({}, 540).design.bold).toBe(true)
  expect(readPreferences({ bold: false }, 540).design.bold).toBe(false)
  expect(readPreferences({ settings: { design: { bold: false } } }, 540).design.bold).toBe(false)
  expect(preferencePatch(defaults(540), 'reset').bold).toBe(true)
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
  expect(decodeSettings({ design }, 540).design).toEqual(design)
  expect(
    decodeSettings(
      {
        design: { ink: 'url(x)', paper: '#fff', density: 101, radius: -1, bold: 1, shadow: 'on' },
      },
      540,
    ).design,
  ).toEqual(defaults(540).design)
  const first = defaults(540)
  first.design.ink = '#000000'
  expect(defaults(540).design.ink).toBe('#ffffff')
})

test('side density preserves zero and rejects invalid slider values', () => {
  expect(defaults(540).sideDensity).toBe(5)
  for (const sideDensity of [0, 4, 8])
    expect(decodeSettings({ sideDensity }, 540).sideDensity).toBe(sideDensity)
  for (const sideDensity of [-1, 9, 1.5, null, '8'])
    expect(decodeSettings({ sideDensity }, 540).sideDensity).toBe(5)
})

test('snap saves only the current rectangle and mode and never recalls a previous size', () => {
  const settings = defaults(540)
  const data: Record<string, unknown> = { pos: 3, 'size.3': [0.6, 0.4] }
  for (const id of [3, 7, 3] as const) {
    Object.assign(settings, preset(id, 540))
    const patch = preferencePatch(settings, 'layout')
    expect(patch).toEqual({ frame: settings.frame, flow: settings.flow })
    Object.assign(data, patch)
    expect(readPreferences(data, 540)).toEqual(settings)
    settings.frame.w = 0.7
    expect(preferencePatch(settings, 'frame')).toEqual({ frame: settings.frame })
    Object.assign(data, preferencePatch(settings, 'frame'))
  }
  expect(readPreferences(data, 540).frame.w).toBe(0.7)
  expect(preset(3, 540).frame.w).toBe(0.32)
})
test('reset and independent writes leave the frame and mode intact', () => {
  const settings = defaults(540)
  settings.frame = { x: 0.3, y: 0.7, w: 0.4, h: 0.2 }
  settings.flow = 'scroll'
  const data = { ...preferencePatch(settings, 'layout'), font: 20, bold: false }
  expect(readPreferences({ ...data, ...preferencePatch(defaults(540), 'reset') }, 540)).toEqual(
    settings,
  )
  expect(preferencePatch(settings, 'flow')).toEqual({ flow: 'scroll' })
  expect(preferencePatch(settings, 'ink')).toEqual({ ink: settings.design.ink })
  expect(readPreferences({ ...data, frame: { ...settings.frame, x: -1 } }, 540).frame).toEqual(
    defaults(540).frame,
  )
})
test('legacy mode overrides survive upgrades', () => {
  expect(readPreferences({ pos: 3, flow: 'popup' }, 540).flow).toBe('popup')
  expect(
    readPreferences({ pos: 7, free: { x: 0, y: 0, w: 1, h: 1, flow: 'scroll' } }, 540).flow,
  ).toBe('scroll')
})
