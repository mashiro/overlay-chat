import { i18n } from '#i18n'

export function SettingsHeader(props: {
  title: string
  backRef: (button: HTMLButtonElement) => void
  onBack: () => void
}) {
  return (
    <header>
      <button
        class="navigation back"
        id="basic-toggle"
        ref={props.backRef}
        onClick={props.onBack}
        aria-controls="basic"
        aria-label={i18n.t('back')}
      >
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path d="m13 4-6 6 6 6" />
        </svg>
        <span>{i18n.t('back')}</span>
      </button>
      <strong>{props.title}</strong>
    </header>
  )
}
