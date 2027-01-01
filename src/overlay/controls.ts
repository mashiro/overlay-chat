import { bindDesign } from './design-controls'
import { defaults, type Preferences } from './preferences'
import { setRange, type View } from './view'
import { maxLevel } from './layout'

export function bindControls(view: View, preferences: Preferences, draw: () => void) {
  const { $ } = view
  const { settings, save, setVideoExpanded } = preferences
  const renderDesign = bindDesign(view, preferences, draw)
  const fields = ['fontLevel', 'alpha', 'densityLevel'] as const
  for (const id of ['fontLevel', 'densityLevel'])
    $<HTMLInputElement>('#' + id).max = String(maxLevel)
  const feed = $('#feed')
  const wrap = $<HTMLInputElement>('#wrap')
  wrap.onchange = () => {
    settings.wrap = wrap.checked
    draw()
    save('wrap')
  }
  if (setVideoExpanded) {
    const expand = $<HTMLInputElement>('#expandVideo')
    $('label[data-i18n="expandVideo"]').hidden = false
    expand.checked = settings.expandVideo
    expand.onchange = () => {
      settings.expandVideo = expand.checked
      setVideoExpanded(expand.checked)
      save('expandVideo')
    }
  }
  const modes = ['popup', 'scroll'] as const
  for (const mode of modes) {
    $('#' + mode).onclick = () => {
      if (settings.flow === mode) return
      settings.flow = mode
      draw()
      save('flow')
    }
  }
  function renderSettings() {
    for (const mode of modes)
      $('#' + mode).setAttribute('aria-pressed', String(settings.flow === mode))
    wrap.checked = settings.wrap
    renderDesign()
    for (const id of fields) setRange($<HTMLInputElement>('#' + id), settings[id])
    $('#alpha + output').textContent = settings.alpha + '%'
    const popup = settings.flow === 'popup'
    $('#side-density').hidden = popup
    feed.style.opacity = String(settings.alpha / 100)
  }
  $('#reset').onclick = () => {
    for (const highlight of settings.highlights) highlight.enabled = true
    Object.assign(settings, defaults(view.host.clientHeight), {
      highlights: settings.highlights,
      expandVideo: settings.expandVideo,
      frame: settings.frame,
      flow: settings.flow,
    })
    draw()
    save('reset')
  }
  for (const id of fields) {
    const input = $<HTMLInputElement>('#' + id)
    input.oninput = () => {
      settings[id] = input.valueAsNumber
      if (id !== 'alpha') draw()
      else renderSettings()
    }
    input.onchange = () => save(id)
  }
  return renderSettings
}
