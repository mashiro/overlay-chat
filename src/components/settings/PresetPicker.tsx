import { i18n } from '#i18n'
import { presets, type DesignPreset } from '../../overlay/design'
import { matchesDesignPreset, type Settings } from '../../overlay/preferences'

export function PresetPicker(props: {
  settings: Settings
  onSelect: (preset: DesignPreset) => void
}) {
  return (
    <div class="choices chips" id="presets" role="group" aria-label={i18n.t('presets')}>
      {Object.entries(presets).map(([name, preset]) => (
        <button
          style={{
            '--swatch': preset.design.density === 0 ? 'transparent' : preset.design.paper,
            '--swatch-ink': preset.design.ink,
          }}
          aria-pressed={matchesDesignPreset(props.settings, preset) ? 'true' : 'false'}
          onClick={() => props.onSelect(preset)}
        >
          {i18n.t(name as keyof typeof presets)}
        </button>
      ))}
    </div>
  )
}
