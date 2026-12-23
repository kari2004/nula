import { AnimatePresence, motion } from 'motion/react'
import {
  Check,
  CheckCircle2,
  Download,
  Droplets,
  Flame,
  Heart,
  MoonStar,
  NotebookPen,
  Pill,
  Plus,
  RefreshCw,
  Share,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNula } from '../context/useNula'
import { shareOrDownloadBackup } from '../lib/backup'
import { getCycleDayInfo, getGentleCycleStatus } from '../lib/cycles'
import {
  formatDisplayDate,
  formatTimeShort,
  formatWeekdayShort,
  getDayNumber,
  getGreeting,
  getRecentDateKeys,
  todayKey,
} from '../lib/dates'
import { isIosDevice, isStandaloneMode } from '../lib/platform'
import {
  DEFAULT_SUPPLEMENTS,
  DEFAULT_SYMPTOMS,
  FLOW_LEVELS,
  FLOW_META,
} from '../types/nula'
import type { FlowLevel } from '../types/nula'
import { BreathingOrb } from './BreathingOrb'

function painLabel(score: number): string {
  if (score === 0) return 'Comfortable'
  if (score <= 3) return 'Mild ache'
  if (score <= 6) return 'Moderate cramps'
  if (score <= 8) return 'Strong flare'
  return 'Intense — be gentle'
}

function fatigueLabel(score: number): string {
  if (score === 0) return 'Rested & clear'
  if (score <= 3) return 'Lightly tired'
  if (score <= 6) return 'Low battery'
  if (score <= 8) return 'Very drained'
  return 'Need deep rest'
}

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.05 },
  },
}

const itemVariants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.34, ease: [0.22, 1, 0.36, 1] as const } },
}

