# Chrome Web Store listing for Overlay Chat

Last updated 2026-12-31 · Source version 1.0.0

Copy the text blocks into the Developer Dashboard. Keep this file outside the upload ZIP.
Check the localized descriptions inside the selected ZIP before upload. Earlier builds with the same version can have different descriptions.

At the last check, every file in `.output/overlay-chat-1.0.0-chrome.zip` matched `.output/chrome-mv3/`. The copies directly under `.output/store/` and `.output/store/current/` differed from that build. Recheck after rebuilding.

## Store listing

| Field | Value |
| --- | --- |
| Extension name | Overlay Chat |
| Primary language | English (en) |
| Additional language | Japanese (ja) |
| Suggested category | Entertainment |
| Homepage | https://github.com/mashiro/overlay-chat |
| Support | https://github.com/mashiro/overlay-chat/issues |
| Privacy policy | https://github.com/mashiro/overlay-chat/blob/main/README.md#privacy-policy |

### English

Short description from the package

```text
Overlay Chat displays live chat over the video on YouTube and Twitch.
```

Detailed description

```text
Follow live chat without looking away from the video. Overlay Chat places messages along the edges of YouTube and Twitch videos in desktop Chrome.

• Watch YouTube live chat, including chat displayed by HyperChat, or follow Twitch chat with emotes.
• Drag the overlay to one of eight positions. Stack messages at a side or corner, or let them pop up at the top or bottom center.
• Adjust the frame size, spacing, text, colors, and opacity. Preview changes on the video.
• Click the speech bubble to turn the overlay off for the current video. Click again to resume.

Keep chat open in the same tab. The overlay follows messages as they appear in chat, including chat replay. Pop-out chats, embedded videos, and Shorts are unsupported.

Messages are processed in your browser. Preferences are saved locally. Chrome may load animated emote images from Twitch. No extra account or API key is needed.

Overlay Chat is an independent extension and is not affiliated with YouTube, Twitch, or HyperChat.
```

### Japanese

Short description from the package

```text
Overlay Chat は、YouTube や Twitch のライブチャットを動画上に重ねて表示します。
```

Detailed description

```text
動画を見ながら、画面の端でライブチャットを読めます。パソコン版 Chrome の YouTube と Twitch に対応しています。

・YouTube のライブチャット、HyperChat、Twitch のチャットに対応。絵文字やエモートも表示します。
・表示枠をドラッグして、8か所から位置を選べます。左右と四隅ではチャットが下から上に流れ、上下中央ではポップアップで表示されます。
・枠の大きさ、表示密度、文字、配色、不透明度を動画を見ながら調整できます。
・吹き出しをクリックすると、その動画でのチャット取得と表示を停止します。もう一度クリックすると再開します。

同じタブでチャット欄を開いてください。リプレイを含め、チャット欄に新しく流れてくる投稿を表示します。再生位置との同期、別ウィンドウのチャット、埋め込み動画、ショート動画には対応していません。

チャットはブラウザー内で処理し、設定は端末内に保存します。動くエモートの画像を Twitch から読み込むことがあります。拡張機能専用のアカウントや API キーは不要です。

Overlay Chat は YouTube、Twitch、HyperChat の公式拡張機能ではありません。
```

## Privacy practices

### Single purpose

```text
Display newly loaded YouTube and Twitch live chat over the current video.
```

### Storage justification

```text
Save user-selected overlay positions, frame sizes, spacing, font and appearance preferences in chrome.storage.local. Message text and viewing history are not saved there.
```

### Host permission justification

The manifest declares two content script match patterns and no separate `host_permissions` list.

```text
Overlay Chat runs on https://www.youtube.com/* and https://www.twitch.tv/* to find the player and display newly rendered chat messages, stickers and emotes over the video, including during chat replay. YouTube chat and HyperChat use same-origin frames. Twitch chat appears on the stream page. Both sites let viewers navigate to a video without reloading the tab, so the extension needs to detect navigation from other paths on those two sites.
```

### Remote code

Select **No**.

```text
No. All executable code is packaged. Twitch animated emotes are images.
```

### Data use

