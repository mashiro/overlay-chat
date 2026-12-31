import { test, vi } from 'vite-plus/test'
import assert from 'node:assert/strict'
import {
  anchors,
  nearest,
  transformFrame,
  preset,
  geometry,
  place,
  isPopup,
  rowMetrics,
} from '../src/overlay/layout'
import { inbox } from '../src/comments/inbox'
test('each perimeter target supplies a fresh frame and default mode', () => {
  assert.deepEqual(
    anchors.map((a) => a.id),
    [0, 1, 2, 3, 5, 6, 7, 8],
  )
  for (const { id, x, y } of anchors) {
    assert.equal(nearest(x * 960, y * 540, 960, 540), id)
    const { frame, flow } = preset(id, 540)
    assert.equal(flow, id === 1 || id === 7 ? 'popup' : 'scroll')
    assert.equal(frame.x, (id % 3) / 2)
    assert.equal(frame.y, Math.floor(id / 3) / 2)
  }
})
test('never overlap or exceed the frame', () => {
  const a = place(100, 40, 90, 36, [])
  assert.ok(a)
  assert.ok(a.x <= 10 && a.y <= 4)
  assert.equal(place(100, 40, 90, 36, [a]), null)
  assert.equal(place(100, 40, 101, 36, []), null)
})
const message = (text: string) => ({ parts: [text] })

test('Chat reload skips seen IDs, different posts with same text survive', () => {
  const q = inbox()
  q.add('a', message('hi'))
  q.add('a', message('hi'))
  q.add('b', message('hi'))
  assert.deepEqual(q.take(2), [message('hi'), message('hi')])
  q.add('a', message('hi'))
  assert.deepEqual(q.take(2), [])
  for (const id of ['c', 'd', 'e']) q.add(id, message(id))
  assert.deepEqual(q.take(2), [message('c'), message('d')])
  assert.deepEqual(q.take(2), [message('e')])
})

test('messages without IDs remain independent', () => {
  const q = inbox()
  q.add(undefined, message('same'))
  q.add(undefined, message('same'))
  assert.deepEqual(q.take(2), [message('same'), message('same')])
})

test('bottom anchors keep a 12px inset from the actual player edge', () => {
  for (const id of [6, 7, 8] as const) {
    for (const height of [225, 540, 572, 1080]) {
      const initial = geometry(preset(id, height).frame, 1017, height)
      const resized = geometry(transformFrame(initial, -20, -45, { top: true }), 1017, height)
      for (const frame of [initial, resized]) {
        assert.ok(
          Math.abs(height - frame.top - frame.h - 12) < 0.001,
          'bottom inset: ' + (height - frame.top - frame.h),
        )
      }
    }
  }
})

test('live bursts schedule each batch, preserve every row in order and rearm', () => {
  let wakes = 0
  const q = inbox(() => wakes++)
  for (const id of ['a', 'b', 'c']) q.add(id, message(id))
  assert.equal(wakes, 1)
  assert.deepEqual(q.take(2), [message('a'), message('b')])
  assert.equal(wakes, 2)
  assert.deepEqual(q.take(1), [message('c')])
  q.add('a', message('duplicate'))
  assert.equal(wakes, 2)
  q.add('d', message('new'))
  assert.equal(wakes, 3)
  assert.deepEqual(q.take(2), [message('new')])
})

test('fit ten short popups within a 710 by 166 frame without overlaps', () => {
  let seed = 1234
  using random = vi.spyOn(Math, 'random')
  random.mockImplementation(() => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  })
  const occupied: NonNullable<ReturnType<typeof place>>[] = []
  for (let i = 0; i < 10; i++) {
    const point = place(710, 166, 120, 32, occupied)
    assert.ok(point)
    assert.ok(point.x >= 0 && point.y >= 0 && point.x + point.w <= 710 && point.y + point.h <= 166)
    for (const o of occupied)
      assert.ok(Math.abs(o.x - point.x) >= 128 || Math.abs(o.y - point.y) >= 37)
    occupied.push(point)
  }
})

test('busy popups rarely share an exact baseline with a neighbor', () => {
  let seed = 1234
  using random = vi.spyOn(Math, 'random')
  random.mockImplementation(() => (seed = (seed * 16807) % 2147483647) / 2147483647)
  const occupied: NonNullable<ReturnType<typeof place>>[] = []
  let aligned = 0
  for (let i = 0; i < 200; i++) {
    let point = place(710, 166, 120, 32, occupied)
    while (!point && occupied.length) {
      occupied.shift()
      point = place(710, 166, 120, 32, occupied)
    }
    assert.ok(point)
    const { x, y } = point
    assert.ok(y >= 0 && y + 32 <= 166)
    if (occupied.some((o) => Math.abs(o.x - x) < 220 && o.y === y)) aligned++
    for (const o of occupied) assert.ok(Math.abs(o.x - x) >= 128 || Math.abs(o.y - y) >= 37)
    occupied.push(point)
  }
  assert.ok(aligned < 20, `aligned neighbors: ${aligned}`)
})

