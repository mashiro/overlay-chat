import { i18n } from '#i18n'
import { createEffect, createSignal, onCleanup } from 'solid-js'

export type Tool = 'layout' | 'settings' | null

interface ToolbarProps {
  player: Element
  tool: Tool
  show: (tool: Tool) => void
  enabled: boolean
  title?: string
  toggleReader: () => void
}

export function Toolbar(props: ToolbarProps) {
  const [idle, setIdle] = createSignal(false)
  let timer: number | undefined
  function hideIdle() {
    if (props.tool === null) setIdle(true)
  }
  function reveal() {
    setIdle(false)
    clearTimeout(timer)
    timer = window.setTimeout(hideIdle, 500)
  }
  function escape(event: KeyboardEvent) {
    if (props.tool !== 'layout' || event.key !== 'Escape') return
    event.preventDefault()
    event.stopPropagation()
    props.show(null)
  }
  createEffect(() => props.tool, reveal)
  props.player.addEventListener('pointermove', reveal)
  props.player.addEventListener('pointerleave', hideIdle)
  document.addEventListener('keydown', escape, true)
  onCleanup(() => {
    clearTimeout(timer)
    props.player.removeEventListener('pointermove', reveal)
    props.player.removeEventListener('pointerleave', hideIdle)
    document.removeEventListener('keydown', escape, true)
  })
  return (
    <div id="toolbar" class={idle() ? 'idle' : ''}>
      <button
        id="hide"
        hidden={props.tool !== null}
        aria-pressed={props.enabled ? 'true' : 'false'}
        title={i18n.t(props.enabled ? 'disable' : 'enable')}
        onClick={props.toggleReader}
        aria-label={i18n.t('comments')}
        aria-controls="feed"
      >
        <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
          <path
            class="chat-icon"
            d="M6 15H5a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3h-5l-4 3Z M6 7h8M6 11h5"
          />
          <path class="slash" d="M2 2l16 16M7 3h8a3 3 0 0 1 3 3v6M2 6v6a3 3 0 0 0 3 3h1v3l4-3h2" />
        </svg>
      </button>
      <button
        id="layout"
        hidden={props.tool !== null}
        title={i18n.t('hint', [props.title ?? i18n.t('disabled')])}
        onClick={() => props.show('layout')}
        aria-controls="box"
        aria-label={i18n.t('layout')}
      >
        <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
          <path d="M10 2v16M2 10h16M7 5l3-3 3 3M7 15l3 3 3-3M5 7l-3 3 3 3M15 7l3 3-3 3" />
        </svg>
      </button>
      <button
        id="toggle"
        hidden={props.tool !== null}
        onClick={() => props.show('settings')}
        aria-controls="settings"
        aria-label={i18n.t('settings')}
      >
        <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true">
          <g class="settings-icon">
            <path d="M2 6h3m5 0h8M2 14h8m5 0h3" />
            <circle cx="7.5" cy="6" r="2.5" />
            <circle cx="12.5" cy="14" r="2.5" />
          </g>
        </svg>
        <span>{i18n.t('settings')}</span>
      </button>
      <button id="done" hidden={props.tool === null} onClick={() => props.show(null)}>
        <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true">
          <path d="M3.5 10.5 8 15l9-10" />
        </svg>
        <span>{i18n.t('done')}</span>
      </button>
    </div>
  )
}
