import { i18n } from '#i18n'
import { Group } from '../fields/Group'
import { designStyle, type DesignPreset } from '../../overlay/design'
import type { Settings } from '../../overlay/preferences'
import { PresetPicker } from './PresetPicker'

export function DesignPreview(props: {
  settings: Settings
  onSelect: (preset: DesignPreset) => void
}) {
  return (
    <Group>
      <div class="preview" id="preview">
        <span
          class="sample"
          id="sample"
          style={{ ...designStyle(props.settings.design), opacity: props.settings.alpha / 100 }}
        >
          {i18n.t('sample')}
        </span>
      </div>
      <PresetPicker settings={props.settings} onSelect={props.onSelect} />
    </Group>
  )
}
