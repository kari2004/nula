export const IN_APP_BROWSER_TOKENS = [
  'Instagram',
  'FBAN',
  'FBAV',
  'FB_IAB',
  'TikTok',
  'musical_ly',
  'MusicalLy',
  'BytedanceWebview',
  'trill_',
  'AppName/ultralite',
  'Snapchat',
  'Line/',
] as const

export interface BrowserEnvironment {
  userAgent: string
  platform: string
  maxTouchPoints: number
  standalone: boolean
}

export function getBrowserEnvironment(): BrowserEnvironment {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return { userAgent: '', platform: '', maxTouchPoints: 0, standalone: false }
  }
  const nav = navigator as Navigator & { standalone?: boolean }
  const isDisplayStandalone =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches
  return {
    userAgent: navigator.userAgent || '',
    platform: navigator.platform || '',
    maxTouchPoints: navigator.maxTouchPoints || 0,
    standalone: isDisplayStandalone || nav.standalone === true,
  }
}

/** Case-insensitive detection of common social/in-app webviews that drop storage. */
export function isInAppBrowser(userAgent: string): boolean {
  if (!userAgent) return false
  const lower = userAgent.toLowerCase()
  return IN_APP_BROWSER_TOKENS.some((token) => lower.includes(token.toLowerCase()))
}

export function isIosDevice(
  env: Pick<BrowserEnvironment, 'userAgent' | 'platform' | 'maxTouchPoints'> = getBrowserEnvironment(),
): boolean {
  return (
    /iPad|iPhone|iPod/.test(env.userAgent) ||
    (env.platform === 'MacIntel' && env.maxTouchPoints > 1)
  )
}

export function isStandaloneMode(): boolean {
  return getBrowserEnvironment().standalone
}

export function isNonStandaloneIosSafari(env: BrowserEnvironment = getBrowserEnvironment()): boolean {
  const isSafari = /Safari/.test(env.userAgent) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(env.userAgent)
  return isIosDevice(env) && isSafari && !env.standalone
}
