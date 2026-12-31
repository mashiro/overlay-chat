import { i18n } from '#i18n'
import type { View } from './view'

export function bindToolbar(player: Element, { $ }: View, changeEnabled: () => void) {
  let hideTimer: number | undefined
  const box = $('#box')
  const toolbar = $('#toolbar'),
    enable = $('#hide'),
    layout = $('#layout'),
    done = $('#done'),
    toggle = $('#toggle'),
    panel = $('section')
  function hideIdle() {
    if (done.hidden) toolbar.classList.add('idle')
  }
  function reveal() {
    toolbar.classList.remove('idle')
    clearTimeout(hideTimer)
    if (done.hidden) hideTimer = window.setTimeout(hideIdle, 500)
  }
  player.addEventListener('pointermove', reveal)
  player.addEventListener('pointerleave', hideIdle)
  reveal()
  function show(tool: 'layout' | 'settings' | null) {
    const idle = tool === null
    enable.hidden = layout.hidden = toggle.hidden = !idle
    done.hidden = idle
    panel.hidden = $('#modes').hidden = tool !== 'settings'
    box.classList.toggle('edit', tool === 'layout')
    reveal()
  }
  layout.onclick = () => show('layout')
  toggle.onclick = () => show('settings')
  done.onclick = () => show(null)
  const closeOnEscape = (event: KeyboardEvent) => {
    if (done.hidden || event.key !== 'Escape') return
    event.preventDefault()
    event.stopPropagation()
    show(null)
  }
  document.addEventListener('keydown', closeOnEscape, true)
  enable.onclick = changeEnabled

  return {
    updateTitle(title: string | undefined) {
      layout.title = i18n.t('hint', [title ?? i18n.t('disabled')])
    },
    render(enabled: boolean) {
      enable.setAttribute('aria-pressed', String(enabled))
      enable.title = enabled ? i18n.t('disable') : i18n.t('enable')
    },
    dispose() {
      document.removeEventListener('keydown', closeOnEscape, true)
      clearTimeout(hideTimer)
      player.removeEventListener('pointermove', reveal)
      player.removeEventListener('pointerleave', hideIdle)
    },
  }
}
