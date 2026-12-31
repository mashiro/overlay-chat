import { isPopup } from './layout'
import { i18n } from '#i18n'
import { presets, resolveDesign, type Design } from './design'
import type { Preferences } from './preferences'
import { setRange, type View } from './view'

function paint(el: HTMLElement, design: ReturnType<typeof resolveDesign>) {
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
  const toggle = $('#design-toggle'),
    basicToggle = $('#basic-toggle'),
    editor = $('#design'),
    basic = $('#basic')
  const input = (key: keyof Design) => $<HTMLInputElement>('#' + key)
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
  function render() {
    const design = resolveDesign(settings.design, isPopup(settings.pos))
    paint(feed, design)
    paint(sample, design)
    sample.style.fontSize = settings.font + 'px'
    sample.style.opacity = String(settings.alpha / 100)
    for (const { button, design: preset } of presetButtons) {
      const active = (Object.keys(preset) as (keyof Design)[]).every(
        (key) => preset[key] === settings.design[key],
      )
      button.setAttribute('aria-pressed', String(active))
    }
    for (const key of ['ink', 'paper'] as const) input(key).value = design[key]
    for (const key of ['density', 'radius'] as const) setRange(input(key), design[key])
    for (const key of ['bold', 'shadow'] as const) input(key).checked = design[key]
    $('#density-value').textContent = design.density + '%'
    $('#radius-value').textContent = design.radius + 'px'
  }
  function selectDesign(selected: boolean) {
    editor.hidden = !selected
    basic.hidden = selected
    toggle.setAttribute('aria-pressed', String(selected))
    basicToggle.setAttribute('aria-pressed', String(!selected))
    $('#settings').scrollTop = 0
  }
  toggle.onclick = () => selectDesign(true)
  basicToggle.onclick = () => selectDesign(false)
  for (const key of ['ink', 'paper', 'density', 'radius', 'bold', 'shadow'] as const) {
    const field = input(key)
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
