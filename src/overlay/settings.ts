import { browser } from 'wxt/browser'
import { preferencePatch, readPreferences, type Preferences } from './preferences'

export async function loadSettings(): Promise<Preferences> {
  const storage = browser.storage.local
  const data = await storage.get(null)
  const settings = readPreferences(data)
  // Persist the legacy display mode before a move can change its source position.
  if (data.flow === undefined) await storage.set({ flow: settings.flow })
  return { settings, save: (field) => storage.set(preferencePatch(settings, field)) }
}
