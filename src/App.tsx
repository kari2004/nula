import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import {
  CalendarHeart,
  Eye,
  EyeOff,
  FileText,
  Lock,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  X,
} from 'lucide-react'
import { useMemo } from 'react'
import { DoctorBriefView } from './components/DoctorBriefView'
import { InsightsView } from './components/InsightsView'
import { PinLockOverlay } from './components/PinLockOverlay'
import { TodayView } from './components/TodayView'
import { VaultView } from './components/VaultView'
import { NulaProvider } from './context/NulaContext'
import { useNula } from './context/useNula'
import { isInAppBrowser } from './lib/platform'
import type { NavTab } from './types/nula'

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: typeof Sparkles }> = [
  { id: 'today', label: 'Today', icon: Sparkles },
  { id: 'insights', label: 'Insights', icon: CalendarHeart },
  { id: 'brief', label: 'Brief', icon: FileText },
  { id: 'vault', label: 'Vault', icon: ShieldCheck },
]

function NulaShell() {
  const {
    ready,
    settings,
    activeTab,
    setActiveTab,
    privacyBlur,
    togglePrivacyBlur,
    setTheme,
    isLocked,
    unlockApp,
    lockNow,
    toast,
    dismissToast,
    dismissInAppBanner,
  } = useNula()

  const inAppWebview = useMemo(
    () => typeof navigator !== 'undefined' && isInAppBrowser(navigator.userAgent),
    [],
  )
  const showInAppBanner = ready && inAppWebview && !settings.dismissedInAppBanner

  const toggleTheme = () => {
    void setTheme(settings.theme === 'dark' ? 'light' : 'dark')
  }

  return (
    <div className="relative min-h-dvh w-full">
      {/* Soft drifting pastel rose & peach sanctuary background */}
      <div className="nula-ambient" aria-hidden="true">
        <div className="nula-orb nula-orb-1" />
        <div className="nula-orb nula-orb-2" />
        <div className="nula-orb nula-orb-3" />
      </div>

      {/* Main Centered Studio */}
      <div className="relative z-10 mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-4 pt-3 pb-36 sm:px-6 sm:pt-5 sm:pb-36">
        {/* Slim In-App Browser Banner (shown only inside webviews) */}
        <AnimatePresence>
          {showInAppBanner && (
            <motion.div
              key="in-app-banner"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="mb-3 flex items-center justify-between gap-2 rounded-2xl border border-[var(--nula-border)] bg-[var(--nula-accent-soft)] px-3.5 py-2 text-[11px] leading-snug font-medium text-[var(--nula-ink)] shadow-[var(--nula-shadow-soft)]"
            >
              <span>
                Opened in an in-app browser — tap <strong>•••</strong> →{' '}
                <strong>Open in Safari/Chrome</strong> so your phone keeps your diary.
              </span>
              <button
                type="button"
                onClick={() => void dismissInAppBanner()}
                aria-label="Dismiss in-app browser notice"
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[var(--nula-ink-muted)] transition hover:bg-white/60 hover:text-[var(--nula-ink)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Serene Top Header */}
        <header className="mb-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <img
              src="/icon.svg"
              alt="Nula emblem"
              className="h-9 w-9 rounded-2xl shadow-[var(--nula-shadow-soft)]"
            />
            <div>
              <span className="font-display text-xl leading-none font-medium tracking-tight text-[var(--nula-ink)]">
                Nula
              </span>
              <p className="text-[10px] font-medium tracking-wide text-[var(--nula-ink-muted)]">
                Local-first sanctuary
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {settings.pin && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={lockNow}
                aria-label="Lock vault"
                title="Lock vault"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--nula-border-soft)] bg-[var(--nula-surface)] text-[var(--nula-ink-body)] shadow-[var(--nula-shadow-soft)] transition hover:border-[var(--nula-accent)]"
              >
                <Lock className="h-4 w-4" />
              </motion.button>
            )}

            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={togglePrivacyBlur}
              aria-label={privacyBlur ? 'Show sensitive details' : 'Blur sensitive details'}
              title={privacyBlur ? 'Unblur screen' : 'Privacy blur'}
              className={`flex h-9 w-9 items-center justify-center rounded-full border shadow-[var(--nula-shadow-soft)] transition ${
                privacyBlur
                  ? 'border-[var(--nula-accent)] bg-[var(--nula-accent-soft)] text-[var(--nula-berry)]'
                  : 'border-[var(--nula-border-soft)] bg-[var(--nula-surface)] text-[var(--nula-ink-body)] hover:border-[var(--nula-accent)]'
              }`}
            >
              {privacyBlur ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={toggleTheme}
              aria-label={
                settings.theme === 'dark'
                  ? 'Switch to Soft Blush light mode'
                  : 'Switch to Night Comfort dark mode'
              }
              title={settings.theme === 'dark' ? 'Blush Light Mode' : 'Night Comfort Mode'}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--nula-border-soft)] bg-[var(--nula-surface)] text-[var(--nula-ink-body)] shadow-[var(--nula-shadow-soft)] transition hover:border-[var(--nula-accent)]"
            >
              {settings.theme === 'dark' ? (
                <Sun className="h-4 w-4 text-[var(--nula-peach)]" />
              ) : (
                <Moon className="h-4 w-4 text-[var(--nula-berry)]" />
              )}
            </motion.button>
          </div>
        </header>

        {/* Active View */}
        <main className="flex-1">
          {!ready ? (
            <div className="flex h-64 items-center justify-center">
              <div className="h-8 w-8 animate-pulse rounded-full bg-[var(--nula-blossom)]/60" />
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              >
                {activeTab === 'today' && <TodayView />}
                {activeTab === 'insights' && <InsightsView />}
                {activeTab === 'brief' && <DoctorBriefView />}
                {activeTab === 'vault' && <VaultView />}
              </motion.div>
            </AnimatePresence>
          )}
        </main>
      </div>

      {/* Floating Petal-Pink Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.button
            key={toast.id}
            type="button"
            onClick={dismissToast}
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 380, damping: 28 }}
            className={`fixed bottom-24 left-1/2 z-40 max-w-[90vw] -translate-x-1/2 rounded-full border px-4 py-2 text-xs font-medium shadow-[var(--nula-shadow)] backdrop-blur-md ${
              toast.tone === 'sage'
                ? 'border-[var(--nula-sage)]/40 bg-[var(--nula-sage-soft)] text-[var(--nula-ink)]'
                : toast.tone === 'peach'
                  ? 'border-[var(--nula-peach)]/50 bg-[var(--nula-peach-soft)] text-[var(--nula-peach-text)]'
                  : 'border-[var(--nula-border)] bg-[var(--nula-surface-elevated)] text-[var(--nula-ink)]'
            }`}
          >
            {toast.text}
          </motion.button>
        )}
      </AnimatePresence>

      {/* Sleek Floating Mobile Bottom Bar / Desktop Pill Dock */}
      <nav
        aria-label="Primary navigation"
        className="pb-safe-nav pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-4"
      >
        <div
          className="pointer-events-auto flex w-full max-w-md items-center justify-between gap-1 rounded-full border border-[var(--nula-border)] p-1.5 shadow-[var(--nula-shadow)] backdrop-blur-xl"
          style={{ backgroundColor: 'var(--nula-nav-bg)' }}
        >
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id
            return (
              <motion.button
                key={id}
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => setActiveTab(id)}
                className={`relative flex flex-1 flex-col items-center justify-center gap-0.5 rounded-full py-2 text-[11px] font-medium transition ${
                  active
                    ? 'text-[var(--nula-accent-text)]'
                    : 'text-[var(--nula-ink-muted)] hover:text-[var(--nula-ink)]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="nula-nav"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-[var(--nula-accent)] shadow-[var(--nula-shadow-soft)]"
                  />
                )}
                <Icon className="relative z-10 h-4 w-4" />
                <span className="relative z-10">{label}</span>
              </motion.button>
            )
          })}
        </div>
      </nav>

      {/* Optional PIN Lock Screen */}
      <AnimatePresence>
        {isLocked && settings.pin && (
          <PinLockOverlay pinConfig={settings.pin} onUnlock={unlockApp} />
        )}
      </AnimatePresence>
    </div>
  )
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <NulaProvider>
        <NulaShell />
      </NulaProvider>
    </MotionConfig>
  )
}
