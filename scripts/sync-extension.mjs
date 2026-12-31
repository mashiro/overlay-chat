import { cpSync } from 'node:fs'

// Existing unpacked installations keep their path, extension ID and settings.
cpSync('.output/chrome-mv3', 'extension', { recursive: true })
