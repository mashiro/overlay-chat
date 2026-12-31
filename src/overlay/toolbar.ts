import { i18n } from '#i18n'
import { isPopup, names, type Position } from './layout'
import type { View } from './view'

export function bindToolbar(player: Element, { $ }: View, changeEnabled: () => void) {
  let hideTimer: number | undefined
  const box = $('#box')
  const toolbar = $('#toolbar'),
    enable = $('#hide'),
    fold = $('#fold'),
    toggle = $('#toggle'),
    panel = $('section')
  function hideIdle() {
    if (fold.hidden) toolbar.classList.add('idle')
  }
  function reveal() {
    toolbar.classList.remove('idle')
    clearTimeout(hideTimer)
    if (fold.hidden) hideTimer = window.setTimeout(hideIdle, 500)
  }
  player.addEventListener('pointermove', reveal)
  player.addEventListener('pointerleave', hideIdle)
  reveal()
  function showPanel(open: boolean) {
    panel.hidden = !open
    fold.setAttribute('aria-expanded', String(open))
    fold.title = open ? i18n.t('collapse') : i18n.t('expand')
    fold.setAttribute('aria-label', fold.title)
  }
  fold.onclick = () => showPanel(Boolean(panel.hidden))
  const toggleSettings = () => {
    const editing = Boolean(fold.hidden)
    enable.hidden = editing
    fold.hidden = !editing
    showPanel(editing)
    box.classList.toggle('edit', editing)
    toggle.setAttribute('aria-expanded', String(editing))
    toggle.querySelector('span')!.textContent = editing ? i18n.t('done') : i18n.t('settings')
    reveal()
  }
  toggle.onclick = toggleSettings
  const closeOnEscape = (event: KeyboardEvent) => {
    if (fold.hidden || event.key !== 'Escape') return
    event.preventDefault()
    event.stopPropagation()
    toggleSettings()
  }
  document.addEventListener('keydown', closeOnEscape, true)
  enable.onclick = changeEnabled

  return {
    updateTitle(title: string | undefined) {
      toggle.title = i18n.t('hint', [title ?? i18n.t('disabled')])
    },
    render(enabled: boolean, pos: Position) {
      enable.setAttribute('aria-pressed', String(enabled))
      enable.title = enabled ? i18n.t('disable') : i18n.t('enable')
      const pin = $('#pin')
      pin.setAttribute('x', String(3 + 3 * (pos % 3)))
      pin.setAttribute('y', String(3.5 + 3 * Math.floor(pos / 3)))
      $('#status').textContent =
        i18n.t(names[pos]) + ' · ' + (isPopup(pos) ? i18n.t('popup') : i18n.t('scroll'))
    },
    dispose() {
      document.removeEventListener('keydown', closeOnEscape, true)
      clearTimeout(hideTimer)
      player.removeEventListener('pointermove', reveal)
      player.removeEventListener('pointerleave', hideIdle)
    },
  }
}
