import type { ContentScriptContext } from 'wxt/utils/content-script-context'
import { createHistory, type Site, type CommentReader } from './sites/site'
import { mutations } from './comments/collector'
import { loadSettings } from './overlay/settings'
import { mount } from './overlay/mount'

function elementAdded(records: MutationRecord[], selector: string) {
  return records.some((record) =>
    Array.from(record.addedNodes).some(
      (node) => node instanceof Element && (node.matches(selector) || node.querySelector(selector)),
    ),
  )
}

export async function start(ctx: ContentScriptContext, site: Site) {
  const { initPreferences, expandVideo } = await loadSettings(site.highlights)
  let preferences: ReturnType<typeof initPreferences> | undefined
  if (ctx.isInvalid) return
  site.setVideoExpanded?.(expandVideo)
  let active: ReturnType<typeof mount> | undefined
  let key: string | undefined
  let identitySelector: string | undefined
  let identityElement: Element | null = null
  let history = createHistory()
  let reader: CommentReader | undefined
  function observePage(enabled: boolean) {
    lifecycle.observe(document, {
      ...mutations,
      characterData: enabled && !!site.observeText,
      ...(site.videoIdentity ? { attributeFilter: [site.videoIdentity.attribute] } : {}),
    })
  }
  function setEnabled(enabled: boolean) {
    reader?.dispose?.()
    lifecycle.disconnect()
    observePage(enabled)
    reader = enabled ? site.subscribe(history, syncPlayer, () => active?.scheduleLive()) : undefined
  }
  function sync() {
    identitySelector = site.videoIdentity?.selector()
    identityElement = identitySelector ? document.querySelector(identitySelector) : null
    const next = site.key()
    if (next !== key) {
      active?.dispose()
      active = undefined
      key = next
      history = createHistory()
      setEnabled(Boolean(key))
    }
    syncPlayer()
  }
  function syncPlayer() {
    const player = key && reader?.available !== false ? document.querySelector(site.player) : null
    if ((active?.host.parentNode ?? null) === player) return
    active?.dispose()
    active = undefined
    if (!player) return
    preferences ??= {
      ...initPreferences(player.clientHeight),
      setVideoExpanded: site.setVideoExpanded,
    }
    active = mount(
      player,
      () => reader,
      preferences,
      () => setEnabled(!reader),
    )
  }
  const lifecycle = new MutationObserver((records) => {
    if (
      (key && reader?.available !== false && !active && elementAdded(records, site.player)) ||
      (active && !active.host.isConnected) ||
      (identityElement && !identityElement.isConnected) ||
      (identitySelector && !identityElement && elementAdded(records, identitySelector)) ||
      records.some((change) => change.type === 'attributes')
    )
      sync()
    reader?.update(records)
  })
  observePage(false)
  ctx.onInvalidated(() => {
    lifecycle.disconnect()
    site.setVideoExpanded?.(false)
    active?.dispose()
    reader?.dispose?.()
  })
  window.navigation?.addEventListener('currententrychange', sync, { signal: ctx.signal })
  if (site.navigationEvent)
    document.addEventListener(site.navigationEvent, sync, { signal: ctx.signal })
  sync()
}
