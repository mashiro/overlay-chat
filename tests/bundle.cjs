const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const read = (name) => readFileSync(join(__dirname, '../.output/chrome-mv3', name), 'utf8')
const manifest = JSON.parse(read('manifest.json'))
assert.equal(manifest.name, 'Overlay Chat')
for (const size of [16, 32, 48, 128]) {
  const path = manifest.icons?.[size]
  assert.ok(path, `Missing ${size}px extension icon`)
  const png = readFileSync(join(__dirname, '../.output/chrome-mv3', path))
  assert.equal(png.readUInt32BE(16), size)
  assert.equal(png.readUInt32BE(20), size)
}
assert.equal(manifest.default_locale, 'en')
assert.equal(manifest.description, '__MSG_description__')
const en = JSON.parse(read('_locales/en/messages.json'))
const ja = JSON.parse(read('_locales/ja/messages.json'))
assert.deepEqual(Object.keys(ja).sort(), Object.keys(en).sort())
for (const key of Object.keys(en)) {
  assert.ok(en[key].message.trim(), key)
  assert.ok(ja[key].message.trim(), key)
  assert.deepEqual(ja[key].message.match(/\$\d/g), en[key].message.match(/\$\d/g), key)
}
const template = readFileSync(join(__dirname, '../src/overlay/template.html'), 'utf8')
for (const [, key] of template.matchAll(/data-i18n(?:-label)?="(\w+)"/g)) {
  assert.ok(Object.hasOwn(en, key), key)
  assert.doesNotMatch(en[key].message, /\$\d/)
}
assert.deepEqual(manifest.permissions, ['storage'])
assert.equal(manifest.content_scripts.length, 2)
for (const [domain, own, other] of [
  ['youtube.com', 'yt-live-chat-text-message-renderer', 'chat-line__message'],
  ['twitch.tv', 'chat-line__message', 'yt-live-chat-text-message-renderer'],
]) {
  const script = manifest.content_scripts.find((s) =>
    s.matches.includes('https://www.' + domain + '/*'),
  )
  assert.ok(script, domain)
  assert.equal(script.matches.length, 1)
  assert.equal(script.js.length, 1)
  const code = script.js.map(read).join('')
  assert.doesNotMatch(code, /ytd-comment|#content-text|#published-time-text/)
  assert.ok(code.includes(own))
  assert.ok(!code.includes(other))
  if (domain === 'twitch.tv') assert.ok(!code.includes('yt-live-chat'))
}
