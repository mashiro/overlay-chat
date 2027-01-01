import type { HighlightKey } from '../sites/site'
import { browser } from 'wxt/browser'
import {
  createPreferences,
  readExpandVideo,
  readPreferences,
  type Preferences,
} from './preferences'

export async function loadSettings(keys: readonly HighlightKey[]) {
  const storage = browser.storage.local
  const data = await storage.get(null)
  // Resolve legacy proportions when the first player is available.
  function initPreferences(height: number): Preferences {
    const settings = readPreferences(data, height, keys)
    return createPreferences(settings, (patch) => storage.set(patch))
  }
  return { initPreferences, expandVideo: readExpandVideo(data) }
}
