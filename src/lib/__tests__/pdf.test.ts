import { PDFDocument } from 'pdf-lib'
import { describe, expect, it } from 'vitest'
import { STARTER_DOCTOR_QUESTIONS } from '../../types/nula'
import { computePatternSummary } from '../analytics'
import { generatePcosDemoLogs } from '../demo'
import { generateDoctorBriefPdf, sanitizePdfText } from '../pdf'

function pdfHeaderString(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes.slice(0, 8))
}

describe('doctor brief PDF generator', () => {
  it('sanitizes emojis and curly punctuation to WinAnsi-safe text', () => {
    const cleaned = sanitizePdfText('“Rough day” — cramping badly 💗… rest & tea!')
    expect(cleaned).toBe('"Rough day" - cramping badly ... rest & tea!')
  })

  it('generates a valid multi-month PDF with long notes and unicode safely', async () => {
    const anchor = '2026-12-23'
    const logs = generatePcosDemoLogs(anchor)
    // Inject an extra-long Unicode note with emojis & long unbroken string to test wrapping & pagination
    const longNote =
      'Severe pelvic flare overnight 💔 — felt radiating ache down my lower back. '.repeat(28) +
      'ReferenceToken_' +
      'A'.repeat(90)
    const flare = logs.find((l) => l.pain >= 7)
    if (flare) {
      flare.note = longNote
    }

    const summary = computePatternSummary(logs, 180, anchor)
    const bytes = await generateDoctorBriefPdf({
      summary,
      patientName: 'Maya Lin',
      patientAgeOrDob: '28',
      questions: STARTER_DOCTOR_QUESTIONS,
    })

    expect(bytes.byteLength).toBeGreaterThan(2500)
    expect(pdfHeaderString(bytes)).toMatch(/^%PDF-/)
    // Reload saved bytes via pdf-lib to verify structure and multi-page overflow cleanly
    const parsed = await PDFDocument.load(bytes)
    expect(parsed.getPageCount()).toBeGreaterThanOrEqual(2)
  })

  it('generates a valid PDF even when zero logs exist', async () => {
    const summary = computePatternSummary([], 30, '2026-12-23')
    const bytes = await generateDoctorBriefPdf({
      summary,
      questions: [],
    })
    expect(bytes.byteLength).toBeGreaterThan(1000)
    expect(pdfHeaderString(bytes)).toMatch(/^%PDF-/)
  })
})
