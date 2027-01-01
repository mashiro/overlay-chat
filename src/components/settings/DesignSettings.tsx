import { i18n } from '#i18n'
import { applyDesignPreset, type Preferences } from '../../overlay/preferences'
import { Group } from '../fields/Group'
import { FieldStack } from '../fields/FieldStack'
import { Slider } from '../fields/Slider'
import { Toggle } from '../fields/Toggle'
import type { DesignPreset, Design } from '../../overlay/design'
import { DesignPreview } from './DesignPreview'
import { HighlightSettings } from './HighlightSettings'
import { ColorPicker } from '../fields/ColorPicker'

export function DesignSettings(props: { preferences: Preferences; draw: () => void }) {
  const { settings, update, save } = props.preferences
  function applyPreset(preset: DesignPreset) {
    const resize = settings.design.bold !== preset.design.bold
    applyDesignPreset(props.preferences, preset)
    if (resize) props.draw()
  }
  function change<K extends keyof Design>(key: K, value: Design[K]) {
    update((draft) => {
      draft.design[key] = value
    })
    if (key === 'bold') props.draw()
    if (typeof value === 'boolean') save(key)
  }

  return (
    <>
      <DesignPreview settings={settings} onSelect={applyPreset} />
      <Group>
        <FieldStack id="appearance" columns>
          <ColorPicker
            id="ink"
            label={i18n.t('textColor')}
            value={settings.design.ink}
            onValue={(value) => change('ink', value)}
            onCommit={() => save('ink')}
          />
          <ColorPicker
            id="paper"
            label={i18n.t('background')}
            value={settings.design.paper}
            onValue={(value) => change('paper', value)}
            onCommit={() => save('paper')}
          />
          <Toggle
            id="bold"
            label={i18n.t('bold')}
            value={settings.design.bold}
            onValue={(value) => change('bold', value)}
          />
          <Toggle
            id="shadow"
            label={i18n.t('shadow')}
            value={settings.design.shadow}
            onValue={(value) => change('shadow', value)}
          />
        </FieldStack>
        <FieldStack id="background-fields">
          <Slider
            id="density"
            label={i18n.t('backgroundOpacity')}
            max={100}
            unit="%"
            value={settings.design.density}
            onValue={(value) => change('density', value)}
            onCommit={() => save('density')}
          />
          <Slider
            id="radius"
            label={i18n.t('radius')}
            max={30}
            unit="px"
            value={settings.design.radius}
            onValue={(value) => change('radius', value)}
            onCommit={() => save('radius')}
          />
        </FieldStack>
      </Group>
      <HighlightSettings preferences={props.preferences} />
    </>
  )
}
