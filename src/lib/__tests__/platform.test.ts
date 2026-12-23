import { describe, expect, it } from 'vitest'
import { isInAppBrowser, isIosDevice, isNonStandaloneIosSafari } from '../platform'

describe('platform & in-app webview detection', () => {
  it.each([
    ['Instagram iOS', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4) AppleWebKit/605.1.15 instagram 324.0.0'],
    ['Facebook FB_IAB', 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 fb_iab/FB4A'],
    ['Facebook FBAN', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) [FBAN/FBIOS;FBAV/440.0.0.0]'],
    ['TikTok BytedanceWebview', 'Mozilla/5.0 (Linux; Android 14) bytedancewebview/d8a21c6'],
    ['TikTok trill_', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4) trill_33.5.0'],
    ['AppName/ultralite', 'Mozilla/5.0 (Linux; Android 13) appname/ultralite/1.2'],
    ['musical_ly', 'Mozilla/5.0 (iPhone) Musical_ly_20.0.0'],
    ['MusicalLy', 'Mozilla/5.0 (Android) musicAlly'],
    ['Snapchat', 'Mozilla/5.0 (iPhone) Snapchat/12.80.0'],
    ['Line/', 'Mozilla/5.0 (iPhone) line/14.2.0'],
  ])('detects %s case-insensitively', (_label, ua) => {
    expect(isInAppBrowser(ua)).toBe(true)
  })

  it.each([
    [
      'iOS Safari',
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1',
    ],
    [
      'Android Chrome',
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
    ],
    [
      'Desktop Firefox',
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 14.4; rv:125.0) Gecko/20100101 Firefox/125.0',
    ],
  ])('does not flag standard browser %s', (_label, ua) => {
    expect(isInAppBrowser(ua)).toBe(false)
  })

  it('detects non-standalone iOS Safari cleanly', () => {
    const iosSafari = {
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Version/17.4 Mobile/15E148 Safari/604.1',
      platform: 'iPhone',
      maxTouchPoints: 5,
      standalone: false,
    }
    expect(isIosDevice(iosSafari)).toBe(true)
    expect(isNonStandaloneIosSafari(iosSafari)).toBe(true)
    expect(isNonStandaloneIosSafari({ ...iosSafari, standalone: true })).toBe(false)
  })
})
