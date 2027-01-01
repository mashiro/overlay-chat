import { i18n } from '#i18n'
import { presets, type Design } from './design'
import type { Preferences } from './preferences'
import { colorPicker, slider, toggle } from './fields'
import type { View } from './view'

function paint(el: HTMLElement, design: Design) {
  const opacity = Math.round(design.density * 2.55)
    .toString(16)
    .padStart(2, '0')
  el.style.setProperty('--ink', design.ink)
  el.style.setProperty('--paper', design.paper + opacity)
  el.style.setProperty('--radius', design.radius + 'px')
  el.style.setProperty('--weight', design.bold ? '700' : '400')
  el.style.setProperty(
    '--shadow',
    design.shadow ? '0 0 2px #000, 0 1px 3px #000, 0 1px 5px #000b' : 'none',
  )
}

export function bindDesign({ $ }: View, { settings, save }: Preferences, draw: () => void) {
  const appearance = $('#appearance')
  const background = $('#background-fields')
  const ink = colorPicker(appearance, 'ink', i18n.t('textColor'))
  const paper = colorPicker(appearance, 'paper', i18n.t('background'))
  const bold = toggle(appearance, 'bold', i18n.t('bold'))
  const shadow = toggle(appearance, 'shadow', i18n.t('shadow'))
  const density = slider(background, 'density', i18n.t('backgroundOpacity'), {
    max: 100,
    unit: '%',
  })
  const radius = slider(background, 'radius', i18n.t('radius'), { max: 30, unit: 'px' })
  const inputs = { ink, bold, shadow, paper, density: density.input, radius: radius.input }
  const feed = $('#feed'),
    sample = $('#sample')
  const presetButtons = Object.entries(presets).map(([name, design]) => {
    const button = document.createElement('button')
    button.textContent = i18n.t(name as keyof typeof presets)
    button.style.setProperty('--swatch', design.density === 0 ? 'transparent' : design.paper)
    button.style.setProperty('--swatch-ink', design.ink)
    button.onclick = () => {
      const resize = settings.design.bold !== design.bold
      settings.design = { ...design }
      if (resize) draw()
      else render()
      save('design')
    }
    $('#presets').append(button)
    return { button, design }
  })
  const box = $('#box')
  const highlights = settings.highlights.map((option) => {
    const field = toggle($('#highlights'), option.key, i18n.t(option.key))
    field.onchange = () => {
      option.enabled = field.checked
      render()
      save(option.key)
    }
    return { option, field }
  })
  function render() {
    for (const { option, field } of highlights) {
      field.checked = option.enabled
      box.classList.toggle(option.key, option.enabled)
    }
    const design = settings.design
    paint(feed, design)
    paint(sample, design)
    paint($('#swatch'), design)
    sample.style.opacity = String(settings.alpha / 100)
    for (const { button, design: preset } of presetButtons) {
      const active = (Object.keys(preset) as (keyof Design)[]).every(
        (key) => preset[key] === settings.design[key],
      )
      button.setAttribute('aria-pressed', String(active))
    }
    ink.value = design.ink
    paper.value = design.paper
    density.setValue(design.density)
    radius.setValue(design.radius)
    bold.checked = design.bold
    shadow.checked = design.shadow
  }
  for (const key of ['ink', 'paper', 'density', 'radius', 'bold', 'shadow'] as const) {
    const field = inputs[key]
    field.oninput = () => {
      if (key === 'ink' || key === 'paper') settings.design[key] = field.value
      else if (key === 'density' || key === 'radius') settings.design[key] = field.valueAsNumber
      else settings.design[key] = field.checked
      if (key === 'bold') draw()
      else render()
    }
    field.onchange = () => save(key)
  }
  return render
}
