import { flush } from 'solid-js'
import type { CommentReader } from '../sites/site'
import { fontPixels, type Preferences } from './preferences'
import { makeView } from '../components/View'
import { bindPosition } from './position'
import { createFeed } from './feed'

export function mount(
  player: Element,
  getReader: () => CommentReader | undefined,
  preferences: Preferences,
  toggleReader: () => void,
) {
  const view = makeView(player, preferences, getReader(), changeEnabled, draw)
  const { host } = view
  const position = bindPosition(view, preferences, draw)
  const feed = createFeed(view, preferences.settings, getReader, position.dragging)
  function draw() {
    position.render()
    const font = fontPixels(host.clientHeight, preferences.settings.fontLevel)
    host.style.setProperty('--chat-font', font + 'px')
    feed.reflow(font)
  }
  const observer = new ResizeObserver(draw)
  observer.observe(host)
  draw()
  let frame: number | undefined
  function scheduleLive() {
    if (frame !== undefined) return
    frame = requestAnimationFrame(() => {
      frame = undefined
      feed.tick()
    })
  }
  // Also resume pending messages after a drag or player replacement.
  let timer: number | undefined
  function stop() {
    if (frame !== undefined) cancelAnimationFrame(frame)
    frame = undefined
    window.clearInterval(timer)
  }
  function start() {
    if (!getReader()) return
    scheduleLive()
    timer = window.setInterval(scheduleLive, 200)
  }
  function changeEnabled() {
    stop()
    feed.clear()
    toggleReader()
    view.setReader(getReader())
    flush()
    draw()
    start()
  }
  start()
  return {
    host,
    scheduleLive,
    dispose() {
      stop()
      observer.disconnect()
      feed.dispose()
      view.dispose()
      host.remove()
    },
  }
}