export function TodayView() {
  const {
    logs,
    logsByDate,
    settings,
    selectedDate,
    setSelectedDate,
    privacyBlur,
    saveStatus,
    getLogOrDraft,
    upsertLog,
    checkInLog,
    addCustomSymptom,
    addCustomSupplement,
    canPromptInstall,
    promptInstallApp,
    dismissSafeCard,
    showToast,
  } = useNula()

  const today = todayKey()
  const recentDates = useMemo(() => getRecentDateKeys(today, 14), [today])
  const draft = getLogOrDraft(selectedDate)
  const cycleInfo = useMemo(
    () => getCycleDayInfo(logs, selectedDate),
    [logs, selectedDate],
  )

  const [newSymptom, setNewSymptom] = useState('')
  const [showSymptomInput, setShowSymptomInput] = useState(false)
  const [newSupplement, setNewSupplement] = useState('')
  const [showSupplementInput, setShowSupplementInput] = useState(false)
  const [orbOpenDate, setOrbOpenDate] = useState<string | null>(null)
  const [checkingIn, setCheckingIn] = useState(false)
  const [showIosGuide, setShowIosGuide] = useState(false)
  const [savingBackup, setSavingBackup] = useState(false)

  const isIos = useMemo(() => isIosDevice(), [])
  const standalone = useMemo(() => isStandaloneMode(), [])
  const hasRealCheckIn = useMemo(
    () => logs.some((l) => Boolean(l.checkedInAt) && !l.isDemo),
    [logs],
  )
  const showKeepSafeCard = !standalone && !settings.dismissedSafeCard && hasRealCheckIn

  const handleBackupCopy = async () => {
    if (savingBackup) return
    setSavingBackup(true)
    try {
      const outcome = await shareOrDownloadBackup(logs, settings)
      if (outcome === 'shared') {
        showToast('Backup copy shared safely', 'sage')
      } else if (outcome === 'downloaded') {
        showToast('Backup JSON downloaded safely', 'sage')
      }
    } finally {
      setSavingBackup(false)
    }
  }

  const dateStripRef = useRef<HTMLDivElement | null>(null)
  const datePillRefs = useRef<Map<string, HTMLButtonElement>>(new Map())
  const didScrollStripRef = useRef(false)

  // Auto-scroll the 14-day horizontal date strip to keep the selected day (today) visible
  useEffect(() => {
    const strip = dateStripRef.current
    const pill = datePillRefs.current.get(selectedDate)
    if (!strip || !pill) return
    const targetLeft = pill.offsetLeft - strip.clientWidth / 2 + pill.clientWidth / 2
    const maxScroll = Math.max(0, strip.scrollWidth - strip.clientWidth)
    strip.scrollTo({
      left: Math.min(maxScroll, Math.max(0, targetLeft)),
      behavior: didScrollStripRef.current ? 'smooth' : 'auto',
    })
    didScrollStripRef.current = true
  }, [selectedDate])

  const checkInState: 'unsaved' | 'confirmed' | 'dirty' = useMemo(() => {
    if (!draft.checkedInAt) return 'unsaved'
    const checkedMs = Date.parse(draft.checkedInAt)
    const updatedMs = Date.parse(draft.updatedAt)
    if (!Number.isNaN(checkedMs) && !Number.isNaN(updatedMs) && updatedMs > checkedMs) {
      return 'dirty'
    }
    return 'confirmed'
  }, [draft.checkedInAt, draft.updatedAt])

  const checkInTimeLabel = draft.checkedInAt ? formatTimeShort(draft.checkedInAt) : ''

  const handleCheckIn = async () => {
    if (checkingIn || checkInState === 'confirmed') return
    setCheckingIn(true)
    try {
      await checkInLog(selectedDate)
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(12)
      }
      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      if (!prefersReduced) {
        const { default: confetti } = await import('canvas-confetti')
        void confetti({
          particleCount: 44,
          spread: 58,
          startVelocity: 26,
          scalar: 0.9,
          origin: { y: 0.78 },
          colors: ['#F59EBC', '#E05A88', '#FCE7F3', '#FFD6E5', '#E59A5C'],
        })
      }
    } finally {
      setCheckingIn(false)
    }
  }

  const isRoughDay = draft.pain >= 7 || draft.fatigue >= 7
  const orbExpanded = orbOpenDate === selectedDate

  const allSymptoms = useMemo(
    () => [...DEFAULT_SYMPTOMS, ...settings.customSymptoms],
    [settings.customSymptoms],
  )

  const allSupplements = useMemo(
    () => [...DEFAULT_SUPPLEMENTS, ...settings.customSupplements],
    [settings.customSupplements],
  )

  const handleFlowSelect = (flow: FlowLevel) => {
    upsertLog(selectedDate, { flow })
  }

  const handleToggleCycleStart = () => {
    if (cycleInfo.isCycleStart) {
      // If user explicitly toggles off a start, suppress auto-start on this day
      upsertLog(selectedDate, { isCycleStart: false })
    } else {
      upsertLog(selectedDate, { isCycleStart: true })
    }
  }

  const toggleSymptom = (name: string) => {
    const exists = draft.symptoms.includes(name)
    const next = exists
      ? draft.symptoms.filter((s) => s !== name)
      : [...draft.symptoms, name]
    upsertLog(selectedDate, { symptoms: next })
  }

  const toggleSupplement = (name: string) => {
    const exists = draft.supplements.includes(name)
    const next = exists
      ? draft.supplements.filter((s) => s !== name)
      : [...draft.supplements, name]
    upsertLog(selectedDate, { supplements: next })
  }

  const submitCustomSymptom = async () => {
    const trimmed = newSymptom.trim()
    if (!trimmed) return
    await addCustomSymptom(trimmed)
    if (!draft.symptoms.includes(trimmed)) {
      upsertLog(selectedDate, { symptoms: [...draft.symptoms, trimmed] })
    }
    setNewSymptom('')
    setShowSymptomInput(false)
  }

  const submitCustomSupplement = async () => {
    const trimmed = newSupplement.trim()
    if (!trimmed) return
    await addCustomSupplement(trimmed)
    if (!draft.supplements.includes(trimmed)) {
      upsertLog(selectedDate, { supplements: [...draft.supplements, trimmed] })
    }
    setNewSupplement('')
    setShowSupplementInput(false)
  }

  const blurClass = privacyBlur ? 'nula-blur' : 'nula-unblur'

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="show"
      className="flex flex-col gap-5 pb-8"
    >
      {/* Gentle Greeting + Date Header */}
      <motion.div variants={itemVariants} className="flex flex-col gap-1 px-1">
        <p className="text-xs font-medium tracking-wide text-[var(--nula-berry)]">
          {selectedDate === today ? getGreeting() : formatDisplayDate(selectedDate)}
        </p>
        <div className="flex items-end justify-between gap-3">
          <h1 className="font-display text-3xl leading-tight font-medium tracking-tight sm:text-4xl">
            {selectedDate === today ? 'Today' : formatDisplayDate(selectedDate).split(',')[0]}
          </h1>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--nula-surface-elevated)]/80 px-3 py-1 text-[11px] font-medium text-[var(--nula-ink-muted)] shadow-[var(--nula-shadow-soft)]">
            <span
              className="h-2 w-2 rounded-full transition-colors"
              style={{
                backgroundColor:
                  saveStatus === 'saving'
                    ? 'var(--nula-peach)'
                    : 'var(--nula-sage)',
              }}
            />
            {saveStatus === 'saving'
              ? 'Saving locally…'
              : 'Saved safely on your device'}
          </span>
        </div>
        <p className="text-xs text-[var(--nula-ink-muted)]">
          Checking in takes 10 seconds — everything stays on your phone.
        </p>
      </motion.div>

      {/* Horizontal Date Pill Strip */}
      <motion.div
        ref={dateStripRef}
        variants={itemVariants}
        className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 py-1.5"
      >
        {recentDates.map((date) => {
          const isSelected = date === selectedDate
          const log = logsByDate.get(date)
          const hasBleed = log && FLOW_META[log.flow].isBleed
          const isFlare = log && log.pain >= 7
          const isSpot = log && log.flow === 'spotting'
          const isCheckedIn = Boolean(log?.checkedInAt)

          return (
            <motion.button
              key={date}
              ref={(node) => {
                if (node) datePillRefs.current.set(date, node)
                else datePillRefs.current.delete(date)
              }}
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={() => setSelectedDate(date)}
              className={`relative flex min-w-[52px] shrink-0 flex-col items-center rounded-2xl border px-2.5 py-2.5 transition ${
                isSelected
                  ? 'border-[var(--nula-accent)] bg-[var(--nula-accent)] text-[var(--nula-accent-text)] shadow-[var(--nula-shadow-soft)]'
                  : 'border-[var(--nula-border-soft)] bg-[var(--nula-surface)] text-[var(--nula-ink)] hover:border-[var(--nula-border)]'
              }`}
            >
              {isCheckedIn && (
                <span
                  aria-label="Checked in"
                  title="Checked in"
                  className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full border border-[var(--nula-surface-elevated)] bg-[var(--nula-sage)] text-white shadow-sm"
                >
                  <Check className="h-2.5 w-2.5 stroke-[3]" />
                </span>
              )}
              <span
                className={`text-[10px] font-medium uppercase ${
                  isSelected ? 'opacity-85' : 'text-[var(--nula-ink-muted)]'
                }`}
              >
                {date === today ? 'Now' : formatWeekdayShort(date)}
              </span>
              <span className="mt-0.5 font-mono text-sm font-semibold">
                {getDayNumber(date)}
              </span>
              <span className="mt-1 flex h-1.5 items-center gap-0.5">
                {hasBleed && (
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{
                      backgroundColor: isSelected ? '#fff' : 'var(--nula-berry)',
                    }}
                  />
                )}
                {!hasBleed && isSpot && (
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{
                      backgroundColor: isSelected ? '#fff' : 'var(--nula-blossom)',
                    }}
                  />
                )}
                {isFlare && (
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{
                      backgroundColor: isSelected ? '#fde68a' : 'var(--nula-peach)',
                    }}
                  />
                )}
                {!hasBleed && !isSpot && !isFlare && log && (
                  <span
                    className="h-1 w-1 rounded-full opacity-55"
                    style={{
                      backgroundColor: isSelected ? '#fff' : 'var(--nula-accent)',
                    }}
                  />
                )}
              </span>
            </motion.button>
          )
        })}
      </motion.div>

      {/* Dreamy Soft-Pink Cycle Comfort Hero Card */}
      <motion.section
        variants={itemVariants}
        className="nula-hero-card relative overflow-hidden rounded-3xl p-5 sm:p-6"
      >
        <div
          aria-hidden="true"
          className="nula-pulse-soft pointer-events-none absolute -top-12 -right-12 h-44 w-44 rounded-full bg-[var(--nula-blossom)]/35 blur-2xl"
        />
        <div className="relative flex flex-col gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className={blurClass}>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-[var(--nula-berry)] uppercase">
                <Sparkles className="h-3.5 w-3.5" />
                Cycle Comfort
              </div>
              <div className="mt-1 flex items-baseline gap-2.5">
                <span className="font-display text-4xl font-medium tracking-tight text-[var(--nula-ink)] sm:text-5xl">
                  {cycleInfo.cycleDay !== null ? `Day ${cycleInfo.cycleDay}` : 'Day —'}
                </span>
                {cycleInfo.isAfterLongStretch && (
                  <span className="rounded-full bg-[var(--nula-surface-elevated)]/85 px-2.5 py-0.5 text-[11px] font-medium text-[var(--nula-ink-muted)]">
                    Extended stretch
                  </span>
                )}
              </div>
              <p className="mt-1.5 max-w-md text-sm text-[var(--nula-ink-body)]">
                {getGentleCycleStatus(cycleInfo)}
              </p>
            </div>

            {selectedDate !== today && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => setSelectedDate(today)}
                className="rounded-full border border-[var(--nula-border)] bg-[var(--nula-surface-elevated)] px-3.5 py-1.5 text-xs font-medium text-[var(--nula-ink)]"
              >
                Jump to Today
              </motion.button>
            )}
          </div>

          <BreathingOrb
            autoSuggested={isRoughDay}
            expanded={orbExpanded}
            onToggle={() => setOrbOpenDate(orbExpanded ? null : selectedDate)}
          />
        </div>
      </motion.section>

      {/* Flow Selector + Manual Cycle Start */}
      <motion.section variants={itemVariants} className="nula-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--nula-berry-soft)] text-[var(--nula-berry)]">
              <Droplets className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-display text-lg font-medium">Flow</h2>
              <p className="text-xs text-[var(--nula-ink-muted)]">
                Auto-detects new cycles after 10 bleed-free days
              </p>
            </div>
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={handleToggleCycleStart}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
              cycleInfo.isCycleStart
                ? 'border-[var(--nula-berry)] bg-[var(--nula-berry)] text-white'
                : 'border-[var(--nula-border)] bg-[var(--nula-surface-soft)] text-[var(--nula-ink)] hover:border-[var(--nula-accent)]'
            }`}
          >
            <Check className={`h-3.5 w-3.5 ${cycleInfo.isCycleStart ? 'opacity-100' : 'opacity-40'}`} />
            {cycleInfo.isCycleStart
              ? cycleInfo.startSource === 'auto'
                ? 'Period started (auto)'
                : 'Period started'
              : 'Period started today'}
          </motion.button>
        </div>

        <div className={`mt-4 grid grid-cols-5 gap-2 ${blurClass}`}>
          {FLOW_LEVELS.map((level) => {
            const active = draft.flow === level
            const meta = FLOW_META[level]
            return (
              <motion.button
                key={level}
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => handleFlowSelect(level)}
                className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl border px-1.5 py-3 text-xs font-medium transition ${
                  active
                    ? 'border-[var(--nula-berry)] bg-[var(--nula-berry-soft)] text-[var(--nula-ink)] shadow-[var(--nula-shadow-soft)]'
                    : 'border-[var(--nula-border-soft)] bg-[var(--nula-surface-soft)] text-[var(--nula-ink-muted)] hover:border-[var(--nula-border)]'
                }`}
              >
                <span className="flex items-center gap-0.5">
                  {meta.intensity === 0 ? (
                    <span className="h-2 w-2 rounded-full border border-[var(--nula-ink-muted)]/40" />
                  ) : (
                    Array.from({ length: meta.intensity }).map((_, idx) => (
                      <span
                        key={idx}
                        className="h-2 w-2 rounded-full"
                        style={{
                          backgroundColor:
                            level === 'spotting' ? 'var(--nula-blossom)' : 'var(--nula-berry)',
                        }}
                      />
                    ))
                  )}
                </span>
                <span className="text-[11px] sm:text-xs">{meta.shortLabel}</span>
              </motion.button>
            )
          })}
        </div>
      </motion.section>

      {/* Pain / Cramps & Fatigue Sliders */}
      <motion.section variants={itemVariants} className="nula-card rounded-3xl p-5 sm:p-6">
        <div className={`flex flex-col gap-6 ${blurClass}`}>
          {/* Pain */}
          <div>
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--nula-accent-soft)] text-[var(--nula-accent)]">
                  <Flame className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="font-display text-lg font-medium">Pain / Cramps</h2>
                  <p className="text-xs text-[var(--nula-ink-muted)]">{painLabel(draft.pain)}</p>
                </div>
              </div>
              <span className="rounded-full bg-[var(--nula-surface-soft)] px-3 py-1 font-mono text-sm font-semibold text-[var(--nula-ink)]">
                {draft.pain}/10
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={10}
              step={1}
              value={draft.pain}
              aria-label="Pain and cramps severity"
              onChange={(e) => upsertLog(selectedDate, { pain: Number(e.target.value) })}
              className="nula-slider"
              style={{ ['--slider-pct' as string]: `${draft.pain * 10}%` }}
            />
            <div className="mt-1.5 flex justify-between font-mono text-[10px] text-[var(--nula-ink-muted)]">
              <span>0 Calm</span>
              <span>5 Moderate</span>
              <span>10 Severe</span>
            </div>
          </div>

          <div className="h-px bg-[var(--nula-border-soft)]" />

          {/* Fatigue */}
          <div>
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--nula-peach-soft)] text-[var(--nula-peach)]">
                  <MoonStar className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="font-display text-lg font-medium">Fatigue / Energy</h2>
                  <p className="text-xs text-[var(--nula-ink-muted)]">
                    {fatigueLabel(draft.fatigue)}
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-[var(--nula-surface-soft)] px-3 py-1 font-mono text-sm font-semibold text-[var(--nula-ink)]">
                {draft.fatigue}/10
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={10}
              step={1}
              value={draft.fatigue}
              aria-label="Fatigue level"
              onChange={(e) => upsertLog(selectedDate, { fatigue: Number(e.target.value) })}
              className="nula-slider nula-slider-peach"
              style={{ ['--slider-pct' as string]: `${draft.fatigue * 10}%` }}
            />
            <div className="mt-1.5 flex justify-between font-mono text-[10px] text-[var(--nula-ink-muted)]">
              <span>0 Bright</span>
              <span>5 Steady</span>
              <span>10 Drained</span>
            </div>
          </div>
        </div>
      </motion.section>

      {/* Symptoms Chips */}
      <motion.section variants={itemVariants} className="nula-card rounded-3xl p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-medium">Symptoms</h2>
            <p className="text-xs text-[var(--nula-ink-muted)]">Tap anything you noticed today</p>
          </div>
          {draft.symptoms.length > 0 && (
            <span className="rounded-full bg-[var(--nula-accent-soft)] px-2.5 py-0.5 font-mono text-xs font-medium text-[var(--nula-berry)]">
              {draft.symptoms.length} selected
            </span>
          )}
        </div>

        <div className={`mt-3.5 flex flex-wrap gap-2 ${blurClass}`}>
          {allSymptoms.map((symptom) => {
            const active = draft.symptoms.includes(symptom)
            return (
              <motion.button
                key={symptom}
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => toggleSymptom(symptom)}
                className={`rounded-full border px-3.5 py-2 text-xs font-medium transition ${
                  active
                    ? 'border-[var(--nula-accent)] bg-[var(--nula-accent)] text-[var(--nula-accent-text)] shadow-[var(--nula-shadow-soft)]'
                    : 'border-[var(--nula-border-soft)] bg-[var(--nula-surface-soft)] text-[var(--nula-ink)] hover:border-[var(--nula-border)]'
                }`}
              >
                {symptom}
              </motion.button>
            )
          })}

          {!showSymptomInput ? (
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={() => setShowSymptomInput(true)}
              className="inline-flex items-center gap-1 rounded-full border border-dashed border-[var(--nula-border)] px-3.5 py-2 text-xs font-medium text-[var(--nula-ink-muted)] hover:border-[var(--nula-accent)] hover:text-[var(--nula-ink)]"
            >
              <Plus className="h-3.5 w-3.5" />
              Add custom
            </motion.button>
          ) : (
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                autoFocus
                maxLength={32}
                value={newSymptom}
                onChange={(e) => setNewSymptom(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void submitCustomSymptom()
                  if (e.key === 'Escape') setShowSymptomInput(false)
                }}
                placeholder="e.g. Backache"
                className="w-36 rounded-full border border-[var(--nula-accent)] bg-[var(--nula-surface-elevated)] px-3 py-1.5 text-xs text-[var(--nula-ink)]"
              />
              <button
                type="button"
                onClick={() => void submitCustomSymptom()}
                className="rounded-full bg-[var(--nula-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--nula-accent-text)]"
              >
                Add
              </button>
            </div>
          )}
        </div>
      </motion.section>

      {/* Supplements / Meds */}
      <motion.section variants={itemVariants} className="nula-card rounded-3xl p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--nula-sage-soft)] text-[var(--nula-sage)]">
            <Pill className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-display text-lg font-medium">Supplements / Meds</h2>
            <p className="text-xs text-[var(--nula-ink-muted)]">Quick daily check-in</p>
          </div>
        </div>

        <div className={`mt-3.5 flex flex-wrap gap-2 ${blurClass}`}>
          {allSupplements.map((supp) => {
            const active = draft.supplements.includes(supp)
            return (
              <motion.button
                key={supp}
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => toggleSupplement(supp)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition ${
                  active
                    ? 'border-[var(--nula-sage)] bg-[var(--nula-sage-soft)] text-[var(--nula-ink)]'
                    : 'border-[var(--nula-border-soft)] bg-[var(--nula-surface-soft)] text-[var(--nula-ink-body)] hover:border-[var(--nula-border)]'
                }`}
              >
                {active && <Check className="h-3.5 w-3.5 text-[var(--nula-sage)]" />}
                {supp}
              </motion.button>
            )
          })}

          {!showSupplementInput ? (
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={() => setShowSupplementInput(true)}
              className="inline-flex items-center gap-1 rounded-full border border-dashed border-[var(--nula-border)] px-3.5 py-2 text-xs font-medium text-[var(--nula-ink-muted)] hover:border-[var(--nula-accent)] hover:text-[var(--nula-ink)]"
            >
              <Plus className="h-3.5 w-3.5" />
              Add custom
            </motion.button>
          ) : (
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                autoFocus
                maxLength={32}
                value={newSupplement}
                onChange={(e) => setNewSupplement(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void submitCustomSupplement()
                  if (e.key === 'Escape') setShowSupplementInput(false)
                }}
                placeholder="e.g. Spearmint tea"
                className="w-36 rounded-full border border-[var(--nula-sage)] bg-[var(--nula-surface-elevated)] px-3 py-1.5 text-xs text-[var(--nula-ink)]"
              />
              <button
                type="button"
                onClick={() => void submitCustomSupplement()}
                className="rounded-full bg-[var(--nula-sage)] px-3 py-1.5 text-xs font-semibold text-white"
              >
                Add
              </button>
            </div>
          )}
        </div>
      </motion.section>

      {/* Cozy Daily Journal Note */}
      <motion.section variants={itemVariants} className="nula-card rounded-3xl p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--nula-accent-soft)] text-[var(--nula-berry)]">
              <NotebookPen className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-display text-lg font-medium">Cozy note</h2>
              <p className="text-xs text-[var(--nula-ink-muted)]">
                Context for future you (and your doctor if pain is 7+)
              </p>
            </div>
          </div>
        </div>

        <textarea
          value={draft.note}
          onChange={(e) => upsertLog(selectedDate, { note: e.target.value })}
          rows={3}
          maxLength={2000}
          placeholder="How did your body feel today? Any triggers, comforts, or questions..."
          className={`mt-3 w-full resize-none rounded-2xl border border-[var(--nula-border-soft)] bg-[var(--nula-surface-soft)] px-4 py-3 text-sm leading-relaxed text-[var(--nula-ink)] placeholder:text-[var(--nula-ink-muted)]/70 focus:border-[var(--nula-accent)] ${blurClass}`}
        />

        <div className="mt-2.5 flex items-center justify-between text-[11px] text-[var(--nula-ink-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--nula-sage)]" />
            Stored strictly in IndexedDB on this device
          </span>
          <span className="font-mono">{draft.note.length}/2000</span>
        </div>
      </motion.section>

      {/* Primary Satisfying Check-In / Update Check-In CTA */}
      <motion.section variants={itemVariants} className="pt-1">
        <motion.button
          type="button"
          whileTap={checkInState === 'confirmed' ? undefined : { scale: 0.97 }}
          transition={{ type: 'spring', stiffness: 460, damping: 28 }}
          disabled={checkingIn || checkInState === 'confirmed'}
          onClick={() => void handleCheckIn()}
          aria-live="polite"
          className={`relative flex w-full flex-col items-center justify-center rounded-3xl px-6 py-4 text-center transition-all ${
            checkInState === 'confirmed'
              ? 'cursor-default border border-[var(--nula-sage)]/45 bg-[var(--nula-sage-soft)] text-[var(--nula-ink)] shadow-[var(--nula-shadow-soft)]'
              : checkInState === 'dirty'
                ? 'nula-checkin-pulse bg-[var(--nula-accent)] text-[var(--nula-accent-text)] shadow-[var(--nula-shadow)]'
                : 'bg-[var(--nula-accent)] text-[var(--nula-accent-text)] shadow-[var(--nula-shadow)] hover:brightness-[1.03]'
          }`}
        >
          <AnimatePresence mode="wait" initial={false}>
            {checkInState === 'confirmed' ? (
              <motion.div
                key="confirmed"
                initial={{ opacity: 0, scale: 0.88, y: 4 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.92, y: -4 }}
                transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                className="flex flex-col items-center gap-0.5"
              >
                <span className="inline-flex items-center gap-2 text-base font-semibold tracking-tight text-[var(--nula-ink)]">
                  <motion.span
                    initial={{ scale: 0.5, rotate: -18 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: 'spring', stiffness: 520, damping: 20 }}
                    className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--nula-sage)] text-white"
                  >
                    <Check className="h-3.5 w-3.5 stroke-[2.8]" />
                  </motion.span>
                  Checked in
                </span>
                <span className="text-[11px] font-medium text-[var(--nula-ink-muted)]">
                  Saved safely on your device
                  {checkInTimeLabel ? ` • ${checkInTimeLabel}` : ''}
                </span>
              </motion.div>
            ) : checkInState === 'dirty' ? (
              <motion.div
                key="dirty"
                initial={{ opacity: 0, scale: 0.92, y: 4 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.92, y: -4 }}
                transition={{ type: 'spring', stiffness: 420, damping: 26 }}
                className="flex flex-col items-center gap-0.5"
              >
                <span className="inline-flex items-center gap-2 text-base font-semibold tracking-tight">
                  <RefreshCw className="h-4 w-4" />
                  {checkingIn ? 'Updating…' : 'Update Check-In'}
                </span>
                <span className="text-[11px] font-medium opacity-85">
                  You made edits since {checkInTimeLabel || 'your last check-in'}
                </span>
              </motion.div>
            ) : (
              <motion.div
                key="unsaved"
                initial={{ opacity: 0, scale: 0.92, y: 4 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.92, y: -4 }}
                transition={{ type: 'spring', stiffness: 420, damping: 26 }}
                className="flex flex-col items-center gap-0.5"
              >
                <span className="inline-flex items-center gap-2 text-base font-semibold tracking-tight">
                  {checkingIn ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <Heart className="h-4 w-4 fill-current/25" />
                  )}
                  {checkingIn
                    ? 'Saving check-in…'
                    : selectedDate === today
                      ? "Save Today's Check-In"
                      : 'Save Check-In'}
                </span>
                <span className="text-[11px] font-medium opacity-85">
                  Auto-saved as you type • Tap to seal this check-in
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.button>
      </motion.section>

      {/* Post-Check-In "Keep Your Diary Safe" Card (never interrupts visit #1) */}
      <AnimatePresence>
        {showKeepSafeCard && (
          <motion.section
            key="keep-safe-card"
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="nula-card rounded-3xl border-[var(--nula-border)] p-5 sm:p-6"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-[var(--nula-accent-soft)] text-[var(--nula-berry)]">
                <Smartphone className="h-4.5 w-4.5" />
              </span>
              <div className="flex-1">
                <h2 className="font-display text-lg font-medium">Keep Your Diary Safe</h2>
                <p className="mt-1 text-xs leading-relaxed text-[var(--nula-ink-body)]">
                  Your diary lives only on this phone — add it to your Home Screen so your browser
                  never clears it, or keep a backup copy.
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {canPromptInstall ? (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => void promptInstallApp()}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--nula-accent)] px-4 py-2 text-xs font-semibold text-[var(--nula-accent-text)] shadow-[var(--nula-shadow-soft)]"
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  Install Nula App
                </motion.button>
              ) : (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => setShowIosGuide((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--nula-accent-soft)] px-4 py-2 text-xs font-semibold text-[var(--nula-berry)]"
                >
                  <Share className="h-3.5 w-3.5" />
                  How to Add to Home Screen
                </motion.button>
              )}

              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                disabled={savingBackup}
                onClick={() => void handleBackupCopy()}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--nula-border)] bg-[var(--nula-surface-elevated)] px-4 py-2 text-xs font-semibold text-[var(--nula-ink)]"
              >
                <Download className="h-3.5 w-3.5 text-[var(--nula-accent)]" />
                {isIos ? 'Save Copy to Files / iCloud' : 'Save Backup Copy'}
              </motion.button>

              <button
                type="button"
                onClick={() => void dismissSafeCard()}
                className="ml-auto px-2.5 py-2 text-xs font-medium text-[var(--nula-ink-muted)] hover:text-[var(--nula-ink)]"
              >
                Got it
              </button>
            </div>

            <AnimatePresence initial={false}>
              {showIosGuide && !canPromptInstall && (
                <motion.ol
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="mt-3 flex flex-col gap-1.5 overflow-hidden rounded-2xl bg-[var(--nula-surface-soft)] px-4 py-3 text-xs font-medium text-[var(--nula-ink)]"
                >
                  <li className="flex items-center gap-2">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--nula-accent-soft)] font-mono text-[10px] text-[var(--nula-berry)]">
                      1
                    </span>
                    <span>
                      Tap <strong>Share</strong>{' '}
                      <Share className="inline h-3.5 w-3.5 text-[var(--nula-accent)]" /> at the
                      bottom of your browser
                    </span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--nula-accent-soft)] font-mono text-[10px] text-[var(--nula-berry)]">
                      2
                    </span>
                    <span>
                      Tap <strong>&ldquo;Add to Home Screen&rdquo;</strong>
                    </span>
                  </li>
                </motion.ol>
              )}
            </AnimatePresence>
          </motion.section>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
