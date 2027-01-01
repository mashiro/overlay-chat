import { i18n } from '#i18n'
import type { Flow } from '../../overlay/layout'

export function ModeSelector(props: { value: Flow; onSelect: (mode: Flow) => void }) {
  return (
    <div class="choices segmented" id="modes" role="group" aria-labelledby="mode-title">
      <button
        id="popup"
        aria-pressed={props.value === 'popup' ? 'true' : 'false'}
        onClick={() => props.onSelect('popup')}
      >
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <rect x="2" y="3" width="10" height="6" rx="2" />
          <rect x="8" y="11" width="10" height="6" rx="2" />
        </svg>
        <span>{i18n.t('popup')}</span>
      </button>
      <button
        id="scroll"
        aria-pressed={props.value === 'scroll' ? 'true' : 'false'}
        onClick={() => props.onSelect('scroll')}
      >
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path d="M2 5h9M2 10h7M2 15h9M16 16V4m-3 3 3-3 3 3" />
        </svg>
        <span>{i18n.t('scroll')}</span>
      </button>
    </div>
  )
}
