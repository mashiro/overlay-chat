import { i18n } from '#i18n'
import { bindDesign } from './design-controls'
import { maxVisible } from '../comments/limits'
import { defaults, type Preferences } from './preferences'
import { setRange, type View } from './view'
import * as layout from './layout'

export function bindControls(view: View, preferences: Preferences, draw: () => void) {
  const { $ } = view
  const { settings, save } = preferences
  const renderDesign = bindDesign(view, preferences, draw)
  const fields = ['font', 'count', 'alpha', 'sideDensity'] as const
  const units = { font: 'px', alpha: '%', sideDensity: '' }
  $<HTMLInputElement>('#sideDensity').max = String(layout.maxDensity)
  $<HTMLInputElement>('#count').max = String(maxVisible)
  const feed = $('#feed')
  function renderSettings() {
    renderDesign()
    for (const id of fields) {
      const input = $<HTMLInputElement>('#' + id)
      setRange(input, settings[id])
      input.nextElementSibling!.textContent =
        id === 'count' ? i18n.t('count', [String(settings.count)]) : settings[id] + units[id]
    }
    const popup = layout.isPopup(settings.pos)
    $('#side-density').hidden = popup
    $('#popup-count').hidden = !popup
    feed.style.opacity = String(settings.alpha / 100)
  }
  $('#reset').onclick = () => {
    Object.assign(settings, defaults(settings.pos))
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
