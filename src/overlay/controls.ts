import { i18n } from '#i18n'
import { slider, toggle } from './fields'
import { bindDesign } from './design-controls'
import { defaults, type Preferences } from './preferences'
import type { View } from './view'
import { maxLevel } from './layout'

export function bindControls(view: View, preferences: Preferences, draw: () => void) {
  const { $ } = view
  const { settings, save, setVideoExpanded } = preferences
  const renderDesign = bindDesign(view, preferences, draw)
  const sliders = $('#sliders')
  const fields = {
    fontLevel: slider(sliders, 'fontLevel', i18n.t('font'), { max: maxLevel }),
    densityLevel: slider(sliders, 'densityLevel', i18n.t('spacing'), { max: maxLevel }),
    alpha: slider(sliders, 'alpha', i18n.t('opacity'), { min: 25, max: 100, unit: '%' }),
  }
  const feed = $('#feed')
  const switches = $('#switches')
  const wrap = toggle(switches, 'wrap', i18n.t('wrap'))
  wrap.onchange = () => {
    settings.wrap = wrap.checked
    draw()
    save('wrap')
  }
  if (setVideoExpanded) {
    const expand = toggle(switches, 'expandVideo', i18n.t('expandVideo'))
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
    fields.fontLevel.setValue(settings.fontLevel)
    fields.densityLevel.setValue(settings.densityLevel)
    fields.alpha.setValue(settings.alpha)
    fields.densityLevel.row.hidden = settings.flow === 'popup'
    feed.style.opacity = String(settings.alpha / 100)
  }
  const more = $('#more')
  more.onclick = () => view.showResetMenu($('#reset-menu').hidden === true)
  $('#reset').onclick = () => {
    view.showResetMenu(false)
    more.focus()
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
  for (const id of ['fontLevel', 'densityLevel', 'alpha'] as const) {
    const { input } = fields[id]
    input.oninput = () => {
      settings[id] = input.valueAsNumber
      if (id !== 'alpha') draw()
      else renderSettings()
    }
    input.onchange = () => save(id)
  }
  return renderSettings
}
