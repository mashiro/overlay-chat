import { i18n } from '#i18n'
import { createYouTubeChat } from './youtube-chat'
import type { Site, CommentReader, CommentHistory } from './site'
const watchSelector = 'ytd-watch-flexy[video-id]'

export const youtube: Site = {
  highlights: ['superChatColor', 'memberBorder'],
  player: '#movie_player',
  setVideoExpanded(enabled) {
    // Keep the layout stable while YouTube replaces the chat iframe.
    const attribute = 'data-overlay-chat-expand-video'
    if (document.documentElement.hasAttribute(attribute) === enabled) return
    document.documentElement.toggleAttribute(attribute, enabled)
    // YouTube keeps inline video dimensions when only the player width changes.
    if (
      document.querySelector(
        'ytd-watch-flexy[live-chat-present-and-expanded]:is([theater], [fullscreen])',
      )
    )
      window.dispatchEvent(new Event('resize'))
  },
  key: youtubeKey,
  navigationEvent: 'yt-navigate-finish',
  videoIdentity: {
    attribute: 'video-id',
    selector: () => (location.pathname.endsWith('/live') ? watchSelector : undefined),
  },
  subscribe,
}
function videoId() {
  const path = location.pathname
  if (path === '/watch') return new URL(location.href).searchParams.get('v') || undefined
  if (path.startsWith('/live/')) return path.split('/')[2]
  if (path.endsWith('/live'))
    return document.querySelector(watchSelector)?.getAttribute('video-id') || undefined
}
function youtubeKey() {
  return videoId() ?? (location.pathname.endsWith('/live') ? location.pathname : undefined)
}
function subscribe(
  history: CommentHistory,
  onFrameChange: () => void,
  onLive: () => void,
): CommentReader {
  const frameSelector = 'iframe#chatframe, iframe.live-chat-iframe, iframe[src*="/live_chat"]'
  const chat = createYouTubeChat(history, onLive)
  let frame: HTMLIFrameElement | null,
    doc: Document | null = null
  function findFrame() {
    const expected = videoId()
    let fallback: HTMLIFrameElement | undefined
    for (const candidate of document.getElementsByTagName('iframe')) {
      if (!candidate.matches(frameSelector)) continue
      const url = candidate.contentDocument?.URL
      if (!url?.startsWith('https://www.youtube.com/live_chat')) continue
      const id = new URL(url).searchParams.get('v')
      if (expected && id === expected) return candidate
      if (!expected || !id) fallback ??= candidate
    }
    return fallback
  }
  function attach(notify = true) {
    frame = findFrame() ?? null
    const current = frame?.contentDocument ?? null
    if (doc === current) return
    doc = current
    chat.observe(doc)
    if (notify) onFrameChange()
  }
  function loaded(event: Event) {
    if (event.target instanceof HTMLIFrameElement && event.target.matches(frameSelector)) attach()
  }
  document.addEventListener('load', loaded, true)
  attach(false)
  return {
    update() {
      if (frame && !frame.isConnected) attach()
    },
    title: i18n.t('youtubeChat'),
    get available() {
      return doc !== null
    },
    takeLive: chat.take,
    dispose() {
      document.removeEventListener('load', loaded, true)
      chat.observe(null)
    },
  }
}
