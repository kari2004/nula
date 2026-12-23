import type { PDFFont, PDFPage, RGB } from 'pdf-lib'
import { CLINICAL_DISCLAIMER } from '../types/nula'
import type { DoctorQuestion, PatternSummary } from '../types/nula'
import { formatMediumDate, formatShortDate } from './dates'

export interface DoctorBriefPdfInput {
  summary: PatternSummary
  patientName?: string
  patientAgeOrDob?: string
  questions: DoctorQuestion[]
  generatedDate?: string
}

/**
 * Normalizes typography and strips characters outside WinAnsi so pdf-lib's
 * built-in fonts never throw when rendering user notes or emojis.
 */
export function sanitizePdfText(input: string): string {
  const normalized = input
    .replace(/[\u2018\u2019\u201A]/g, "'")
    .replace(/[\u201C\u201D\u201E]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u2022/g, '-')
    .replace(/\u00A0/g, ' ')
    .replace(/[\u2190-\u21FF]/g, '->')
    .replace(/\r\n|\r/g, '\n')

  // Keep printable ASCII + common Latin-1 accented letters supported by WinAnsi
  let clean = ''
  for (let i = 0; i < normalized.length; i++) {
    const code = normalized.charCodeAt(i)
    if (code === 10 || (code >= 32 && code <= 126) || (code >= 160 && code <= 255)) {
      clean += normalized[i]
    }
  }
  return clean.replace(/[ \t]{2,}/g, ' ').trim()
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const sanitized = sanitizePdfText(text)
  if (!sanitized) return []
  const paragraphs = sanitized.split('\n')
  const lines: string[] = []

  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean)
    if (words.length === 0) {
      lines.push('')
      continue
    }

    let current = ''
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
        current = candidate
        continue
      }

      if (current) {
        lines.push(current)
      }

      // Break unusually long single tokens (e.g., URLs) to keep strict margin clamping
      if (font.widthOfTextAtSize(word, size) > maxWidth) {
        let chunk = ''
        for (const ch of word) {
          if (font.widthOfTextAtSize(chunk + ch, size) <= maxWidth) {
            chunk += ch
          } else {
            if (chunk) lines.push(chunk)
            chunk = ch
          }
        }
        current = chunk
      } else {
        current = word
      }
    }

    if (current) lines.push(current)
  }

  return lines
}

function drawFooter(
  page: PDFPage,
  font: PDFFont,
  margin: number,
  width: number,
  pageNum: number,
  totalPages: number,
  muted: RGB,
  border: RGB,
): void {
  const lineY = 44
  page.drawLine({
    start: { x: margin, y: lineY },
    end: { x: width - margin, y: lineY },
    thickness: 0.6,
    color: border,
  })

  const disclaimerLines = wrapText(CLINICAL_DISCLAIMER, font, 7.2, width - margin * 2 - 58)
  let fy = 33
  for (const dl of disclaimerLines.slice(0, 2)) {
    page.drawText(dl, { x: margin, y: fy, size: 7.2, font, color: muted })
    fy -= 9.5
  }

  const pageLabel = `Page ${pageNum} of ${totalPages}`
  const lw = font.widthOfTextAtSize(pageLabel, 7.5)
  page.drawText(pageLabel, {
    x: width - margin - lw,
    y: 33,
    size: 7.5,
    font,
    color: muted,
  })
}

