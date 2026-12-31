import { defineWebExtConfig } from 'wxt'

export default defineWebExtConfig({
  disabled: process.env.WXT_NO_BROWSER === '1',
  binaries: process.env.CHROME ? { chrome: process.env.CHROME } : undefined,
})
