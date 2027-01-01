import { test, expect } from 'vite-plus/test'
import {
  applyDesignPreset,
  matchesDesignPreset,
  decodeSettings,
  createPreferences,
  defaults,
  fontPixels,
  preferencePatch,
  readPreferences,
} from '../src/overlay/preferences'

import { presets } from '../src/overlay/design'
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
    fontLevel: 10,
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

test('font and density levels share a centered scale and persist independently', () => {
  for (const field of ['fontLevel', 'densityLevel'] as const) {
    expect(defaults(540)[field]).toBe(5)
    expect(preferencePatch(defaults(540), 'reset')[field]).toBe(5)
    for (let level = 0; level <= 10; level++) {
      const patch = { [field]: level }
      const settings = readPreferences({ fontScale: 150, sideDensity: 0, ...patch }, 540)
      expect(settings[field]).toBe(level)
      expect(preferencePatch(settings, field)).toEqual(patch)
    }
    for (const value of [-1, 11, 1.5, null, '8'])
      expect(decodeSettings({ [field]: value }, 540)[field]).toBe(5)
  }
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
  expect(preset(3, 540).frame.w).toBe(0.3)
})
test('opacity defaults and resets to 80 percent while preserving saved values', () => {
  expect(defaults(540).alpha).toBe(80)
  expect(preferencePatch(defaults(540), 'reset').alpha).toBe(80)
  expect(readPreferences({ alpha: 90 }, 540).alpha).toBe(90)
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

test('font levels scale with player height around 2.5 percent', () => {
  expect(fontPixels(540, 5)).toBe(13.5)
  expect(fontPixels(1080, 5)).toBe(27)
  expect(fontPixels(1080, 0)).toBe(13.5)
  expect(fontPixels(1080, 10)).toBe(40.5)
})

test('legacy font and density settings map to the nearest level', () => {
  expect(readPreferences({ font: 15 }, 1080).fontLevel).toBe(6)
  expect(readPreferences({ font: 11 }, 540).fontLevel).toBe(3)
  expect(readPreferences({ fontPercent: 2.5 }, 540).fontLevel).toBe(5)
  expect(readPreferences({ fontPercent: 4.1 }, 540).fontLevel).toBe(10)
  expect(readPreferences({ fontScale: 75 }, 540).fontLevel).toBe(3)
  for (const [sideDensity, densityLevel] of [
    [0, 0],
    [4, 5],
    [5, 6],
    [8, 10],
  ])
    expect(readPreferences({ sideDensity }, 540).densityLevel).toBe(densityLevel)
})

test('old popup limits have no effect on settings or reset', () => {
  expect(readPreferences({ count: 1 }, 540)).not.toHaveProperty('count')
  expect(preferencePatch(defaults(540), 'reset')).not.toHaveProperty('count')
})

test('highlight changes and resets only write the current site’s keys', () => {
  const youtube = ['superChatColor', 'memberBorder'] as const
  const twitch = ['bitsColor', 'subscriberBorder'] as const
  const data = { bitsColor: false, subscriberBorder: false, memberBorder: 'invalid' }
  const yt = readPreferences(data, 540, youtube)
  expect(yt.highlights).toEqual([
    { key: 'superChatColor', enabled: true },
    { key: 'memberBorder', enabled: true },
  ])
  const reset = preferencePatch(yt, 'reset')
  expect(reset.memberBorder).toBe(true)
  expect(reset).not.toHaveProperty('bitsColor')
  expect(reset).not.toHaveProperty('subscriberBorder')
  const tw = readPreferences({ ...data, ...reset }, 540, twitch)
  expect(tw.highlights.every(({ enabled }) => !enabled)).toBe(true)
  expect(preferencePatch(tw, 'bitsColor')).toEqual({ bitsColor: false })
  expect(preferencePatch(tw, 'design')).not.toHaveProperty('bitsColor')
})

test('reset and legacy null values use the same design in both modes', () => {
  const reset = preferencePatch(defaults(540), 'reset')
  const expected = { density: 72, radius: 8 }
  expect(reset).toMatchObject(expected)
  for (const flow of ['popup', 'scroll']) {
    expect(readPreferences({ flow, density: null, radius: null }, 540).design).toMatchObject(
      expected,
    )
    expect(readPreferences({ flow, density: 0, radius: 9 }, 540).design).toMatchObject({
      density: 0,
      radius: 9,
    })
  }
})

test('wrapping defaults to on, respects saved off and resets to on', () => {
  expect(readPreferences({}, 540).wrap).toBe(true)
  expect(readPreferences({ wrap: 'false' }, 540).wrap).toBe(true)
  const settings = readPreferences({ wrap: false }, 540)
  expect(preferencePatch(settings, 'wrap')).toEqual({ wrap: false })
  expect(preferencePatch(defaults(540), 'reset').wrap).toBe(true)
})

test('a settings edit is visible to layout and storage in the same event', async () => {
  const writes: Record<string, unknown>[] = []
  const initial = readPreferences({}, 540, ['memberBorder'])
  const { settings, update, save } = createPreferences(initial, async (patch) => {
    writes.push(structuredClone(patch))
  })
  update((draft) => {
    draft.design.bold = false
    draft.highlights[0]!.enabled = false
    draft.flow = 'scroll'
    draft.frame.x = 0.25
  })
  expect(settings.design.bold).toBe(false)
  expect(settings.highlights[0]!.enabled).toBe(false)
  expect(settings.flow).toBe('scroll')
  await save('layout')
  await save('bold')
  await save('memberBorder')
  expect(writes).toEqual([
    { flow: 'scroll', frame: { ...settings.frame, x: 0.25 } },
    { bold: false },
    { memberBorder: false },
  ])
})

for (const keys of [
  ['superChatColor', 'memberBorder'],
  ['bitsColor', 'subscriberBorder'],
] as const) {
  test(`presets match and save only the current site's highlights (${keys.join(', ')})`, async () => {
    const writes: Record<string, unknown>[] = []
    const preferences = createPreferences(readPreferences({}, 540, keys), async (patch) => {
      writes.push(patch)
    })
    for (const [name, choice] of Object.entries(presets)) {
      const enabled = name !== 'sakura' && name !== 'textOnly'
      await applyDesignPreset(preferences, choice)
      const patch = { ...choice.design, [keys[0]]: enabled, [keys[1]]: enabled }
      expect(writes.splice(0)).toEqual([patch])
      expect(matchesDesignPreset(readPreferences(patch, 540, keys), choice)).toBe(true)
      for (const key of keys) {
        const changed = readPreferences({ ...patch, [key]: !enabled }, 540, keys)
        expect(matchesDesignPreset(changed, choice)).toBe(false)
      }
    }
  })
}