export async function generateDoctorBriefPdf(input: DoctorBriefPdfInput): Promise<Uint8Array> {
  // Dynamically imported to keep initial mobile load ultra-fast
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib')

  const doc = await PDFDocument.create()
  doc.setTitle('Nula Personal Cycle & Symptom Brief')
  doc.setAuthor('Nula (Local-First Patient Diary)')
  doc.setSubject(`${input.summary.rangeDays}-Day Cycle and Symptom Summary`)

  const fontRegular = await doc.embedFont(StandardFonts.Helvetica)
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold)
  const fontItalic = await doc.embedFont(StandardFonts.HelveticaOblique)

  // A4 dimensions (points)
  const PAGE_W = 595.28
  const PAGE_H = 841.89
  const MARGIN = 46
  const CONTENT_W = PAGE_W - MARGIN * 2
  const BOTTOM_SAFE_Y = 58

  // Print-friendly muted rose-plum palette on crisp white
  const ink = rgb(0.24, 0.12, 0.17) // #3D1F2B
  const body = rgb(0.42, 0.29, 0.34) // #6B4A57
  const muted = rgb(0.56, 0.44, 0.49)
  const rose = rgb(0.72, 0.23, 0.4) // #B83B67
  const roseSoft = rgb(0.98, 0.93, 0.95)
  const barBg = rgb(0.95, 0.89, 0.91)
  const border = rgb(0.9, 0.78, 0.83)
  const peach = rgb(0.84, 0.52, 0.26)
  const peachSoft = rgb(0.99, 0.94, 0.89)

  const pages: PDFPage[] = []
  let page = doc.addPage([PAGE_W, PAGE_H])
  pages.push(page)
  let y = PAGE_H - MARGIN

  const addNewPage = () => {
    page = doc.addPage([PAGE_W, PAGE_H])
    pages.push(page)
    y = PAGE_H - MARGIN
    page.drawText('Nula  |  Appointment Symptom Brief (continued)', {
      x: MARGIN,
      y,
      size: 8.5,
      font: fontRegular,
      color: muted,
    })
    y -= 10
    page.drawLine({
      start: { x: MARGIN, y },
      end: { x: PAGE_W - MARGIN, y },
      thickness: 0.6,
      color: border,
    })
    y -= 18
  }

  const ensureSpace = (needed: number) => {
    if (y - needed < BOTTOM_SAFE_Y) {
      addNewPage()
    }
  }

  const drawSectionHeading = (title: string) => {
    ensureSpace(34)
    page.drawText(sanitizePdfText(title).toUpperCase(), {
      x: MARGIN,
      y,
      size: 9.2,
      font: fontBold,
      color: rose,
    })
    y -= 5
    page.drawLine({
      start: { x: MARGIN, y },
      end: { x: PAGE_W - MARGIN, y },
      thickness: 0.8,
      color: border,
    })
    y -= 14
  }

  const { summary } = input
  const genDate = input.generatedDate ?? formatMediumDate(summary.endDate)

  // --- 1. Header Banner ---
  const headerHeight = input.patientName || input.patientAgeOrDob ? 78 : 64
  page.drawRectangle({
    x: MARGIN,
    y: y - headerHeight,
    width: CONTENT_W,
    height: headerHeight,
    color: roseSoft,
    borderColor: border,
    borderWidth: 0.8,
  })

  page.drawText('NULA', {
    x: MARGIN + 16,
    y: y - 22,
    size: 9,
    font: fontBold,
    color: rose,
  })
  page.drawText('Patient Symptom & Cycle Brief', {
    x: MARGIN + 16,
    y: y - 40,
    size: 17,
    font: fontBold,
    color: ink,
  })

  const rangeText = sanitizePdfText(
    `${formatMediumDate(summary.startDate)} - ${formatMediumDate(summary.endDate)} (${summary.rangeDays} days)`,
  )
  page.drawText(rangeText, {
    x: MARGIN + 16,
    y: y - 55,
    size: 8.8,
    font: fontRegular,
    color: body,
  })

  if (input.patientName || input.patientAgeOrDob) {
    const parts: string[] = []
    if (input.patientName?.trim()) parts.push(`Patient: ${sanitizePdfText(input.patientName)}`)
    if (input.patientAgeOrDob?.trim()) {
      parts.push(`Age / DOB: ${sanitizePdfText(input.patientAgeOrDob)}`)
    }
    page.drawText(parts.join('   |   '), {
      x: MARGIN + 16,
      y: y - 69,
      size: 8.8,
      font: fontBold,
      color: ink,
    })
  }

  const rightMeta = [
    `Generated: ${sanitizePdfText(genDate)}`,
    `Days logged: ${summary.loggedDays} / ${summary.rangeDays}`,
  ]
  rightMeta.forEach((line, idx) => {
    const lw = fontRegular.widthOfTextAtSize(line, 8.2)
    page.drawText(line, {
      x: PAGE_W - MARGIN - 16 - lw,
      y: y - 24 - idx * 13,
      size: 8.2,
      font: fontRegular,
      color: body,
    })
  })

  y -= headerHeight + 22

  // --- 2. Cycle Irregularity Summary ---
  drawSectionHeading('Cycle Irregularity Summary')

  const statBoxGap = 8
  const statBoxW = (CONTENT_W - statBoxGap * 3) / 4
  const statBoxH = 44
  const stats = [
    { label: 'CYCLES TRACKED', value: `${summary.cycleCount}` },
    {
      label: 'AVG CYCLE GAP',
      value: summary.averageGap !== null ? `${summary.averageGap} d` : 'N/A',
    },
    {
      label: 'MIN / MAX GAP',
      value:
        summary.shortestGap !== null && summary.longestGap !== null
          ? `${summary.shortestGap}-${summary.longestGap} d`
          : 'N/A',
    },
    {
      label: 'HIGH-PAIN (>=7)',
      value: `${summary.highPainDays} d`,
    },
  ]

  ensureSpace(statBoxH + 16)
  stats.forEach((stat, idx) => {
    const bx = MARGIN + idx * (statBoxW + statBoxGap)
    page.drawRectangle({
      x: bx,
      y: y - statBoxH,
      width: statBoxW,
      height: statBoxH,
      color: rgb(1, 1, 1),
      borderColor: border,
      borderWidth: 0.7,
    })
    page.drawText(stat.label, {
      x: bx + 9,
      y: y - 15,
      size: 6.8,
      font: fontBold,
      color: muted,
    })
    page.drawText(stat.value, {
      x: bx + 9,
      y: y - 34,
      size: 13.5,
      font: fontBold,
      color: ink,
    })
  })
  y -= statBoxH + 14

  if (summary.cycles.length === 0) {
    ensureSpace(18)
    page.drawText('No cycle starts were recorded in this reporting window.', {
      x: MARGIN,
      y,
      size: 9,
      font: fontItalic,
      color: muted,
    })
    y -= 20
  } else {
    // Table header
    ensureSpace(24)
    const cols = [MARGIN + 8, MARGIN + 135, MARGIN + 235, MARGIN + 335, MARGIN + 415]
    page.drawRectangle({
      x: MARGIN,
      y: y - 18,
      width: CONTENT_W,
      height: 18,
      color: roseSoft,
    })
    const headers = ['Cycle Start', 'Gap Length', 'Bleed Days', 'Pattern Flag', 'Source']
    headers.forEach((h, i) => {
      page.drawText(h, { x: cols[i], y: y - 12.5, size: 7.8, font: fontBold, color: ink })
    })
    y -= 20

    for (const c of summary.cycles) {
      ensureSpace(19)
      const flagText =
        c.irregularityLabel === 'ongoing'
          ? 'Current'
          : c.irregularityLabel === 'short'
            ? 'Short (<21d)'
            : c.irregularityLabel === 'long'
              ? 'Long (>35d)'
              : '21-35d'

      if (c.isIrregular) {
        page.drawRectangle({
          x: MARGIN,
          y: y - 16,
          width: CONTENT_W,
          height: 16,
          color: peachSoft,
        })
      }

      page.drawText(sanitizePdfText(formatMediumDate(c.startDate)), {
        x: cols[0],
        y: y - 11.5,
        size: 8.5,
        font: fontRegular,
        color: ink,
      })
      page.drawText(c.gapDays !== null ? `${c.gapDays} days` : 'Ongoing', {
        x: cols[1],
        y: y - 11.5,
        size: 8.5,
        font: fontRegular,
        color: c.isIrregular ? ink : body,
      })
      page.drawText(`${c.bleedDays} days`, {
        x: cols[2],
        y: y - 11.5,
        size: 8.5,
        font: fontRegular,
        color: body,
      })
      page.drawText(flagText, {
        x: cols[3],
        y: y - 11.5,
        size: 8.2,
        font: c.isIrregular ? fontBold : fontRegular,
        color: c.isIrregular ? peach : body,
      })
      page.drawText(c.source === 'manual' ? 'Manual' : 'Auto', {
        x: cols[4],
        y: y - 11.5,
        size: 8.2,
        font: fontRegular,
        color: muted,
      })

      page.drawLine({
        start: { x: MARGIN, y: y - 16 },
        end: { x: PAGE_W - MARGIN, y: y - 16 },
        thickness: 0.4,
        color: border,
      })
      y -= 17
    }
    y -= 14
  }

  // --- 3. Symptom & Severity Breakdown ---
  drawSectionHeading('Symptom & Severity Breakdown')

  ensureSpace(22)
  const painLine =
    summary.avgPain !== null
      ? `Pain / Cramps: Avg ${summary.avgPain}/10  |  Peak ${summary.peakPain}/10  |  High-pain days (>=7): ${summary.highPainDays}`
      : 'Pain / Cramps: No entries logged'
  const fatigueLine =
    summary.avgFatigue !== null
      ? `Fatigue: Avg ${summary.avgFatigue}/10  |  Peak ${summary.peakFatigue}/10`
      : 'Fatigue: No entries logged'

  page.drawText(sanitizePdfText(painLine), {
    x: MARGIN,
    y,
    size: 8.8,
    font: fontBold,
    color: ink,
  })
  y -= 13
  page.drawText(sanitizePdfText(fatigueLine), {
    x: MARGIN,
    y,
    size: 8.6,
    font: fontRegular,
    color: body,
  })
  y -= 16

  const chartSymptoms = summary.allSymptoms.slice(0, 8)
  if (chartSymptoms.length === 0) {
    ensureSpace(16)
    page.drawText('No symptoms tagged during this period.', {
      x: MARGIN,
      y,
      size: 8.8,
      font: fontItalic,
      color: muted,
    })
    y -= 16
  } else {
    const maxCount = Math.max(...chartSymptoms.map((s) => s.count), 1)
    const labelW = 148
    const countW = 72
    const barMaxW = CONTENT_W - labelW - countW - 16

    for (const sym of chartSymptoms) {
      ensureSpace(18)
      const label = sanitizePdfText(sym.name).slice(0, 26)
      page.drawText(label, { x: MARGIN, y: y - 8, size: 8.5, font: fontRegular, color: ink })

      const bx = MARGIN + labelW
      const bw = Math.max(4, (sym.count / maxCount) * barMaxW)
      page.drawRectangle({
        x: bx,
        y: y - 9.5,
        width: barMaxW,
        height: 8.5,
        color: barBg,
      })
      page.drawRectangle({
        x: bx,
        y: y - 9.5,
        width: bw,
        height: 8.5,
        color: rose,
      })

      const rightText = `${sym.count}d (${sym.percentage}%)`
      page.drawText(rightText, {
        x: bx + barMaxW + 10,
        y: y - 8,
        size: 8,
        font: fontRegular,
        color: body,
      })
      y -= 16
    }
    y -= 6
  }

  if (summary.preBleedSymptoms.length > 0 && summary.preBleedDaysAnalyzed > 0) {
    ensureSpace(26)
    const pbText = summary.preBleedSymptoms
      .slice(0, 4)
      .map((s) => `${s.name} (${s.percentage}%)`)
      .join(', ')
    const lines = wrapText(
      `Pre-bleed window (-7 to -1 days before start, ${summary.preBleedDaysAnalyzed} logged days): ${pbText}`,
      fontItalic,
      8.2,
      CONTENT_W,
    )
    for (const line of lines) {
      ensureSpace(12)
      page.drawText(line, { x: MARGIN, y, size: 8.2, font: fontItalic, color: body })
      y -= 11.5
    }
    y -= 10
  }

  // --- 4. Supplements / Meds & Notable High-Flare Notes ---
  drawSectionHeading('Medications / Supplements & High-Flare Notes')

  if (summary.supplementCounts.length === 0) {
    ensureSpace(16)
    page.drawText('Supplements / Medications: None recorded in this range.', {
      x: MARGIN,
      y,
      size: 8.6,
      font: fontItalic,
      color: muted,
    })
    y -= 16
  } else {
    const suppLine = summary.supplementCounts
      .map((s) => `${s.name} (${s.count}d)`)
      .join('  |  ')
    const suppLines = wrapText(`Logged: ${suppLine}`, fontRegular, 8.6, CONTENT_W)
    for (const line of suppLines) {
      ensureSpace(13)
      page.drawText(line, { x: MARGIN, y, size: 8.6, font: fontRegular, color: ink })
      y -= 12.5
    }
    y -= 10
  }

  if (summary.highFlareNotes.length === 0) {
    ensureSpace(16)
    page.drawText('Notable high-pain flare notes (pain >= 7/10): None recorded.', {
      x: MARGIN,
      y,
      size: 8.6,
      font: fontItalic,
      color: muted,
    })
    y -= 16
  } else {
    for (const item of summary.highFlareNotes) {
      const noteLines = wrapText(item.note, fontRegular, 8.4, CONTENT_W - 22)
      const blockH = 18 + noteLines.length * 11.5 + 8
      ensureSpace(Math.min(blockH, 120))

      const meta = sanitizePdfText(
        `${formatShortDate(item.date)}  |  Pain ${item.pain}/10  |  Fatigue ${item.fatigue}/10  |  Flow: ${item.flow}`,
      )
      page.drawRectangle({
        x: MARGIN,
        y: y - 14,
        width: CONTENT_W,
        height: 15,
        color: peachSoft,
      })
      page.drawText(meta, {
        x: MARGIN + 8,
        y: y - 10,
        size: 8.1,
        font: fontBold,
        color: ink,
      })
      y -= 24

      for (const nl of noteLines) {
        ensureSpace(14)
        page.drawText(nl, {
          x: MARGIN + 10,
          y,
          size: 8.4,
          font: fontRegular,
          color: body,
        })
        y -= 11.5
      }
      y -= 8
    }
  }

  // --- 5. Patient Questions for Clinician ---
  const activeQuestions = input.questions.filter((q) => q.checked && q.text.trim().length > 0)
  y -= 4
  drawSectionHeading('Patient Questions for Clinician')

  if (activeQuestions.length === 0) {
    ensureSpace(36)
    page.drawRectangle({
      x: MARGIN,
      y: y - 34,
      width: CONTENT_W,
      height: 34,
      color: rgb(1, 1, 1),
      borderColor: border,
      borderWidth: 0.7,
    })
    page.drawText('Space for notes during your appointment.', {
      x: MARGIN + 10,
      y: y - 20,
      size: 8.5,
      font: fontItalic,
      color: muted,
    })
    y -= 42
  } else {
    for (const q of activeQuestions) {
      const qLines = wrapText(q.text, fontRegular, 8.8, CONTENT_W - 30)
      const needed = Math.max(18, qLines.length * 12 + 8)
      ensureSpace(needed)

      // Crisp checkbox square
      page.drawRectangle({
        x: MARGIN + 4,
        y: y - 8,
        width: 8,
        height: 8,
        borderColor: rose,
        borderWidth: 0.9,
      })

      let qy = y - 7
      for (const ql of qLines) {
        page.drawText(ql, { x: MARGIN + 18, y: qy, size: 8.8, font: fontRegular, color: ink })
        qy -= 12
      }
      y = qy - 4
    }
  }

  // --- 6. Footer disclaimer on every page ---
  const totalPages = pages.length
  pages.forEach((p, idx) => {
    drawFooter(p, fontRegular, MARGIN, PAGE_W, idx + 1, totalPages, muted, border)
  })

  return doc.save()
}
