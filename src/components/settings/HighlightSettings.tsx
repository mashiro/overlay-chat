import { i18n } from '#i18n'
import type { Preferences } from '../../overlay/preferences'
import { Group } from '../fields/Group'
import { FieldStack } from '../fields/FieldStack'
import { Toggle } from '../fields/Toggle'

export function HighlightSettings(props: { preferences: Preferences }) {
  const { settings, update, save } = props.preferences
  return (
    <Group>
      <FieldStack id="highlights" label={i18n.t('highlights')}>
        {settings.highlights.map((option, index) => (
          <Toggle
            id={option.key}
            label={i18n.t(option.key)}
            value={option.enabled}
            onValue={(value) => {
              update((draft) => {
                draft.highlights[index]!.enabled = value
              })
              save(option.key)
            }}
          />
        ))}
      </FieldStack>
    </Group>
  )
}
