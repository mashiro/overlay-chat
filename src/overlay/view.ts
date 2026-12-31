import { i18n } from '#i18n'
import { anchors } from './layout'
import style from './style.css?inline'
import template from './template.html?raw'
type Messages = import('#i18n').GeneratedI18nStructure
type Label = {
  [K in keyof Messages]: Messages[K]['substitutions'] extends 0 ? K : never
}[keyof Messages]

export function makeView(player: Element) {
  const host = document.createElement('quiet-overlay')
  host.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:40;overflow:hidden'
  host.dataset.site = location.hostname
  host.lang = i18n.t('language')
  const root = host.attachShadow({ mode: 'open' })

  root.innerHTML = '<style>' + style + '</style>' + template
  for (const el of root.querySelectorAll<HTMLElement>('[data-i18n]')) {
    el.prepend(i18n.t(el.dataset.i18n as Label))
  }
  for (const el of root.querySelectorAll<HTMLElement>('[data-i18n-label]')) {
    el.setAttribute('aria-label', i18n.t(el.dataset.i18nLabel as Label))
  }
  function $<T extends HTMLElement = HTMLElement>(selector: string) {
    const node = root.querySelector<T>(selector)
    if (!node) throw new Error('Missing overlay element ' + selector)
    return node
  }
  for (const a of anchors) {
    const target = document.createElement('i')
    target.textContent = i18n.t(a.name)
    target.style.left = a.x * 100 + '%'
    target.style.top = a.y * 100 + '%'
    target.dataset.id = String(a.id)
    $('#targets').append(target)
  }
  for (const event of [
    'click',
    'dblclick',
    'mousedown',
    'pointerdown',
    'keydown',
    'keyup',
    'pointerup',
    'mouseup',
  ])
    root.addEventListener(event, (e) => e.stopPropagation())
  player.append(host)
  return { host, $ }
}

export type View = ReturnType<typeof makeView>

export function setRange(input: HTMLInputElement, value: number) {
  input.value = String(value)
  const progress = (value - Number(input.min)) / (Number(input.max) - Number(input.min))
  input.style.setProperty('--progress', progress * 100 + '%')
}