The extension reads page data locally. The developer receives no messages, viewing activity or preferences. Review the following inventory against the dashboard's collection definitions before certifying. These are implementation facts, not a record of previously submitted selections.

| Category | Local use | Off-device disclosure |
| --- | --- | --- |
| Website content | Display chat, stickers, emotes, notices and gifts. Use message IDs to suppress duplicates. | Chrome may request an emote image from static-cdn.jtvnw.net. Twitch receives the image URL without the page referrer or chat text. |
| Personal communications | Display messages in the open stream chat, including replays. | No message text is sent. |
| Web history | The current URL identifies the video or stream. No history API or browsing log is used. | No page URL is sent. |
| Location | No location lookup. | Twitch's image server may receive the browser's IP address and standard request information. |
| Personally identifiable information | No profile or contact information is extracted separately. Messages can contain names. | No identity records are sent. |
| Financial and payment information | Paid chat amounts can appear as message content. No payment credentials or transactions are processed. | No amounts are sent. |
| Health information | No dedicated collection or analysis | None |
| Authentication information | No extension login or credential collection | None |
| User activity | No analytics, clickstream or keystroke logging | None |

Display preferences persist locally until changed or the extension is uninstalled. Turning the overlay off clears visible and queued messages. Switching videos or streams, reloading or closing the tab also clears in-memory duplicate tracking.

### Data use certifications

Verify all three statements when submitting.

- The developer does not sell or transfer user data to third parties outside approved use cases.
- The developer does not use or transfer user data for purposes unrelated to the extension’s single purpose.
- The developer does not use or transfer user data to determine creditworthiness or for lending purposes.

## Test instructions for reviewers

```text
No extension account, API key or test credentials are required.

1. Open a public live stream with active chat on www.youtube.com or www.twitch.tv. Keep chat open in the same tab. Reload the tab if it was open during installation.
2. Wait for new messages. The overlay starts empty and does not copy existing chat history.
3. Move the pointer over the video and open Chat settings. Drag the frame to a corner for scrolling messages or to the top or bottom center for popups. Resize it with a green handle, change the font and click Done.
4. Click the speech bubble. The overlay clears while the site's chat stays open. Click again and wait for a new message.
5. Reload the page to verify that display settings persist. To test replay, open a recording with chat replay available and keep the chat panel open.
```

### Known limitations

Messages follow the chat panel even when playback pauses or ends. Busy chats and background tabs can delay messages. Scrolling or reloading chat may repeat older messages. Pop-out chat, Shorts, picture-in-picture and players embedded on other sites are unsupported.

## Graphics and assets

Use the numbered screenshots in order for each language. The screenshots are local files under `.output/store/screens/` and are absent from a fresh checkout. Check them against the release before reuse.

| Asset | Dimensions | English | Japanese |
| --- | --- | --- | --- |
| Store icon | 128 × 128 PNG | `public/icon/128.png` | Same icon |
| Bottom-center popups | 1280 × 800 JPEG | `en1.jpg` | `ja1.jpg` |
| Left-side scrolling chat | 1280 × 800 JPEG | `en2.jpg` | `ja2.jpg` |
| Design settings and preview | 1280 × 800 JPEG | `en3.jpg` | `ja3.jpg` |

Optional assets without a recorded file here include the 440 × 280 small promo tile and the 1400 × 560 marquee tile.

## Distribution and developer account

Preserve the existing dashboard values for publisher name, verified contact email, visibility, regions and pricing. These settings are unverified here. Keep private account details out of this public repository.

## Version history and review notes

| Version | Scope | Submission status |
| --- | --- | --- |
| 1.0.0 | YouTube and Twitch live chat, replay, HyperChat support and customizable overlay | Source version verified. Submission date and status unconfirmed. |

No rejection correspondence is recorded here. For future reviews, record the version, date, review issue, fix and resubmission status without private correspondence.

## Update checklist

- Compare the ZIP manifest, localized descriptions and site access with this document.
- Update both listings, screenshots and reviewer steps when controls or behavior change.
- Recheck storage, network requests, data disclosures and the public privacy policy together.
- Record the submitted version and outcome after checking the dashboard.

[Store listing guidance](https://developer.chrome.com/docs/webstore/cws-dashboard-listing) · [Privacy practices guidance](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy)
