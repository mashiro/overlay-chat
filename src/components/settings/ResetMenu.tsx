import { i18n } from '#i18n'
import { onCleanup } from 'solid-js'
import { defaults, type Preferences } from '../../overlay/preferences'

interface ResetMenuProps {
  host: HTMLElement
  preferences: Preferences
  draw: () => void
  open: boolean
  setOpen: (open: boolean) => void
  triggerRef: (element: HTMLButtonElement) => void
}

export function ResetMenu(props: ResetMenuProps) {
  const { update, save } = props.preferences
  let more!: HTMLButtonElement
  let menu!: HTMLDivElement
  function dismissMenu(event: Event) {
    if (!props.open) return
    const path = event.composedPath()
    if (!path.includes(menu) && !path.includes(more)) props.setOpen(false)
  }
  const root = props.host.shadowRoot!
  document.addEventListener('pointerdown', dismissMenu, true)
  document.addEventListener('focusin', dismissMenu, true)
  root.addEventListener('focusin', dismissMenu, true)
  onCleanup(() => {
    document.removeEventListener('pointerdown', dismissMenu, true)
    document.removeEventListener('focusin', dismissMenu, true)
    root.removeEventListener('focusin', dismissMenu, true)
  })

  function reset() {
    props.setOpen(false)
    more.focus()
    const { fontLevel, densityLevel, alpha, wrap, design } = defaults(props.host.clientHeight)
    update((draft) => {
      Object.assign(draft, { fontLevel, densityLevel, alpha, wrap, design })
      for (const highlight of draft.highlights) highlight.enabled = true
    })
    props.draw()
    save('reset')
  }
  return (
    <>
      <button
        class="icon-button"
        id="more"
        aria-label={i18n.t('more')}
        ref={(el) => {
          more = el
          props.triggerRef(el)
        }}
        aria-expanded={props.open ? 'true' : 'false'}
        onClick={() => props.setOpen(!props.open)}
        aria-controls="reset-menu"
      >
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path d="M3 10h.1M10 10h.1M17 10h.1" />
        </svg>
      </button>
      <div
        class="popover"
        id="reset-menu"
        ref={(el) => {
          menu = el
        }}
        hidden={!props.open}
      >
        <button id="reset" onClick={reset} aria-describedby="reset-note">
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M3 4v5h5M3 9a7 7 0 1 1 1 5" />
          </svg>
          <span>{i18n.t('reset')}</span>
        </button>
        <small class="note" id="reset-note">
          {i18n.t('resetNote')}
        </small>
      </div>
    </>
  )
}
