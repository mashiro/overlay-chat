const assert = require('node:assert/strict')

module.exports = async function youtubeLayout(page) {
  await page.route('**/watch?v=layout', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><style>
    #columns,#full-bleed-container { display:flex }
    #primary,#player-full-bleed-container { flex:1;min-width:0 }
    #secondary { width:320px; position:relative }
    #movie_player { height:300px }
    ytd-live-chat-frame { display:block;height:300px }
    [theater][squeezeback] #panels-full-bleed-container { width:320px }
    [theater][squeezeback] #columns { padding-right:320px }
    [theater][squeezeback] ytd-live-chat-frame { position:fixed;right:0;top:0;width:320px }
    [fullscreen] #columns { display:none }
    </style>
    <ytd-watch-flexy live-chat-present-and-expanded is-two-columns_>
      <div id="full-bleed-container"><div id="player-full-bleed-container"></div><div id="panels-full-bleed-container"></div></div>
      <div id="columns"><div id="primary"><div id="movie_player"><video></video></div><div id="below"><div id="metadata">Title</div></div></div>
      <div id="secondary"><div id="chat-container"><ytd-live-chat-frame id="chat"><iframe id="chatframe" src="/live_chat?v=layout"></iframe></ytd-live-chat-frame></div><div id="related">Related</div></div></div>
    </ytd-watch-flexy>`,
    }),
  )
  await page.goto('https://www.youtube.com/watch?v=layout')
  await page.waitForSelector('quiet-overlay', { state: 'attached' })
  const expand = page.locator('quiet-overlay #expandVideo')
  assert.equal(await expand.count(), 1)
  assert.ok(await expand.isChecked())
  const toggle = () => expand.evaluate((input) => input.click())
  const box = (selector) => page.locator(selector).boundingBox()
  async function below() {
    const player = await box('#movie_player')
    const chat = await box('#chat')
    assert.equal(chat.x, player.x)
    assert.equal(chat.y - (player.y + player.height), 12)
    assert.equal(chat.height, 400)
    assert.equal((await box('#metadata')).y - (chat.y + chat.height), 12)
  }
  async function standard() {
    const chat = await box('#chat')
    assert.equal(chat.x, (await box('#secondary')).x)
    assert.equal(chat.y, (await box('#movie_player')).y)
    assert.equal((await box('#related')).y, chat.y + chat.height)
  }
  await standard()
  const original = page.viewportSize()
  await page.evaluate(() => {
    const watch = document.querySelector('ytd-watch-flexy')
    watch.setAttribute('theater', '')
    // Simulate YouTube switching panel placement independently of column count.
    const resize = () => {
      watch.toggleAttribute('is-two-columns_', innerWidth >= 900)
      watch.toggleAttribute('squeezeback', innerWidth >= 1200)
      watch.toggleAttribute('fixed-panels', innerWidth >= 1200)
    }
    window.addEventListener('resize', resize)
    resize()
    document
      .querySelector('#player-full-bleed-container')
      .append(document.querySelector('#movie_player'))
    document.querySelector('#columns').moveBefore(document.querySelector('#chat-container'), null)
  })
  const watch = page.locator('ytd-watch-flexy')
  for (const width of [1440, 1050, 760, 1440]) {
    await page.setViewportSize({ width, height: 800 })
    await page.waitForFunction(
      () =>
        document.querySelector('ytd-watch-flexy').hasAttribute('squeezeback') ===
        innerWidth >= 1200,
    )
    assert.equal((await box('#movie_player')).width, (await box('#full-bleed-container')).width)
    if (width === 1440) await below()
    else {
      assert.equal((await box('#chat')).height, 300)
      assert.equal((await box('#metadata')).y, (await box('#columns')).y)
    }
  }
  // YouTube reloads the chat iframe while switching modes.
  const frame = await page.locator('#chatframe').elementHandle()
  await frame.evaluate((el) => el.remove())
  await page.locator('quiet-overlay').waitFor({ state: 'detached' })
  await below()
  await frame.evaluate((el) => document.querySelector('#chat').append(el))
  await expand.waitFor({ state: 'attached' })
  // YouTube sizes the video separately from its player on window resize.
  await page.evaluate(() => {
    const player = document.querySelector('#movie_player')
    const video = player.querySelector('video')
    function fitVideo() {
      video.style.width = player.clientWidth + 'px'
    }
    window.addEventListener('resize', fitVideo)
    fitVideo()
  })
  async function videoFits() {
    assert.equal((await box('video')).width, (await box('#movie_player')).width)
  }
  await toggle()
  assert.equal((await box('#movie_player')).width, (await box('#full-bleed-container')).width - 320)
  await videoFits()
  await toggle()
  await below()
  await videoFits()
  await page.evaluate(() => document.documentElement.requestFullscreen())
  await page.waitForFunction(() => document.fullscreenElement === document.documentElement)
  await page.evaluate(() => {
    document.querySelector('ytd-watch-flexy').setAttribute('fullscreen', '')
    document
      .querySelector('#panels-full-bleed-container')
      .moveBefore(document.querySelector('#chat-container'), null)
  })
  assert.equal((await box('#movie_player')).width, (await box('#full-bleed-container')).width)
  assert.equal(await page.locator('#chat').isVisible(), false)
  await page
    .frameLocator('#chatframe')
    .locator('yt-live-chat-app')
    .evaluate((app) => {
      app.insertAdjacentHTML(
        'beforeend',
        '<yt-live-chat-text-message-renderer id="fresh"><span id="message">Fullscreen</span></yt-live-chat-text-message-renderer>',
      )
    })
  await page.locator('quiet-overlay .msg').filter({ hasText: 'Fullscreen' }).waitFor()
  await toggle()
  assert.ok(await page.locator('#chat').isVisible())
  await videoFits()
  await page.evaluate(() => document.exitFullscreen())
  await watch.evaluate((e) => {
    e.removeAttribute('fullscreen')
    e.removeAttribute('theater')
    e.querySelector('#primary').moveBefore(
      e.querySelector('#movie_player'),
      e.querySelector('#below'),
    )
    e.querySelector('#secondary').moveBefore(
      e.querySelector('#chat-container'),
      e.querySelector('#related'),
    )
  })
  await standard()
  await page.frameLocator('#chatframe').locator('#fresh').waitFor({ state: 'attached' })
  await page.reload()
  await expand.waitFor({ state: 'attached' })
  assert.equal(await expand.isChecked(), false)
  await toggle()
  // Start directly in theater mode before the chat iframe has loaded.
  await page.route('**/watch?v=initial', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><ytd-watch-flexy theater squeezeback fixed-panels live-chat-present-and-expanded>
      <div id="columns"><div id="below"></div><div id="chat-container"></div></div>
    </ytd-watch-flexy>`,
    }),
  )
  await page.goto('https://www.youtube.com/watch?v=initial')
  await page.waitForFunction(
    () => getComputedStyle(document.querySelector('#chat-container')).position === 'absolute',
  )
  await page.setViewportSize(original)
}
