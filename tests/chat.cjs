const assert = require('node:assert/strict')

module.exports = async function chat(page) {
  const rows = page.locator('quiet-overlay #feed .msg')
  const results = {}
  await page.goto('https://www.twitch.tv/videos/123')
  await page.waitForSelector('quiet-overlay')
  await page.evaluate(() => {
    document.body.insertAdjacentHTML(
      'beforeend',
      `
      <div class="chat-line__message"><span data-a-target="chat-message-text">Hi</span><a data-a-target="chat-message-link">link</a></div>
      <div class="chat-line__message"><span class="chat-line__username">Author</span><span>Plain</span></div>
      <div class="user-notice-line">Subscribed</div>
      <div data-test-selector="user-notice-line"><div class="chat-line__message"><span data-a-target="chat-line-message-body">Nested</span></div></div>
      <div class="video-chat__message"><span class="text-fragment">VOD</span></div>
      <div class="chat-scrollable-area__message-container">
        <div><div class="chat-line__message"><span data-a-target="chat-message-text">Wrapped</span></div></div>
        <div><span>Reward</span><button>Ignore</button></div>
      </div>
      <div class="vod-message"><span class="chat-author__display-name">Author</span><span class="message">Replay</span></div>
      <div class="chat-line__message"><span data-a-target="chat-message-text">End</span></div>`,
    )
  })
  await rows.filter({ hasText: 'End' }).waitFor()
  results.twitch = await rows.allTextContents()
  await page.evaluate(() => {
    document.body.insertAdjacentHTML(
      'beforeend',
      `
      <div class="chat-line__message"><img class="chat-badge" alt="6-Month Subscriber"><span data-a-target="chat-message-text">Subscriber chat</span></div>
      <div class="chat-line__message"><img class="chat-badge" alt="サブスクライバー (3か月)"><span data-a-target="chat-message-text">Japanese badge</span></div>
      <div class="chat-line__message"><img class="chat-badge" alt="Bits Leader"><span data-a-target="chat-message-text">Subscriber Cheer100</span></div>
      <div class="chat-line__message"><span data-a-target="chat-line-message-body"><span class="chat-line__message--cheer-amount" style="color:#9146ff">100</span> Cheers!</span></div>
      <div class="user-notice-line"><span>Alex subscribed with Prime!</span><div class="chat-line__message"><span data-a-target="chat-message-text">Resub chat</span></div></div>
      <div class="user-notice-line">Sam gifted 5 subs!</div>
      <div class="user-notice-line">Raid</div>
    `,
    )
  })
  await rows.filter({ hasText: 'Raid' }).waitFor()
  const textInset = (text) =>
    rows.filter({ hasText: text }).evaluate((el) => {
      const range = document.createRange()
      range.selectNodeContents(el)
      return range.getBoundingClientRect().left - el.getBoundingClientRect().left
    })
  assert.equal(await textInset('Subscriber chat'), await textInset('Raid'))
  const border = (text) =>
    rows
      .filter({ hasText: text })
      .evaluate((el) => getComputedStyle(el).boxShadow.includes('inset'))
  const background = (text) =>
    rows.filter({ hasText: text }).evaluate((el) => getComputedStyle(el).backgroundColor)
  for (const text of ['Subscriber chat', 'Japanese badge', 'Resub chat', 'gifted 5 subs'])
    assert.equal(await border(text), true, text)
  for (const text of ['Subscriber Cheer100', 'Raid']) assert.equal(await border(text), false, text)
  assert.equal(await background('Cheers!'), 'rgb(145, 70, 255)')
  assert.equal(await background('Subscriber Cheer100'), await background('Raid'))
  await page.mouse.move(410, 250)
  await page.locator('quiet-overlay #toggle').click()
  await page.locator('quiet-overlay #design-toggle').click()
  assert.ok(await page.locator('quiet-overlay #design #highlights').isVisible())
  const keys = () =>
    page
      .locator('quiet-overlay #highlights input')
      .evaluateAll((inputs) => inputs.map((el) => el.id))
  assert.deepEqual(await keys(), ['bitsColor', 'subscriberBorder'])
  await page.locator('quiet-overlay #bitsColor').uncheck()
  assert.equal(await background('Cheers!'), await background('Raid'))
  assert.ok(await border('Subscriber chat'))
  await page.locator('quiet-overlay #subscriberBorder').uncheck()
  assert.equal(await border('Subscriber chat'), false)
  await page.goto('https://www.youtube.com/watch?v=test')
  await page.evaluate(() => {
    document.body.insertAdjacentHTML(
      'beforeend',
      '<iframe id="chatframe" src="/live_chat_replay?v=test"></iframe>',
    )
  })
  await page.waitForSelector('quiet-overlay')
  await page
    .frameLocator('iframe')
    .locator('body')
    .evaluate((body) => {
      body.innerHTML = `<yt-live-chat-item-list-renderer><div id="items">
      <yt-live-chat-paid-sticker-renderer style="--yt-live-chat-paid-sticker-chip-background-color: #ffca28"><div id="sticker"><img src="data:," alt="Happy"></div></yt-live-chat-paid-sticker-renderer>
      <yt-live-chat-membership-item-renderer><span id="header-primary-text">Joined</span></yt-live-chat-membership-item-renderer>
      <ytd-sponsorships-live-chat-gift-purchase-announcement-renderer><span id="primary-text">Gifted</span></ytd-sponsorships-live-chat-gift-purchase-announcement-renderer>
      <yt-live-chat-paid-message-renderer author-type="member" style="--yt-live-chat-paid-message-primary-color: #e62117"><span id="purchase-amount">$5</span><span id="message"></span></yt-live-chat-paid-message-renderer>
      <yt-live-chat-announcement-renderer><span id="author-name">Author</span><span>News</span><button>Ignore</button></yt-live-chat-announcement-renderer>
      <div><yt-live-chat-text-message-renderer author-type="member"><span id="author-badges"><yt-live-chat-author-badge-renderer type="member"><img alt="Member" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=="></yt-live-chat-author-badge-renderer></span><span id="message">Inside</span></yt-live-chat-text-message-renderer></div>
      <yt-live-chat-other-renderer><span id="message">Other</span></yt-live-chat-other-renderer>
      <yt-live-chat-text-message-renderer><span id="message">End</span></yt-live-chat-text-message-renderer>
    </div></yt-live-chat-item-list-renderer>`
    })
  await rows.filter({ hasText: 'End' }).waitFor()
  results.youtube = await rows.allTextContents()
  const markers = () =>
    rows.evaluateAll((items) =>
      items.map((el) => [
        getComputedStyle(el).boxShadow.match(/rgb\([^)]+\)/)?.[0] ?? null,
        getComputedStyle(el, '::before').content !== 'none',
        el.hasAttribute('data-paid') ? getComputedStyle(el).backgroundColor : null,
      ]),
    )
  const expected = [
    [null, false, 'rgb(255, 202, 40)'],
    ['rgb(52, 211, 153)', false, null],
    ['rgb(52, 211, 153)', false, null],
    [null, false, 'rgb(230, 33, 23)'],
    [null, false, null],
    ['rgb(52, 211, 153)', false, null],
    [null, false, null],
    [null, false, null],
  ]
  assert.deepEqual(await markers(), expected)
  await page.mouse.move(410, 250)
  await page.locator('quiet-overlay #toggle').click()
  await page.locator('quiet-overlay #design-toggle').click()
  assert.ok(await page.locator('quiet-overlay #design #highlights').isVisible())
  assert.deepEqual(await keys(), ['superChatColor', 'memberBorder'])
  const paid = page.locator('quiet-overlay #superChatColor')
  const member = page.locator('quiet-overlay #memberBorder')
  const bg = (text) =>
    rows.filter({ hasText: text }).evaluate((el) => getComputedStyle(el).backgroundColor)
  await paid.uncheck()
  assert.equal(await bg('$5'), await bg('News'))
  assert.equal(await bg('Happy'), await bg('News'))
  assert.equal((await markers())[1][0], 'rgb(52, 211, 153)')
  await member.uncheck()
  assert.ok((await markers()).every(([border]) => border === null))
  await paid.check()
  assert.equal(await bg('$5'), 'rgb(230, 33, 23)')
  assert.ok((await markers()).every(([border]) => border === null))
  await member.check()
  assert.deepEqual(await markers(), expected)
  await page.locator('quiet-overlay #basic-toggle').click()
  await page.locator('quiet-overlay #scroll').click()
  assert.deepEqual(await markers(), expected.slice(-(await rows.count())))
  await page.locator('quiet-overlay #popup').click()
  assert.deepEqual(results, {
    twitch: [
      'Hilink',
      'Plain',
      'Subscribed',
      'Nested',
      'VOD',
      'Wrapped',
      'Reward',
      'Replay',
      'End',
    ],
    youtube: ['Happy', 'Joined', 'Gifted', '$5', 'News', 'Inside', 'Other', 'End'],
  })
  await page.goto('https://www.twitch.tv/test')
  const control = (id) => page.locator('quiet-overlay #' + id)
  await page.mouse.move(410, 250)
  await control('toggle').click()
  const send = async (text) => {
    await page.evaluate((value) => {
      const row = document.createElement('div')
      row.className = 'chat-line__message'
      row.innerHTML = '<span data-a-target="chat-message-text"></span>'
      row.firstChild.textContent = value
      document.body.append(row)
    }, text)
    const row = rows.filter({ hasText: text })
    await row.waitFor()
    return row
  }
  const long = await send('W'.repeat(130))
  const wrappedHeight = (await long.boundingBox()).height
  const wrap = control('wrap')
  assert.equal(await wrap.isChecked(), true)
  await wrap.uncheck()
  const singleHeight = (await long.boundingBox()).height
  assert.ok(wrappedHeight > singleHeight)
  await wrap.check()
  assert.ok((await long.boundingBox()).height > singleHeight)
  await control('scroll').click()
  const short = await send('次のコメント')
  await page.waitForTimeout(160)
  const a = await long.boundingBox()
  const b = await short.boundingBox()
  const frame = await control('feed').boundingBox()
  assert.ok(a.height > b.height && a.y >= frame.y && a.y + a.height <= b.y)
  const huge = await send('長文'.repeat(240))
  await page.waitForTimeout(160)
  assert.equal(await rows.count(), 1)
  assert.ok((await huge.boundingBox()).y >= frame.y)
  await control('popup').click()
  assert.ok((await huge.boundingBox()).height <= frame.height)
  await wrap.uncheck()
  assert.equal((await huge.boundingBox()).height, singleHeight)
  await control('more').click()
  await control('reset').click()
  assert.ok((await huge.boundingBox()).height > singleHeight)
  assert.equal(await wrap.isChecked(), true)

  await page.reload()
  await control('toggle').click()
  await send('短文です')
  await send('もう一つ')
  const bounds = () =>
    rows.evaluateAll((items) => items.map((el) => el.getBoundingClientRect().toJSON()))
  for (const mode of ['scroll', 'popup']) {
    await control(mode).click()
    const before = await bounds()
    await wrap.uncheck()
    assert.deepEqual(await bounds(), before, mode)
    await wrap.check()
    assert.deepEqual(await bounds(), before, mode)
  }
}