test('edge snaps center the frame along the long axis', () => {
  for (const id of [1, 3, 5, 7] as const) {
    const { w, h, left, top } = geometry(preset(id, 540).frame, 960, 540)
    if (id === 1 || id === 7) assert.deepEqual([left, w], [96, 768])
    else assert.deepEqual([top, h, w], [67.5, 405, 288])
  }
})

test('both side frames expand to within 12px of the player edges', () => {
  for (const id of [3, 5] as const) {
    for (const height of [225, 540, 572, 1080]) {
      const initial = geometry(preset(id, height).frame, 1017, height)
      const raised = geometry(transformFrame(initial, 0, -height, { top: true }), 1017, height)
      const full = geometry(transformFrame(raised, 0, height, { top: false }), 1017, height)
      assert.ok(Math.abs(full.top - 12) < 0.001)
      assert.ok(Math.abs(height - full.top - full.h - 12) < 0.001)
    }
  }
})

test('scrolling fills all complete rows regardless of popup settings', () => {
  assert.equal(rowMetrics(516, 15, 'scroll', 5).capacity, 13)
  assert.equal(rowMetrics(1056, 15, 'scroll', 5).capacity, 27)
  assert.equal(rowMetrics(75, 15, 'scroll', 5).capacity, 2)
  assert.equal(rowMetrics(74, 15, 'scroll', 5).capacity, 1)
})

test('popup positions vary vertically even within the same row height', () => {
  const random = vi.spyOn(Math, 'random')
  try {
    const levels = new Set<number>()
    for (let i = 0; i < 32; i++) {
      random.mockReturnValue((i + 0.5) / 32)
      levels.add(place(710, 166, 120, 32, [])?.y ?? -1)
    }
    assert.ok(levels.size >= 24)
  } finally {
    random.mockRestore()
  }
})

test('default scroll density centers the slider without changing popup padding', () => {
  assert.deepEqual(rowMetrics(516, 15, 'scroll', 5), {
    padding: 5,
    gap: 7,
    lines: 23,
    step: 39,
    capacity: 13,
  })
  assert.equal(rowMetrics(516, 15, 'popup', 5).padding, 4)
})

test('all scroll positions share density while popups keep their own layout', () => {
  for (const id of [0, 2, 3, 5, 6, 8] as const) {
    assert.deepEqual(rowMetrics(516, 15, isPopup(id) ? 'popup' : 'scroll', 0), {
      padding: 9,
      gap: 11,
      lines: 22,
      step: 51,
      capacity: 10,
    })
    assert.deepEqual(rowMetrics(516, 15, isPopup(id) ? 'popup' : 'scroll', 5), {
      padding: 5,
      gap: 7,
      lines: 23,
      step: 39,
      capacity: 13,
    })
    assert.deepEqual(rowMetrics(516, 15, isPopup(id) ? 'popup' : 'scroll', 10), {
      padding: 1,
      gap: 3,
      lines: 23,
      step: 27,
      capacity: 19,
    })
  }
  for (const id of [1, 7] as const)
    assert.deepEqual(
      rowMetrics(516, 15, isPopup(id) ? 'popup' : 'scroll', 10),
      rowMetrics(516, 15, isPopup(id) ? 'popup' : 'scroll', 0),
    )
})

test('a snapped frame resizes like any other frame without mirroring', () => {
  for (const id of [1, 3, 5, 7] as const) {
    const g = geometry(preset(id, 540).frame, 960, 540)
    const resized = geometry(transformFrame(g, 30, 20, { left: true, top: true }), 960, 540)
    assert.ok(Math.abs(resized.w - g.w + 30) < 0.001)
    assert.ok(Math.abs(resized.h - g.h + 20) < 0.001)
    assert.ok(Math.abs(resized.left - g.left - 30) < 0.001)
    assert.ok(Math.abs(resized.top - g.top - 20) < 0.001)
  }
})

test('the minimum frame fits at every anchor on short players', () => {
  for (const { id } of anchors) {
    for (const height of [90, 124, 141]) {
      const g = geometry(preset(id, height).frame, 220, height)
      assert.ok(g.h >= 54 && g.top >= 12 && g.top + g.h <= height - 12)
    }
  }
})

