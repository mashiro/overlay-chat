import type { HighlightKey } from '../sites/site'
import { browser } from 'wxt/browser'
import { preferencePatch, readPreferences, type Preferences } from './preferences'

export async function loadSettings(keys: readonly HighlightKey[]) {
  const storage = browser.storage.local
  const data = await storage.get(null)
  // Resolve legacy proportions when the first player is available.
  return (height: number): Preferences => {
    const settings = readPreferences(data, height, keys)
    return { settings, save: (field) => storage.set(preferencePatch(settings, field)) }
  }
}
