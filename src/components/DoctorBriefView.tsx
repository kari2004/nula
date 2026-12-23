import { motion } from 'motion/react'
import {
  Check,
  Download,
  FileText,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNula } from '../context/useNula'
import { computePatternSummary } from '../lib/analytics'
import { formatMediumDate, formatShortDate, todayKey } from '../lib/dates'
import { CLINICAL_DISCLAIMER } from '../types/nula'
import type { RangeDays } from '../types/nula'

const RANGES: Array<{ value: RangeDays; label: string }> = [
  { value: 30, label: '30 Days' },
  { value: 90, label: '90 Days' },
  { value: 180, label: '180 Days' },
]

export function DoctorBriefView() {
  const {
    logs,
    settings,
    privacyBlur,
    sessionPatientHeader,
    updatePatientHeader,
    updateDoctorQuestions,
    markPdfExported,
    showToast,
    loadDemoData,
  } = useNula()

  const [range, setRange] = useState<RangeDays>(90)
  const [newQuestion, setNewQuestion] = useState('')
  const [exporting, setExporting] = useState(false)
  const today = todayKey()

  const summary = useMemo(
    () => computePatternSummary(logs, range, today),
    [logs, range, today],
  )

  const blurClass = privacyBlur ? 'nula-blur' : 'nula-unblur'

  const handleToggleQuestion = (id: string) => {
    const next = settings.doctorQuestions.map((q) =>
      q.id === id ? { ...q, checked: !q.checked } : q,
    )
    void updateDoctorQuestions(next)
  }

  const handleDeleteQuestion = (id: string) => {
    void updateDoctorQuestions(settings.doctorQuestions.filter((q) => q.id !== id))
  }

  const handleAddQuestion = () => {
    const trimmed = newQuestion.trim()
    if (!trimmed) return
    const next = [
      ...settings.doctorQuestions,
      { id: `q-${Date.now()}`, text: trimmed, checked: true },
    ]
    void updateDoctorQuestions(next)
    setNewQuestion('')
  }

  const handleExportPdf = async () => {
    if (exporting) return
    setExporting(true)
    try {
      const { generateDoctorBriefPdf } = await import('../lib/pdf')
      const bytes = await generateDoctorBriefPdf({
        summary,
        patientName: sessionPatientHeader.name,
        patientAgeOrDob: sessionPatientHeader.ageOrDob,
        questions: settings.doctorQuestions,
      })

      const pdfBuffer = bytes.buffer.slice(
        bytes.byteOffset,
        bytes.byteOffset + bytes.byteLength,
      ) as ArrayBuffer
      const blob = new Blob([pdfBuffer], { type: 'application/pdf' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `nula-doctor-brief-${today}.pdf`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1500)

      const isFirstExport = !settings.hasExportedPdfOnce
      await markPdfExported()
      showToast('Doctor Brief PDF ready — generated 100% locally', 'sage')

      if (isFirstExport) {
        const prefersReduced =
          typeof window !== 'undefined' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches
        if (!prefersReduced) {
          const { default: confetti } = await import('canvas-confetti')
          void confetti({
            particleCount: 70,
            spread: 68,
            origin: { y: 0.72 },
            colors: ['#F59EBC', '#E05A88', '#FCE7F3', '#E59A5C', '#F6D58E'],
          })
        }
      }
    } catch {
      showToast('Could not generate PDF — please try again.', 'peach')
    } finally {
      setExporting(false)
    }
  }

  const selectedQuestions = settings.doctorQuestions.filter((q) => q.checked)

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="flex flex-col gap-5 pb-6"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 px-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium tracking-wide text-[var(--nula-berry)]">
            Appointment Preparation
          </p>
          <h1 className="font-display text-3xl leading-tight font-medium tracking-tight sm:text-4xl">
            Doctor Brief
          </h1>
          <p className="mt-0.5 text-xs text-[var(--nula-ink-muted)]">
            Turn your diary into a calm, print-ready A4 PDF without sending a single byte.
          </p>
        </div>

        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          onClick={() => void handleExportPdf()}
          disabled={exporting}
          className="inline-flex items-center justify-center gap-2 self-start rounded-full bg-[var(--nula-accent)] px-5 py-2.5 text-sm font-semibold text-[var(--nula-accent-text)] shadow-[var(--nula-shadow-soft)] disabled:opacity-70"
        >
          <Download className="h-4 w-4" />
          {exporting ? 'Creating PDF…' : 'Export Vector PDF'}
        </motion.button>
      </div>

      {/* Controls Card */}
      <section className="nula-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col gap-5">
          {/* Range */}
          <div>
            <p className="mb-2 text-xs font-semibold tracking-wide text-[var(--nula-ink-muted)] uppercase">
              Reporting Range
            </p>
            <div className="inline-flex flex-wrap gap-2">
              {RANGES.map((opt) => {
                const active = range === opt.value
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setRange(opt.value)}
                    className={`rounded-full border px-4 py-1.5 text-xs font-medium transition ${
                      active
                        ? 'border-[var(--nula-accent)] bg-[var(--nula-accent)] text-[var(--nula-accent-text)]'
                        : 'border-[var(--nula-border-soft)] bg-[var(--nula-surface-soft)] text-[var(--nula-ink)] hover:border-[var(--nula-border)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Optional Patient Header */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="nula-patient-name"
                className="mb-1 block text-xs font-medium text-[var(--nula-ink)]"
              >
                Patient Name (optional)
              </label>
              <input
                id="nula-patient-name"
                type="text"
                maxLength={120}
                value={sessionPatientHeader.name}
                onChange={(e) =>
                  void updatePatientHeader({ ...sessionPatientHeader, name: e.target.value })
                }
                placeholder="Memory-only by default"
                className="w-full rounded-2xl border border-[var(--nula-border-soft)] bg-[var(--nula-surface-soft)] px-3.5 py-2.5 text-sm text-[var(--nula-ink)] placeholder:text-[var(--nula-ink-muted)]/70"
              />
            </div>
            <div>
              <label
                htmlFor="nula-patient-dob"
                className="mb-1 block text-xs font-medium text-[var(--nula-ink)]"
              >
                Age / DOB (optional)
              </label>
              <input
                id="nula-patient-dob"
                type="text"
                maxLength={60}
                value={sessionPatientHeader.ageOrDob}
                onChange={(e) =>
                  void updatePatientHeader({
                    ...sessionPatientHeader,
                    ageOrDob: e.target.value,
                  })
                }
                placeholder="e.g. 28 or 1998-04-12"
                className="w-full rounded-2xl border border-[var(--nula-border-soft)] bg-[var(--nula-surface-soft)] px-3.5 py-2.5 text-sm text-[var(--nula-ink)] placeholder:text-[var(--nula-ink-muted)]/70"
              />
            </div>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--nula-ink-muted)]">
            <input
              type="checkbox"
              checked={sessionPatientHeader.rememberOnDevice}
              onChange={(e) =>
                void updatePatientHeader({
                  ...sessionPatientHeader,
                  rememberOnDevice: e.target.checked,
                })
              }
              className="h-4 w-4 rounded accent-[var(--nula-accent)]"
            />
            Remember name/DOB on this device (otherwise cleared when you close the app)
          </label>
        </div>
      </section>

      {/* Questions Checklist */}
      <section className="nula-card rounded-3xl p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-medium">Questions for My Appointment</h2>
            <p className="text-xs text-[var(--nula-ink-muted)]">
              Checked items appear inside the PDF checklist box
            </p>
          </div>
          <span className="rounded-full bg-[var(--nula-accent-soft)] px-2.5 py-0.5 font-mono text-xs text-[var(--nula-berry)]">
            {selectedQuestions.length} included
          </span>
        </div>

        <div className="mt-3.5 flex flex-col gap-2">
          {settings.doctorQuestions.map((q) => (
            <div
              key={q.id}
              className="flex items-start gap-2.5 rounded-2xl border border-[var(--nula-border-soft)] bg-[var(--nula-surface-soft)] px-3.5 py-2.5"
            >
              <button
                type="button"
                onClick={() => handleToggleQuestion(q.id)}
                aria-label={q.checked ? 'Exclude question' : 'Include question'}
                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                  q.checked
                    ? 'border-[var(--nula-accent)] bg-[var(--nula-accent)] text-[var(--nula-accent-text)]'
                    : 'border-[var(--nula-border)] bg-[var(--nula-surface-elevated)]'
                }`}
              >
                {q.checked && <Check className="h-3.5 w-3.5" />}
              </button>
              <p className="flex-1 text-xs leading-relaxed text-[var(--nula-ink)] sm:text-sm">
                {q.text}
              </p>
              <button
                type="button"
                onClick={() => handleDeleteQuestion(q.id)}
                aria-label="Remove question"
                className="p-1 text-[var(--nula-ink-muted)] transition hover:text-[var(--nula-berry)]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>

        <div className="mt-3 flex gap-2">
          <input
            type="text"
            value={newQuestion}
            onChange={(e) => setNewQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleAddQuestion()
            }}
            placeholder="Add your own question for the doctor…"
            maxLength={280}
            className="flex-1 rounded-2xl border border-[var(--nula-border-soft)] bg-[var(--nula-surface-soft)] px-3.5 py-2 text-xs text-[var(--nula-ink)] placeholder:text-[var(--nula-ink-muted)]/70 sm:text-sm"
          />
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={handleAddQuestion}
            className="inline-flex items-center gap-1 rounded-2xl bg-[var(--nula-accent-soft)] px-4 py-2 text-xs font-semibold text-[var(--nula-berry)]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </motion.button>
        </div>
      </section>

      {/* Live Styled Paper Preview */}
      <section className="flex flex-col gap-2">
        <div className="flex items-center justify-between px-1">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--nula-ink-muted)]">
            <FileText className="h-3.5 w-3.5 text-[var(--nula-berry)]" />
            Live Print Preview (A4)
          </span>
          {logs.length === 0 && (
            <button
              type="button"
              onClick={() => void loadDemoData()}
              className="inline-flex items-center gap-1 rounded-full bg-[var(--nula-accent-soft)] px-3 py-1 text-[11px] font-medium text-[var(--nula-berry)]"
            >
              <Sparkles className="h-3 w-3" />
              Fill with PCOS sample
            </button>
          )}
        </div>

        <article className={`nula-paper-preview rounded-2xl p-6 sm:p-8 ${blurClass}`}>
          {/* Paper Header */}
          <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[#f0dce4] bg-[#fcf4f7] p-4">
            <div>
              <p className="text-[10px] font-bold tracking-widest text-[#b83b67] uppercase">Nula</p>
              <h3 className="font-display text-xl font-semibold text-[#3d1f2b]">
                Patient Symptom &amp; Cycle Brief
              </h3>
              <p className="mt-0.5 text-xs text-[#6b4a57]">
                {formatMediumDate(summary.startDate)} – {formatMediumDate(summary.endDate)} ({range}{' '}
                days)
              </p>
              {(sessionPatientHeader.name || sessionPatientHeader.ageOrDob) && (
                <p className="mt-1 text-xs font-semibold text-[#3d1f2b]">
                  {sessionPatientHeader.name && `Patient: ${sessionPatientHeader.name}`}
                  {sessionPatientHeader.name && sessionPatientHeader.ageOrDob && '  ·  '}
                  {sessionPatientHeader.ageOrDob && `Age/DOB: ${sessionPatientHeader.ageOrDob}`}
                </p>
              )}
            </div>
            <div className="text-left font-mono text-[11px] text-[#6b4a57] sm:text-right">
              <p>Generated: {formatMediumDate(today)}</p>
              <p>
                Days logged: {summary.loggedDays} / {range}
              </p>
            </div>
          </div>

          {/* Paper Summary Tiles */}
          <div className="mt-5">
            <h4 className="border-b border-[#f0dce4] pb-1 text-[10px] font-bold tracking-widest text-[#b83b67] uppercase">
              Cycle Irregularity Summary
            </h4>
            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-lg border border-[#f0dce4] p-2.5">
                <p className="text-[9px] font-semibold tracking-wider text-[#8f707d] uppercase">
                  Cycles
                </p>
                <p className="mt-0.5 font-mono text-lg font-bold text-[#3d1f2b]">
                  {summary.cycleCount}
                </p>
              </div>
              <div className="rounded-lg border border-[#f0dce4] p-2.5">
                <p className="text-[9px] font-semibold tracking-wider text-[#8f707d] uppercase">
                  Avg Gap
                </p>
                <p className="mt-0.5 font-mono text-lg font-bold text-[#3d1f2b]">
                  {summary.averageGap !== null ? `${summary.averageGap}d` : 'N/A'}
                </p>
              </div>
              <div className="rounded-lg border border-[#f0dce4] p-2.5">
                <p className="text-[9px] font-semibold tracking-wider text-[#8f707d] uppercase">
                  Min / Max
                </p>
                <p className="mt-0.5 font-mono text-lg font-bold text-[#3d1f2b]">
                  {summary.shortestGap !== null && summary.longestGap !== null
                    ? `${summary.shortestGap}–${summary.longestGap}d`
                    : 'N/A'}
                </p>
              </div>
              <div className="rounded-lg border border-[#f0dce4] p-2.5">
                <p className="text-[9px] font-semibold tracking-wider text-[#8f707d] uppercase">
                  Pain ≥ 7/10
                </p>
                <p className="mt-0.5 font-mono text-lg font-bold text-[#3d1f2b]">
                  {summary.highPainDays}d
                </p>
              </div>
            </div>

            {summary.cycles.length > 0 && (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-[#fcf4f7] text-[10px] font-semibold text-[#3d1f2b]">
                      <th className="px-2.5 py-1.5">Start</th>
                      <th className="px-2.5 py-1.5">Gap</th>
                      <th className="px-2.5 py-1.5">Bleed</th>
                      <th className="px-2.5 py-1.5">Flag</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.cycles.map((c) => (
                      <tr
                        key={c.startDate}
                        className={`border-b border-[#f5e7ed] ${
                          c.isIrregular ? 'bg-[#fdf1e6]' : ''
                        }`}
                      >
                        <td className="px-2.5 py-1.5 font-mono">{formatShortDate(c.startDate)}</td>
                        <td className="px-2.5 py-1.5 font-mono">
                          {c.gapDays !== null ? `${c.gapDays}d` : 'Ongoing'}
                        </td>
                        <td className="px-2.5 py-1.5 font-mono">{c.bleedDays}d</td>
                        <td className="px-2.5 py-1.5 font-medium">
                          {c.irregularityLabel === 'ongoing'
                            ? 'Current'
                            : c.irregularityLabel === 'short'
                              ? 'Short (<21d)'
                              : c.irregularityLabel === 'long'
                                ? 'Long (>35d)'
                                : '21–35d'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Symptoms bars preview */}
          <div className="mt-5">
            <h4 className="border-b border-[#f0dce4] pb-1 text-[10px] font-bold tracking-widest text-[#b83b67] uppercase">
              Symptom &amp; Severity Breakdown
            </h4>
            <p className="mt-2 text-xs text-[#3d1f2b]">
              Pain avg{' '}
              <span className="font-mono font-semibold">{summary.avgPain ?? '—'}/10</span> (peak{' '}
              <span className="font-mono">{summary.peakPain ?? '—'}</span>) · Fatigue avg{' '}
              <span className="font-mono font-semibold">{summary.avgFatigue ?? '—'}/10</span> (peak{' '}
              <span className="font-mono">{summary.peakFatigue ?? '—'}</span>)
            </p>
            <div className="mt-2.5 flex flex-col gap-1.5">
              {summary.allSymptoms.slice(0, 6).map((sym) => {
                const maxC = Math.max(summary.allSymptoms[0]?.count ?? 1, 1)
                return (
                  <div key={sym.name} className="flex items-center gap-2 text-xs">
                    <span className="w-28 shrink-0 truncate text-[#3d1f2b]">{sym.name}</span>
                    <div className="h-2 flex-1 rounded-sm bg-[#f2e2e8]">
                      <div
                        className="h-full rounded-sm bg-[#b83b67]"
                        style={{ width: `${Math.max(4, (sym.count / maxC) * 100)}%` }}
                      />
                    </div>
                    <span className="w-16 shrink-0 text-right font-mono text-[10px] text-[#6b4a57]">
                      {sym.count}d ({sym.percentage}%)
                    </span>
                  </div>
                )
              })}
              {summary.allSymptoms.length === 0 && (
                <p className="text-xs text-[#8f707d] italic">No symptoms tagged in this range.</p>
              )}
            </div>
          </div>

          {/* High-flare notes preview */}
          {summary.highFlareNotes.length > 0 && (
            <div className="mt-5">
              <h4 className="border-b border-[#f0dce4] pb-1 text-[10px] font-bold tracking-widest text-[#b83b67] uppercase">
                Notable High-Flare Notes (Pain ≥ 7)
              </h4>
              <div className="mt-2 flex flex-col gap-2">
                {summary.highFlareNotes.slice(0, 3).map((item) => (
                  <div key={item.date} className="rounded-lg bg-[#fdf1e6] px-3 py-2 text-xs">
                    <p className="font-mono text-[10px] font-semibold text-[#3d1f2b]">
                      {formatShortDate(item.date)} · Pain {item.pain}/10 · Fatigue {item.fatigue}/10
                    </p>
                    <p className="mt-0.5 text-[#5c3d49]">{item.note}</p>
                  </div>
                ))}
                {summary.highFlareNotes.length > 3 && (
                  <p className="text-[11px] text-[#8f707d]">
                    + {summary.highFlareNotes.length - 3} more flare notes included in PDF
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Questions preview */}
          <div className="mt-5">
            <h4 className="border-b border-[#f0dce4] pb-1 text-[10px] font-bold tracking-widest text-[#b83b67] uppercase">
              Questions for Clinician
            </h4>
            <ul className="mt-2 flex flex-col gap-1.5 text-xs text-[#3d1f2b]">
              {selectedQuestions.length > 0 ? (
                selectedQuestions.map((q) => (
                  <li key={q.id} className="flex items-start gap-2">
                    <span className="mt-1 inline-block h-2.5 w-2.5 shrink-0 border border-[#b83b67]" />
                    <span>{q.text}</span>
                  </li>
                ))
              ) : (
                <li className="text-[#8f707d] italic">Blank space for appointment notes.</li>
              )}
            </ul>
          </div>

          <p className="mt-6 border-t border-[#f0dce4] pt-3 text-[10px] text-[#8f707d]">
            {CLINICAL_DISCLAIMER}
          </p>
        </article>
      </section>
    </motion.div>
  )
}
