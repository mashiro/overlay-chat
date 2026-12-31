import { bindToolbar } from './toolbar'
import type { CommentReader } from '../sites/site'
import { fontPixels, type Preferences } from './preferences'
import { makeView } from './view'
import { bindControls } from './controls'
import { bindPosition } from './position'
import { createFeed } from './feed'

export function mount(
  player: Element,
  getReader: () => CommentReader | undefined,
  preferences: Preferences,
  toggleReader: () => void,
) {
  const view = makeView(player)
  const { host, $ } = view
  const position = bindPosition(view, preferences, draw)
  const feed = createFeed(view, preferences.settings, getReader, position.dragging)
  const toolbar = bindToolbar(player, view, changeEnabled)
  const renderSettings = bindControls(view, preferences, draw)
  function draw() {
    position.render()
    const enabled = Boolean(getReader())
    $('#feed').hidden = !enabled
    toolbar.render(enabled)
    renderSettings()
    const font = fontPixels(host.clientHeight, preferences.settings.fontLevel)
    host.style.setProperty('--chat-font', font + 'px')
    feed.reflow(font)
  }
  function updateTitle() {
    toolbar.updateTitle(getReader()?.title)
  }
  const observer = new ResizeObserver(draw)
  observer.observe(host)
  draw()
  updateTitle()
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
    updateTitle()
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
      toolbar.dispose()
      feed.dispose()
      host.remove()
    },
  }
}