test('top and bottom popup snaps use a quarter of the player height', () => {
  for (const id of [1, 7] as const) {
    for (const height of [540, 1080])
      assert.equal(geometry(preset(id, height).frame, 960, height).h, height / 4)
  }
  assert.deepEqual(anchors.map(({ id }) => id).filter(isPopup), [1, 7])
})

test('a stalled overlay keeps the newest 100 messages and resumes in order', () => {
  let wakes = 0
  const q = inbox(() => wakes++)
  const messages = Array.from({ length: 4100 }, (_, i) => message(String(i)))
  for (const item of messages) q.add(item.parts[0], item)
  q.add('3999', message('duplicate of an evicted message'))
  assert.equal(wakes, 1)
  assert.deepEqual(q.take(3), messages.slice(4000, 4003))
  assert.equal(wakes, 2)
  for (const text of ['a', 'b', 'c', 'd']) q.add(undefined, message(text))
  assert.deepEqual(q.take(200), [
    ...messages.slice(4004),
    message('a'),
    message('b'),
    message('c'),
    message('d'),
  ])
  assert.deepEqual(q.take(1), [])
  assert.equal(wakes, 2)
  q.add(undefined, message('new'))
  assert.equal(wakes, 3)
  assert.deepEqual(q.take(1), [message('new')])
})

test('snap only near a target, measured in player pixels', () => {
  assert.equal(nearest(480, 76, 960, 540), 1)
  assert.equal(nearest(505, 76, 960, 540), undefined)
  assert.equal(nearest(480, 270, 960, 540), undefined)
})

test('free frames stay inside the player across moves and resizing', () => {
  const start = geometry({ x: 0.5, y: 0, w: 0.5, h: 0.3 }, 960, 540)
  const free = transformFrame(start, -999, 999, null)
  const g = geometry(free, 640, 360)
  assert.equal(g.left, 12)
  assert.equal(g.top + g.h, 348)
  const smaller = geometry(transformFrame(g, 20, 10, { left: true, top: true }), 640, 360)
  assert.equal(smaller.left, 32)
  assert.equal(smaller.top + smaller.h, 348)
  assert.equal(smaller.left + smaller.w, g.left + g.w)
})

test('each free corner resizes around its diagonal opposite', () => {
  const g = geometry(preset(8, 540).frame, 960, 540)
  for (const left of [true, false])
    for (const top of [true, false]) {
      const result = geometry(
        transformFrame(g, left ? 20 : -20, top ? 10 : -10, { left, top }),
        960,
        540,
      )
      assert.ok(Math.abs(result.w - g.w + 20) < 0.001)
      assert.ok(Math.abs(result.h - g.h + 10) < 0.001)
      assert.ok(Math.abs(result.left - g.left - (left ? 20 : 0)) < 0.001)
      assert.ok(Math.abs(result.top - g.top - (top ? 10 : 0)) < 0.001)
    }
})

test('edge grips change one dimension and keep the opposite edge fixed', () => {
  const g = geometry({ x: 0.5, y: 0.5, w: 0.5, h: 0.5 }, 960, 540)
  for (const left of [true, false]) {
    const a = geometry(transformFrame(g, 20, 10, { left }), 960, 540)
    assert.equal(a.top, g.top)
    assert.equal(a.h, g.h)
    assert.ok(Math.abs(a.w - (g.w + (left ? -20 : 20))) < 0.001)
    assert.ok(Math.abs(a.left - (g.left + (left ? 20 : 0))) < 0.001)
  }
  for (const top of [true, false]) {
    const b = geometry(transformFrame(g, 20, 10, { top }), 960, 540)
    assert.equal(b.left, g.left)
    assert.equal(b.w, g.w)
    assert.ok(Math.abs(b.h - (g.h + (top ? -10 : 10))) < 0.001)
    assert.ok(Math.abs(b.top - (g.top + (top ? 10 : 0))) < 0.001)
  }
})

test('top and bottom use the same default size', () => {
  const top = geometry(preset(1, 540).frame, 960, 540),
    bottom = geometry(preset(7, 540).frame, 960, 540)
  assert.deepEqual([top.w, top.h], [bottom.w, bottom.h])
})

test('moving a clamped frame preserves its dimensions when the player grows', () => {
  const frame = { x: 0.2, y: 0.3, w: 0.25, h: 0.2 }
  const g = geometry(frame, 240, 180)
  const moved = transformFrame(g, 20, 10, null)
  assert.equal(moved.w, frame.w)
  assert.equal(moved.h, frame.h)
  assert.equal(transformFrame(g, 20, 0, { left: false }).h, frame.h)
})
