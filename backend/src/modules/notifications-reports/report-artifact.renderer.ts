import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';

export type ReportFormat = 'pdf' | 'html' | 'json';

export interface PrintableReportArtifactPayload {
  report_id: string;
  format: ReportFormat;
  template_version: string;
  generated_at: string;
  period: {
    start: string;
    end: string;
  };
  non_diagnostic_disclaimer: string;
  provenance_summary: {
    self_reported_inputs_count: number;
    regional_environmental_observations_count: number;
    rule_generated_assessments_count: number;
    provider_recorded_follow_ups_count: number;
    clinically_confirmed_records_count: number;
    provenance_categories_present: string[];
  };
  sections: {
    self_reported_health_inputs: Array<{
      field_code: string;
      category: string;
      value: number | string | null;
      unit: string | null;
      observed_at: string;
      status: string;
      provenance: 'self_reported';
    }>;
    regional_environmental_observations: Array<{
      observation_type: string;
      location_area_id: string;
      value: number;
      unit: string;
      quality_status: string;
      observed_at: string;
      source_name: string;
      provenance: 'imported_regional_environmental';
    }>;
    rule_generated_preventive_indicators: Array<{
      use_case: string;
      rule_model_version: string;
      status: string;
      level: string | null;
      calculated_at: string | null;
      contributing_factors: unknown;
      limitations: string[];
      recommended_next_steps: unknown;
      provenance: 'generated_rule_indicator_non_diagnostic';
    }>;
    provider_recorded_follow_ups: Array<{
      action_type: string;
      structured_notes: unknown;
      recommended_follow_up_at: string | null;
      recorded_at: string;
      provenance: 'provider_recorded_follow_up';
    }>;
    clinically_confirmed_records: never[];
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function toSafePdfText(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function wrapText(text: string, maxCharsPerLine: number): string[] {
  const safe = toSafePdfText(text);
  if (!safe) {
    return [''];
  }
  const words = safe.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      current = word;
      continue;
    }
    if (current.length + 1 + word.length <= maxCharsPerLine) {
      current = `${current} ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines;
}

/**
 * Generates a printable multi-section PDF document (`%PDF-1.7`) with explicit
 * provenance labels and non-diagnostic framing (`FR-037`, `FR-038`).
 */
export async function renderPreventiveReportPdf(
  artifact: PrintableReportArtifactPayload,
): Promise<Buffer> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle('Albo Personal Preventive Health Summary');
  pdfDoc.setSubject('Non-diagnostic personal preventive health summary');
  pdfDoc.setCreator('Albo Core Backend');

  const regularFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 595.28; // A4 portrait points
  const pageHeight = 841.89;
  const marginX = 48;
  const topY = pageHeight - 52;
  const bottomY = 52;

  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let cursorY = topY;

  const ensureSpace = (neededPoints: number): void => {
    if (cursorY - neededPoints < bottomY) {
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      cursorY = topY;
    }
  };

  const drawHeading = (title: string, size = 13): void => {
    ensureSpace(size + 14);
    cursorY -= 6;
    page.drawText(toSafePdfText(title), {
      x: marginX,
      y: cursorY,
      size,
      font: boldFont,
      color: rgb(0.08, 0.2, 0.28),
    });
    cursorY -= size + 6;
  };

  const drawParagraph = (text: string, size = 9.5, bold = false): void => {
    const lines = wrapText(text, 88);
    const lineHeight = size + 4;
    for (const line of lines) {
      ensureSpace(lineHeight + 2);
      page.drawText(line, {
        x: marginX,
        y: cursorY,
        size,
        font: bold ? boldFont : regularFont,
        color: rgb(0.15, 0.17, 0.2),
      });
      cursorY -= lineHeight;
    }
  };

  drawHeading('ALBO PERSONAL PREVENTIVE HEALTH SUMMARY', 15);
  drawParagraph(`Report ID: ${artifact.report_id} | Template: ${artifact.template_version}`, 9);
  drawParagraph(
    `Covered Period: ${artifact.period.start} to ${artifact.period.end} | Generated: ${artifact.generated_at}`,
    9,
  );
  cursorY -= 4;

  drawHeading('Important Non-Diagnostic Notice', 11);
  drawParagraph(artifact.non_diagnostic_disclaimer, 9.5, true);
  cursorY -= 4;

  drawHeading('Provenance Summary', 12);
  drawParagraph(
    `Self-reported health inputs: ${artifact.provenance_summary.self_reported_inputs_count} | ` +
      `Regional environmental observations: ${artifact.provenance_summary.regional_environmental_observations_count} | ` +
      `Rule-generated preventive indicators: ${artifact.provenance_summary.rule_generated_assessments_count} | ` +
      `Provider-recorded follow-ups: ${artifact.provenance_summary.provider_recorded_follow_ups_count} | ` +
      `Clinically confirmed records: ${artifact.provenance_summary.clinically_confirmed_records_count}`,
  );

  drawHeading('1. Self-Reported Health Inputs (Provenance: Self-Reported)', 12);
  if (artifact.sections.self_reported_health_inputs.length === 0) {
    drawParagraph('No self-reported health inputs recorded in this period.');
  } else {
    for (const item of artifact.sections.self_reported_health_inputs) {
      const unitSuffix = item.unit ? ` ${item.unit}` : '';
      drawParagraph(
        `- ${item.field_code} (${item.category}): ${String(item.value ?? 'n/a')}${unitSuffix} | Observed: ${item.observed_at} | Status: ${item.status} [Self-reported, not clinically confirmed]`,
      );
    }
  }

  drawHeading('2. Regional Environmental Context (Provenance: Imported Regional Observation)', 12);
  if (artifact.sections.regional_environmental_observations.length === 0) {
    drawParagraph('No consented regional environmental observations included for this period.');
  } else {
    for (const obs of artifact.sections.regional_environmental_observations) {
      drawParagraph(
        `- ${obs.observation_type} (${obs.location_area_id}): ${obs.value} ${obs.unit} | Quality: ${obs.quality_status} | Source: ${obs.source_name} | Observed: ${obs.observed_at}`,
      );
    }
  }

  drawHeading(
    '3. Rule-Generated Preventive Indicators (Provenance: Non-Diagnostic Rule Engine)',
    12,
  );
  if (artifact.sections.rule_generated_preventive_indicators.length === 0) {
    drawParagraph('No rule-generated preventive indicators recorded in this period.');
  } else {
    for (const ind of artifact.sections.rule_generated_preventive_indicators) {
      drawParagraph(
        `- Use case: ${ind.use_case} (${ind.rule_model_version}) | Status: ${ind.status} | Indicator level: ${ind.level ?? 'unavailable'} | Calculated: ${ind.calculated_at ?? 'n/a'}`,
        9.5,
        true,
      );
      for (const lim of ind.limitations) {
        drawParagraph(`  Limitation: ${lim}`, 9);
      }
    }
  }

  drawHeading('4. Provider-Recorded Follow-Ups (Provenance: Provider-Recorded)', 12);
  if (artifact.sections.provider_recorded_follow_ups.length === 0) {
    drawParagraph('No provider-recorded follow-up notes in this period.');
  } else {
    for (const fu of artifact.sections.provider_recorded_follow_ups) {
      drawParagraph(
        `- Action: ${fu.action_type} | Recorded: ${fu.recorded_at} | Next follow-up: ${fu.recommended_follow_up_at ?? 'none scheduled'}`,
      );
    }
  }

  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes);
}

/**
 * Generates a self-contained printable HTML document with explicit provenance badges
 * and `@media print` styling (`FR-037`, `FR-038`).
 */
export function renderPreventiveReportHtml(artifact: PrintableReportArtifactPayload): string {
  const healthRows =
    artifact.sections.self_reported_health_inputs.length === 0
      ? '<p class="empty">No self-reported health inputs recorded in this period.</p>'
      : `<ul>${artifact.sections.self_reported_health_inputs
          .map(
            (h) =>
              `<li><strong>${escapeHtml(h.field_code)}</strong> (${escapeHtml(h.category)}): ${escapeHtml(String(h.value ?? 'n/a'))}${h.unit ? ` ${escapeHtml(h.unit)}` : ''} — <em>${escapeHtml(h.observed_at)}</em> <span class="badge">Self-reported</span></li>`,
          )
          .join('')}</ul>`;

  const envRows =
    artifact.sections.regional_environmental_observations.length === 0
      ? '<p class="empty">No consented regional environmental observations included for this period.</p>'
      : `<ul>${artifact.sections.regional_environmental_observations
          .map(
            (o) =>
              `<li><strong>${escapeHtml(o.observation_type)}</strong> (${escapeHtml(o.location_area_id)}): ${escapeHtml(String(o.value))} ${escapeHtml(o.unit)} — Source: ${escapeHtml(o.source_name)} (${escapeHtml(o.quality_status)}) <span class="badge">Imported regional observation</span></li>`,
          )
          .join('')}</ul>`;

  const indicatorRows =
    artifact.sections.rule_generated_preventive_indicators.length === 0
      ? '<p class="empty">No rule-generated preventive indicators recorded in this period.</p>'
      : `<ul>${artifact.sections.rule_generated_preventive_indicators
          .map(
            (r) =>
              `<li><strong>${escapeHtml(r.use_case)}</strong> (${escapeHtml(r.rule_model_version)}) — Status: ${escapeHtml(r.status)}, Level: <strong>${escapeHtml(r.level ?? 'unavailable')}</strong> <span class="badge">Rule-generated non-diagnostic indicator</span>${
                r.limitations.length > 0
                  ? `<ul>${r.limitations.map((l) => `<li>Limitation: ${escapeHtml(l)}</li>`).join('')}</ul>`
                  : ''
              }</li>`,
          )
          .join('')}</ul>`;

  const followUpRows =
    artifact.sections.provider_recorded_follow_ups.length === 0
      ? '<p class="empty">No provider-recorded follow-up notes in this period.</p>'
      : `<ul>${artifact.sections.provider_recorded_follow_ups
          .map(
            (f) =>
              `<li><strong>${escapeHtml(f.action_type)}</strong> — Recorded: ${escapeHtml(f.recorded_at)} <span class="badge">Provider-recorded</span></li>`,
          )
          .join('')}</ul>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Albo Personal Preventive Health Summary</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #1b2430; margin: 2rem auto; max-width: 820px; line-height: 1.5; }
    h1 { color: #0f3d56; margin-bottom: 0.25rem; font-size: 1.5rem; }
    h2 { color: #0f3d56; border-bottom: 1px solid #d5dee6; padding-bottom: 0.25rem; margin-top: 1.5rem; font-size: 1.1rem; }
    .meta { color: #4a5568; font-size: 0.875rem; }
    .disclaimer { background: #fff8e6; border-left: 4px solid #c77d0a; padding: 0.75rem 1rem; margin: 1rem 0; font-weight: 600; }
    .badge { display: inline-block; background: #edf2f7; color: #2d3748; border-radius: 4px; padding: 0.1rem 0.4rem; font-size: 0.75rem; margin-left: 0.35rem; }
    .empty { color: #64748b; font-style: italic; }
    @media print { body { margin: 0.5in; max-width: none; } }
  </style>
</head>
<body>
  <h1>Albo Personal Preventive Health Summary</h1>
  <div class="meta">Report ID: ${escapeHtml(artifact.report_id)} | Template: ${escapeHtml(artifact.template_version)}</div>
  <div class="meta">Period: ${escapeHtml(artifact.period.start)} to ${escapeHtml(artifact.period.end)} | Generated: ${escapeHtml(artifact.generated_at)}</div>
  <div class="disclaimer">${escapeHtml(artifact.non_diagnostic_disclaimer)}</div>
  <h2>1. Self-Reported Health Inputs</h2>
  ${healthRows}
  <h2>2. Regional Environmental Context</h2>
  ${envRows}
  <h2>3. Rule-Generated Preventive Indicators (Non-Diagnostic)</h2>
  ${indicatorRows}
  <h2>4. Provider-Recorded Follow-Ups</h2>
  ${followUpRows}
</body>
</html>`;
}
