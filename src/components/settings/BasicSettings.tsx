import { i18n } from '#i18n'
import type { Preferences } from '../../overlay/preferences'
import { Group } from '../fields/Group'
import { FieldStack } from '../fields/FieldStack'
import { Slider } from '../fields/Slider'
import { Toggle } from '../fields/Toggle'
import { maxLevel, type Flow } from '../../overlay/layout'
import type { JSX } from '@solidjs/web'
import { ModeSelector } from './ModeSelector'

export function BasicSettings(props: {
  preferences: Preferences
  draw: () => void
  menu: JSX.Element
}) {
  const { settings, update, save, setVideoExpanded } = props.preferences
  function changeMode(flow: Flow) {
    if (settings.flow === flow) return
    update((draft) => {
      draft.flow = flow
    })
    props.draw()
    save('flow')
  }
  function changeLevel(key: 'fontLevel' | 'densityLevel' | 'alpha', value: number) {
    update((draft) => {
      draft[key] = value
    })
    if (key !== 'alpha') props.draw()
  }
  return (
    <>
      <Group>
        <div class="group-heading" id="settings-heading">
          <h3 id="mode-title">{i18n.t('mode')}</h3>
          {props.menu}
        </div>
        <ModeSelector value={settings.flow} onSelect={changeMode} />
      </Group>
      <Group>
        <FieldStack id="sliders">
          <Slider
            id="fontLevel"
            label={i18n.t('font')}
            value={settings.fontLevel}
            max={maxLevel}
            onValue={(value) => changeLevel('fontLevel', value)}
            onCommit={() => save('fontLevel')}
          />
          <Slider
            id="densityLevel"
            label={i18n.t('spacing')}
            value={settings.densityLevel}
            max={maxLevel}
            hidden={settings.flow === 'popup'}
            onValue={(value) => changeLevel('densityLevel', value)}
            onCommit={() => save('densityLevel')}
          />
          <Slider
            id="alpha"
            label={i18n.t('opacity')}
            value={settings.alpha}
            min={25}
            max={100}
            unit="%"
            onValue={(value) => changeLevel('alpha', value)}
            onCommit={() => save('alpha')}
          />
        </FieldStack>
      </Group>
      <Group>
        <FieldStack id="switches">
          <Toggle
            id="wrap"
            label={i18n.t('wrap')}
            value={settings.wrap}
            onValue={(value) => {
              update((draft) => {
                draft.wrap = value
              })
              props.draw()
              save('wrap')
            }}
          />
          {setVideoExpanded && (
            <Toggle
              id="expandVideo"
              label={i18n.t('expandVideo')}
              value={settings.expandVideo}
              onValue={(value) => {
                update((draft) => {
                  draft.expandVideo = value
                })
                setVideoExpanded(value)
                save('expandVideo')
              }}
            />
          )}
        </FieldStack>
      </Group>
    </>
  )
}
