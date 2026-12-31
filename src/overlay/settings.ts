import { browser } from 'wxt/browser'
import { preferencePatch, readPreferences, type Preferences } from './preferences'

export async function loadSettings(): Promise<Preferences> {
  const storage = browser.storage.local
  const settings = readPreferences(await storage.get(null))
  return { settings, save: (field) => storage.set(preferencePatch(settings, field)) }
}
