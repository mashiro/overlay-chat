import solid from '@solidjs/vite-plugin'
import { defineConfig } from 'wxt'

export default defineConfig({
  vite: () => ({ plugins: [solid()], build: { target: 'esnext' } }),
  modules: ['@wxt-dev/i18n/module'],
  srcDir: 'src',
  manifest: {
    default_locale: 'en',
    description: '__MSG_description__',
    name: 'Overlay Chat',
    permissions: ['storage'],
  },
})
