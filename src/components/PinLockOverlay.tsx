import { motion } from 'motion/react'
import { Delete, Lock } from 'lucide-react'
import { useState } from 'react'
import { verifyPin } from '../lib/pin'
import type { PinConfig } from '../types/nula'

interface PinKeypadProps {
  title: string
  subtitle: string
  onComplete: (pin: string) => Promise<string | null>
  secondaryAction?: { label: string; onClick: () => void }
}

export function PinKeypad({ title, subtitle, onComplete, secondaryAction }: PinKeypadProps) {
  const [digits, setDigits] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [checking, setChecking] = useState(false)

  const handleDigit = async (digit: string) => {
    if (checking || digits.length >= 4) return
    setError(null)
    const next = digits + digit
    setDigits(next)

    if (next.length === 4) {
      setChecking(true)
      const err = await onComplete(next)
      setChecking(false)
      if (err) {
        setError(err)
        setDigits('')
      } else {
        setDigits('')
      }
    }
  }

  const handleBackspace = () => {
    if (checking) return
    setError(null)
    setDigits((prev) => prev.slice(0, -1))
  }

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'back']

  return (
    <div className="flex w-full max-w-xs flex-col items-center text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--nula-accent-soft)] text-[var(--nula-berry)]">
        <Lock className="h-5 w-5" />
      </div>
      <h2 className="font-display text-2xl font-medium tracking-tight">{title}</h2>
      <p className="mt-1.5 text-sm text-[var(--nula-ink-muted)]">{subtitle}</p>

      <div className="my-6 flex items-center gap-4">
        {[0, 1, 2, 3].map((i) => (
          <motion.span
            key={i}
            animate={{ scale: i < digits.length ? 1.15 : 1 }}
            className="h-3.5 w-3.5 rounded-full border-2 border-[var(--nula-accent)] transition-colors"
            style={{
              backgroundColor: i < digits.length ? 'var(--nula-accent)' : 'transparent',
            }}
          />
        ))}
      </div>

      {error && (
        <p className="mb-3 rounded-full bg-[var(--nula-peach-soft)] px-3 py-1 text-xs font-medium text-[var(--nula-peach-text)]">
          {error}
        </p>
      )}

      <div className="grid w-full grid-cols-3 gap-3">
        {keys.map((key, idx) => {
          if (key === '') return <div key={`empty-${idx}`} />
          if (key === 'back') {
            return (
              <motion.button
                key="back"
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={handleBackspace}
                aria-label="Delete digit"
                className="flex h-14 items-center justify-center rounded-2xl border border-[var(--nula-border-soft)] bg-[var(--nula-surface-soft)] text-[var(--nula-ink)] transition hover:border-[var(--nula-border)]"
              >
                <Delete className="h-5 w-5" />
              </motion.button>
            )
          }
          return (
            <motion.button
              key={key}
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={() => void handleDigit(key)}
              disabled={checking}
              className="flex h-14 items-center justify-center rounded-2xl border border-[var(--nula-border-soft)] bg-[var(--nula-surface-elevated)] font-mono text-xl font-medium text-[var(--nula-ink)] shadow-[var(--nula-shadow-soft)] transition hover:border-[var(--nula-accent)]"
            >
              {key}
            </motion.button>
          )
        })}
      </div>

      {secondaryAction && (
        <button
          type="button"
          onClick={secondaryAction.onClick}
          className="mt-5 text-xs font-medium text-[var(--nula-ink-muted)] underline-offset-4 hover:text-[var(--nula-ink)] hover:underline"
        >
          {secondaryAction.label}
        </button>
      )}
    </div>
  )
}

interface PinLockOverlayProps {
  pinConfig: PinConfig
  onUnlock: () => void
}

export function PinLockOverlay({ pinConfig, onUnlock }: PinLockOverlayProps) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-6 backdrop-blur-xl"
      style={{ background: 'linear-gradient(165deg, var(--nula-bg) 0%, var(--nula-bg-2) 100%)' }}
    >
      <div className="nula-card flex w-full max-w-sm justify-center rounded-3xl p-8">
        <PinKeypad
          title="Welcome back"
          subtitle="Enter your 4-digit vault PIN"
          onComplete={async (pin) => {
            const ok = await verifyPin(pin, pinConfig)
            if (ok) {
              onUnlock()
              return null
            }
            return "That PIN didn't match — try again."
          }}
        />
      </div>
    </motion.div>
  )
}
