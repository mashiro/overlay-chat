import { i18n } from '#i18n'
import { designStyle, type Design } from '../../overlay/design'
import { Group } from '../fields/Group'

export function DesignLink(props: {
  design: Design
  buttonRef: (button: HTMLButtonElement) => void
  onClick: () => void
}) {
  return (
    <Group>
      <button
        class="navigation forward"
        id="design-toggle"
        ref={props.buttonRef}
        onClick={props.onClick}
        aria-controls="design"
      >
        <span class="swatch" id="swatch" style={designStyle(props.design)} aria-hidden="true">
          Aa
        </span>
        <span>{i18n.t('design')}</span>
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path d="m7 4 6 6-6 6" />
        </svg>
      </button>
    </Group>
  )
}
