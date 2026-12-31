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
      <yt-live-chat-paid-sticker-renderer><div id="sticker"><img src="data:," alt="Happy"></div></yt-live-chat-paid-sticker-renderer>
      <yt-live-chat-membership-item-renderer><span id="header-primary-text">Joined</span></yt-live-chat-membership-item-renderer>
      <ytd-sponsorships-live-chat-gift-purchase-announcement-renderer><span id="primary-text">Gifted</span></ytd-sponsorships-live-chat-gift-purchase-announcement-renderer>
      <yt-live-chat-paid-message-renderer><span id="purchase-amount">$5</span><span id="message"></span></yt-live-chat-paid-message-renderer>
      <yt-live-chat-announcement-renderer><span id="author-name">Author</span><span>News</span><button>Ignore</button></yt-live-chat-announcement-renderer>
      <div><yt-live-chat-text-message-renderer><span id="message">Inside</span></yt-live-chat-text-message-renderer></div>
      <yt-live-chat-other-renderer><span id="message">Other</span></yt-live-chat-other-renderer>
      <yt-live-chat-text-message-renderer><span id="message">End</span></yt-live-chat-text-message-renderer>
    </div></yt-live-chat-item-list-renderer>`
    })
  await rows.filter({ hasText: 'End' }).waitFor()
  results.youtube = await rows.allTextContents()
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
}
