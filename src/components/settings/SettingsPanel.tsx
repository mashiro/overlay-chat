import { i18n } from '#i18n'
import { createEffect, createSignal, flush, onCleanup } from 'solid-js'
import type { Preferences } from '../../overlay/preferences'
import { DesignLink } from './DesignLink'
import { SettingsHeader } from './SettingsHeader'
import { BasicSettings } from './BasicSettings'
import { DesignSettings } from './DesignSettings'
import { ResetMenu } from './ResetMenu'

interface SettingsPanelProps {
  preferences: Preferences
  host: HTMLElement
  draw: () => void
  open: boolean
  close: () => void
}

export function SettingsPanel(props: SettingsPanelProps) {
  const [design, setDesign] = createSignal(false)
  const [menuOpen, setMenuOpen] = createSignal(false)
  let more!: HTMLButtonElement
  let basicPage!: HTMLDivElement
  let designPage!: HTMLDivElement
  let customize!: HTMLButtonElement
  let back!: HTMLButtonElement

  createEffect(
    () => props.open,
    (open) => {
      if (open) basicPage.scrollTop = 0
      else {
        setMenuOpen(false)
        setDesign(false)
      }
    },
  )
  function switchPage(next: boolean) {
    setMenuOpen(false)
    setDesign(next)
    flush()
    if (next) {
      designPage.scrollTop = 0
      back.focus()
    } else customize.focus()
  }
  function closeMenu() {
    setMenuOpen(false)
    more.focus()
  }
  function escape(event: KeyboardEvent) {
    if (!props.open || event.key !== 'Escape') return
    event.preventDefault()
    event.stopPropagation()
    if (menuOpen()) closeMenu()
    else props.close()
  }
  document.addEventListener('keydown', escape, true)
  onCleanup(() => document.removeEventListener('keydown', escape, true))

  return (
    <section id="settings" aria-label={i18n.t('settings')} hidden={!props.open}>
      <div
        class="settings-page"
        id="basic"
        ref={(el) => {
          basicPage = el
        }}
        hidden={design()}
      >
        <BasicSettings
          preferences={props.preferences}
          draw={props.draw}
          menu={
            <ResetMenu
              host={props.host}
              preferences={props.preferences}
              draw={props.draw}
              open={menuOpen()}
              setOpen={setMenuOpen}
              triggerRef={(el) => {
                more = el
              }}
            />
          }
        />
        <DesignLink
          design={props.preferences.settings.design}
          buttonRef={(el) => {
            customize = el
          }}
          onClick={() => switchPage(true)}
        />
      </div>
      <div
        class="settings-page"
        id="design"
        ref={(el) => {
          designPage = el
        }}
        hidden={!design()}
      >
        <SettingsHeader
          title={i18n.t('design')}
          backRef={(el) => {
            back = el
          }}
          onBack={() => switchPage(false)}
        />
        <DesignSettings preferences={props.preferences} draw={props.draw} />
      </div>
    </section>
  )
}
