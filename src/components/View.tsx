import { i18n } from '#i18n'
import { createSignal, flush } from 'solid-js'
import { render } from '@solidjs/web'
import type { CommentReader } from '../sites/site'
import { anchors, type Grip } from '../overlay/layout'
import { SettingsPanel } from './settings/SettingsPanel'
import { designStyle } from '../overlay/design'
import { Toolbar, type Tool } from './Toolbar'
import type { Preferences } from '../overlay/preferences'
import style from './View.css?inline'

const handles = {
  top: { top: true },
  bottom: { top: false },
  left: { left: true },
  right: { left: false },
  'top-left': { top: true, left: true },
  'top-right': { top: true, left: false },
  'bottom-left': { top: false, left: true },
  'bottom-right': { top: false, left: false },
} satisfies Record<string, Grip>
export function makeView(
  player: Element,
  preferences: Preferences,
  reader: CommentReader | undefined,
  toggleReader: () => void,
  draw: () => void,
) {
  const host = document.createElement('quiet-overlay')
  host.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:40;overflow:hidden'
  host.dataset.site = location.hostname
  host.lang = i18n.t('language')
  const root = host.attachShadow({ mode: 'open' })
  const { settings } = preferences
  const [tool, show] = createSignal<Tool>(null)
  const [current, setReader] = createSignal(reader)
  const grips = new Map<HTMLElement, Grip>()
  let box!: HTMLDivElement
  let targets!: HTMLDivElement
  let feed!: HTMLDivElement
  let exits!: HTMLDivElement
  const dispose = render(
    () => (
      <>
        <style>{style}</style>
        <div
          id="box"
          ref={(el) => {
            box = el
          }}
          class={[tool() === 'layout' ? 'edit' : '', settings.wrap ? 'wrap' : ''].join(' ')}
        >
          <div
            class={
              'viewport ' +
              settings.highlights
                .filter((option) => option.enabled)
                .map((option) => option.key)
                .join(' ')
            }
          >
            <div
              id="feed"
              ref={(el) => {
                feed = el
              }}
              hidden={!current()}
              style={{ ...designStyle(settings.design), opacity: settings.alpha / 100 }}
            />
            <div
              id="exits"
              ref={(el) => {
                exits = el
              }}
              class="pop"
              aria-hidden="true"
            />
          </div>
          {Object.entries(handles).map(([id, grip]) => (
            <div
              class="grip"
              id={id}
              ref={(el) => {
                grips.set(el, grip)
              }}
            />
          ))}
        </div>
        <div
          id="targets"
          ref={(el) => {
            targets = el
          }}
          hidden
        >
          {anchors.map((a) => (
            <i data-id={a.id} style={{ left: a.x * 100 + '%', top: a.y * 100 + '%' }}>
              {i18n.t(a.name)}
            </i>
          ))}
        </div>
        <Toolbar
          player={player}
          tool={tool()}
          show={show}
          enabled={!!current()}
          title={current()?.title}
          toggleReader={toggleReader}
        />
        <SettingsPanel
          host={host}
          preferences={preferences}
          open={tool() === 'settings'}
          close={() => show(null)}
          draw={draw}
        />
      </>
    ),
    root,
  )
  flush()
  for (const event of [
    'click',
    'dblclick',
    'mousedown',
    'pointerdown',
    'keydown',
    'keyup',
    'pointerup',
    'mouseup',
  ])
    root.addEventListener(event, (e) => e.stopPropagation())
  player.append(host)
  return { host, box, targets, feed, exits, grips, dispose, setReader }
}
export type View = ReturnType<typeof makeView>
