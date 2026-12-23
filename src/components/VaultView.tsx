import { motion } from 'motion/react'
import {
  Download,
  Lock,
  LockOpen,
  Share,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { useNula } from '../context/useNula'
import { parseBackupJson, serializeBackup } from '../lib/backup'
import { todayKey } from '../lib/dates'
import { formatBytes } from '../lib/db'
import { createPinConfig } from '../lib/pin'
import type { BackupParseResult } from '../lib/backup'
import { PinKeypad } from './PinLockOverlay'

function detectNonStandaloneIosSafari(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false
  const ua = navigator.userAgent
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua)
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  return isIos && isSafari && !isStandalone
}

export function VaultView() {
  const {
    logs,
    settings,
    vaultBytes,
    loadDemoData,
    clearDemoData,
    savePin,
    lockNow,
    importBackupLogs,
    wipeAllData,
    showToast,
    setActiveTab,
  } = useNula()

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [pinFlow, setPinFlow] = useState<'idle' | 'setup'>('idle')
  const [wipeStep, setWipeStep] = useState<0 | 1 | 2>(0)
  const [pendingBackup, setPendingBackup] = useState<Extract<BackupParseResult, { ok: true }> | null>(
    null,
  )

  const demoCount = useMemo(() => logs.filter((l) => l.isDemo).length, [logs])
  const showIosGuard = useMemo(() => detectNonStandaloneIosSafari(), [])

  const handleDownloadBackup = () => {
    const json = serializeBackup(logs, settings)
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `nula-vault-backup-${todayKey()}.json`
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1200)
    showToast('Backup JSON downloaded safely', 'sage')
  }

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const text = await file.text()
    const result = parseBackupJson(text)
    if (!result.ok) {
      showToast(result.error, 'peach')
      return
    }
    setPendingBackup(result)
  }

  const confirmRestore = async (mode: 'merge' | 'replace') => {
    if (!pendingBackup) return
    await importBackupLogs(pendingBackup.logs, pendingBackup.settings, mode)
    setPendingBackup(null)
  }

  const handleWipeConfirm = async () => {
    if (wipeStep === 0) {
      setWipeStep(1)
      return
    }
    if (wipeStep === 1) {
      setWipeStep(2)
      return
    }
    await wipeAllData()
    setWipeStep(0)
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="flex flex-col gap-5 pb-6"
    >
      {/* Header */}
      <div className="px-1">
        <p className="text-xs font-medium tracking-wide text-[var(--nula-berry)]">
          Zero-Account Privacy Fortress
        </p>
        <h1 className="font-display text-3xl leading-tight font-medium tracking-tight sm:text-4xl">
          Vault
        </h1>
        <p className="mt-0.5 text-xs text-[var(--nula-ink-muted)]">
          No servers, no logins, no analytics — your data lives only inside this browser.
        </p>
      </div>

      {/* Zero-Server Proof Card */}
      <section className="nula-hero-card rounded-3xl p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--nula-sage-soft)] text-[var(--nula-sage)]">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-xl font-medium">Zero-Server Proof</h2>
            <p className="text-xs text-[var(--nula-ink-muted)]">
              Database <span className="font-mono">nula_vault_v1</span> · IndexedDB only
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2.5">
          <div className="rounded-2xl border border-[var(--nula-border-soft)] bg-[var(--nula-surface-elevated)]/85 p-3">
            <p className="text-[10px] font-medium text-[var(--nula-ink-muted)]">Entries</p>
            <p className="mt-0.5 font-mono text-xl font-semibold text-[var(--nula-ink)]">
              {logs.length}
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--nula-border-soft)] bg-[var(--nula-surface-elevated)]/85 p-3">
            <p className="text-[10px] font-medium text-[var(--nula-ink-muted)]">Local Size</p>
            <p className="mt-0.5 font-mono text-xl font-semibold text-[var(--nula-ink)]">
              {formatBytes(vaultBytes)}
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--nula-border-soft)] bg-[var(--nula-surface-elevated)]/85 p-3">
            <p className="text-[10px] font-medium text-[var(--nula-ink-muted)]">Sent to Cloud</p>
            <p className="mt-0.5 font-mono text-xl font-semibold text-[var(--nula-sage)]">0 B</p>
          </div>
        </div>
        <p className="mt-3 text-xs text-[var(--nula-ink-body)]">
          <strong>0 bytes ever sent.</strong> Nula has no backend, no tracking SDK, and no remote
          font or API requests.
        </p>
      </section>

      {/* iOS Safari 7-Day Wipe Guard */}
      {showIosGuard && (
        <section className="nula-card rounded-3xl border-[var(--nula-peach)]/50 p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--nula-peach-soft)] text-[var(--nula-peach)]">
              <Smartphone className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-lg font-medium">Keep your data safe on iPhone</h2>
              <p className="mt-1 text-xs leading-relaxed text-[var(--nula-ink-body)]">
                iOS Safari can quietly clear browser storage after 7 idle days unless Nula is saved
                to your Home Screen.
              </p>
              <ol className="mt-3 flex flex-col gap-1.5 text-xs font-medium text-[var(--nula-ink)]">
                <li className="flex items-center gap-2">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--nula-accent-soft)] font-mono text-[10px] text-[var(--nula-berry)]">
                    1
                  </span>
                  <span>
                    Tap <strong>Share</strong>{' '}
                    <Share className="inline h-3.5 w-3.5 text-[var(--nula-accent)]" /> in Safari&rsquo;s
                    toolbar
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--nula-accent-soft)] font-mono text-[10px] text-[var(--nula-berry)]">
                    2
                  </span>
                  <span>
                    Choose <strong>Add to Home Screen</strong>
                  </span>
                </li>
              </ol>
            </div>
          </div>
        </section>
      )}

      {/* 1-Click Demo Mode */}
      <section className="nula-card rounded-3xl p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--nula-accent-soft)] text-[var(--nula-accent)]">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-display text-lg font-medium">Explore with Demo Data</h2>
            <p className="text-xs text-[var(--nula-ink-muted)]">
              Realistic 128-day PCOS sample with 3 irregular gaps (44d, 29d, 51d)
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2.5">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => void loadDemoData()}
            className="rounded-full bg-[var(--nula-accent)] px-4 py-2.5 text-xs font-semibold text-[var(--nula-accent-text)] shadow-[var(--nula-shadow-soft)]"
          >
            Load 90-Day Realistic PCOS Sample
          </motion.button>

          {demoCount > 0 && (
            <>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => setActiveTab('brief')}
                className="rounded-full border border-[var(--nula-border)] bg-[var(--nula-surface-elevated)] px-4 py-2.5 text-xs font-medium text-[var(--nula-ink)]"
              >
                Preview Doctor PDF
              </motion.button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => void clearDemoData()}
                className="rounded-full border border-[var(--nula-border-soft)] bg-[var(--nula-surface-soft)] px-4 py-2.5 text-xs font-medium text-[var(--nula-ink-muted)] hover:text-[var(--nula-berry)]"
              >
                Clear Demo Data ({demoCount})
              </motion.button>
            </>
          )}
        </div>
      </section>

      {/* Optional 4-Digit Local PIN Lock */}
      <section className="nula-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--nula-accent-soft)] text-[var(--nula-berry)]">
              {settings.pin ? <Lock className="h-4 w-4" /> : <LockOpen className="h-4 w-4" />}
            </span>
            <div>
              <h2 className="font-display text-lg font-medium">Local 4-Digit PIN Lock</h2>
              <p className="text-xs text-[var(--nula-ink-muted)]">
                Salted SHA-256 hash stored locally via Web Crypto
              </p>
            </div>
          </div>

          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
              settings.pin
                ? 'bg-[var(--nula-sage-soft)] text-[var(--nula-sage)]'
                : 'bg-[var(--nula-surface-soft)] text-[var(--nula-ink-muted)]'
            }`}
          >
            {settings.pin ? 'Active' : 'Off'}
          </span>
        </div>

        {pinFlow === 'setup' ? (
          <div className="mt-5 flex justify-center rounded-2xl bg-[var(--nula-surface-soft)] py-6">
            <PinKeypad
              title="Choose a 4-digit PIN"
              subtitle="Stored only as a salted SHA-256 hash on this device"
              onComplete={async (pin) => {
                const cfg = await createPinConfig(pin)
                await savePin(cfg)
                setPinFlow('idle')
                return null
              }}
              secondaryAction={{ label: 'Cancel', onClick: () => setPinFlow('idle') }}
            />
          </div>
        ) : (
          <div className="mt-4 flex flex-wrap gap-2.5">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => setPinFlow('setup')}
              className="rounded-full border border-[var(--nula-border)] bg-[var(--nula-surface-elevated)] px-4 py-2 text-xs font-medium text-[var(--nula-ink)]"
            >
              {settings.pin ? 'Change PIN' : 'Set 4-Digit PIN'}
            </motion.button>
            {settings.pin && (
              <>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={lockNow}
                  className="rounded-full bg-[var(--nula-accent-soft)] px-4 py-2 text-xs font-semibold text-[var(--nula-berry)]"
                >
                  Lock Now
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => void savePin(null)}
                  className="rounded-full border border-[var(--nula-border-soft)] bg-[var(--nula-surface-soft)] px-4 py-2 text-xs font-medium text-[var(--nula-ink-muted)] hover:text-[var(--nula-berry)]"
                >
                  Remove PIN
                </motion.button>
              </>
            )}
          </div>
        )}
      </section>

      {/* JSON Backup & Restore */}
      <section className="nula-card rounded-3xl p-5 sm:p-6">
        <h2 className="font-display text-lg font-medium">Backup &amp; Restore</h2>
        <p className="mt-0.5 text-xs text-[var(--nula-ink-muted)]">
          Keep a portable JSON copy whenever you change phones or clear browser history.
        </p>

        <div className="mt-4 flex flex-wrap gap-2.5">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={handleDownloadBackup}
            className="inline-flex items-center gap-2 rounded-full border border-[var(--nula-border)] bg-[var(--nula-surface-elevated)] px-4 py-2.5 text-xs font-semibold text-[var(--nula-ink)]"
          >
            <Download className="h-3.5 w-3.5 text-[var(--nula-accent)]" />
            Export JSON Backup
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-full border border-[var(--nula-border-soft)] bg-[var(--nula-surface-soft)] px-4 py-2.5 text-xs font-semibold text-[var(--nula-ink)]"
          >
            <Upload className="h-3.5 w-3.5 text-[var(--nula-berry)]" />
            Restore from JSON
          </motion.button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />
        </div>

        {pendingBackup && (
          <div className="mt-4 rounded-2xl border border-[var(--nula-border)] bg-[var(--nula-surface-soft)] p-4">
            <p className="text-xs font-medium text-[var(--nula-ink)]">
              Ready to restore <strong>{pendingBackup.logs.length}</strong> valid entries
              {pendingBackup.skippedCount > 0
                ? ` (${pendingBackup.skippedCount} invalid skipped)`
                : ''}
              .
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void confirmRestore('merge')}
                className="rounded-full bg-[var(--nula-accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--nula-accent-text)]"
              >
                Merge with existing
              </button>
              <button
                type="button"
                onClick={() => void confirmRestore('replace')}
                className="rounded-full border border-[var(--nula-peach)] bg-[var(--nula-peach-soft)] px-3.5 py-1.5 text-xs font-semibold text-[var(--nula-peach-text)]"
              >
                Replace vault
              </button>
              <button
                type="button"
                onClick={() => setPendingBackup(null)}
                className="px-2 py-1.5 text-xs text-[var(--nula-ink-muted)]"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Wipe All Local Data (double-confirm) */}
      <section className="nula-card rounded-3xl p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--nula-peach-soft)] text-[var(--nula-peach)]">
            <Trash2 className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-display text-lg font-medium">Wipe All Local Data</h2>
            <p className="text-xs text-[var(--nula-ink-muted)]">
              Permanently deletes all logs, custom tags, PIN, and settings from this device
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => void handleWipeConfirm()}
            className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
              wipeStep === 2
                ? 'bg-[#b83b67] text-white'
                : wipeStep === 1
                  ? 'border border-[var(--nula-peach)] bg-[var(--nula-peach-soft)] text-[var(--nula-peach-text)]'
                  : 'border border-[var(--nula-border-soft)] bg-[var(--nula-surface-soft)] text-[var(--nula-ink-muted)] hover:text-[#b83b67]'
            }`}
          >
            {wipeStep === 0
              ? 'Wipe All Local Data'
              : wipeStep === 1
                ? 'Confirm Wipe (Step 1 of 2)'
                : 'Tap to Permanently Delete'}
          </motion.button>
          {wipeStep > 0 && (
            <button
              type="button"
              onClick={() => setWipeStep(0)}
              className="px-2 py-1 text-xs font-medium text-[var(--nula-ink-muted)]"
            >
              Cancel
            </button>
          )}
        </div>
      </section>
    </motion.div>
  )
}
