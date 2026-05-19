import { jsPDF } from "jspdf";
import {
  createTranslator,
  readStoredLocale,
  type AppLocale,
  type TranslationKey,
} from "../app/i18n/translations";
import {
  formatResponseDuration,
  getAgentPerformanceRows,
  getMonthlyReportSnapshot,
  getPdfChannelCards,
  getPdfPeakHoursHeatmap,
  getPdfQualificationFunnel,
  type ReportFilters,
} from "./reportPanelData";

const DARK: [number, number, number] = [11, 18, 11];
const LIME: [number, number, number] = [212, 225, 87];
const WHITE: [number, number, number] = [255, 255, 255];
const CHARCOAL: [number, number, number] = [32, 36, 30];
const GRAY: [number, number, number] = [118, 118, 112];
const BAR_LIME: [number, number, number] = [201, 214, 60];
const BAR_GRAY: [number, number, number] = [156, 163, 175];
const GREEN: [number, number, number] = [46, 125, 50];
const RED: [number, number, number] = [198, 40, 40];
const HEAT_LOW: [number, number, number] = [232, 245, 180];
const HEAT_MID: [number, number, number] = [210, 228, 95];

function fmtTrendPdf(label: string): string {
  return label.replace(/vs last period/gi, "vs prev. period");
}

function nf(n: number): string {
  return n.toLocaleString("en-US");
}

const TABLE_BORDER: [number, number, number] = [216, 216, 212];
const ROW_ALT: [number, number, number] = [249, 249, 247];
const FOOTER_ROW: [number, number, number] = [237, 240, 232];

/** Left offset of each column (widths must sum to table inner width). */
function columnLefts(start: number, widths: number[]): number[] {
  const xs: number[] = [];
  let x = start;
  for (const w of widths) {
    xs.push(x);
    x += w;
  }
  return xs;
}

function pdfCell(
  doc: jsPDF,
  text: string,
  left: number,
  width: number,
  yBaseline: number,
  align: "left" | "center" | "right",
  fontSize: number,
  rgb: [number, number, number] = CHARCOAL
): void {
  doc.setFontSize(fontSize);
  doc.setTextColor(rgb[0], rgb[1], rgb[2]);
  const pad = 2;
  const content = text.trim() || "—";
  if (align === "left") {
    const maxW = Math.max(4, width - pad * 2);
    const chunk = doc.splitTextToSize(content, maxW);
    doc.text(chunk[0] ?? content, left + pad, yBaseline);
  } else if (align === "center") {
    doc.text(content, left + width / 2, yBaseline, { align: "center" as unknown as undefined });
  } else {
    doc.text(content, left + width - pad, yBaseline, { align: "right" as unknown as undefined });
  }
}

/** Two-page Vitas monthly summary — matches dashboard export template. */
export function downloadVitasMonthlySummaryPdf(filters: ReportFilters, locale?: AppLocale): void {
  const lang = locale ?? readStoredLocale();
  const t = createTranslator(lang);
  const report = getMonthlyReportSnapshot(filters);
  const { rows: agentRows } = getAgentPerformanceRows(filters);
  const channelCards = getPdfChannelCards(filters);
  const heatmap = getPdfPeakHoursHeatmap(filters);
  const funnelRows = getPdfQualificationFunnel(filters);

  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 14;

  const periodShort = `${report.start.toLocaleDateString("en-US", { month: "short", day: "numeric" })} – ${report.end.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`;
  const generated = new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

  // ─── Page 1 ───
  doc.setFillColor(...DARK);
  doc.rect(0, 0, pageW, 24, "F");
  doc.setFillColor(...LIME);
  doc.rect(margin, 6, 8, 8, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(26, 31, 18);
  doc.text("V", margin + 2.4, 11.5);
  doc.setFontSize(14);
  doc.setTextColor(...WHITE);
  doc.text("VITAS", margin + 11, 12.6);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(210, 210, 208);
  const meta = [
    t("export.pdf.monthlyTitle"),
    `${lang === "ar" ? "الفترة" : "Period"}: ${periodShort}`,
    `${lang === "ar" ? "تاريخ الإنشاء" : "Generated"}: ${generated} · ${report.filterChips}`,
  ];
  meta.forEach((ln, i) => doc.text(ln, pageW - margin, 8 + i * 4.2, { align: "right" }));

  let y = 30;
  doc.setTextColor(...CHARCOAL);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.text(t("export.pdf.executiveSummary"), margin, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...GRAY);
  doc.text("Auto-compiled · Qualified · Accepted · Response Times", pageW - margin, y, { align: "right" });
  y += 5;
  doc.setDrawColor(...BAR_LIME);
  doc.setLineWidth(0.5);
  doc.line(margin, y, pageW - margin, y);
  y += 9;

  const kpiW = (pageW - 2 * margin - 9) / 4;
  const kpiH = 28;
  const kpis = [
    {
      t: "TOTAL CONVERSATIONS",
      v: nf(report.kpi.totalConversations),
      tr: fmtTrendPdf(report.kpi.totalTrend.label),
      ok: report.kpi.totalTrend.up === report.kpi.totalTrend.positiveIsGood,
    },
    {
      t: "QUALIFIED LEADS",
      v: nf(report.kpi.qualifiedLeads),
      tr: fmtTrendPdf(report.kpi.qualifiedTrend.label),
      ok: report.kpi.qualifiedTrend.up === report.kpi.qualifiedTrend.positiveIsGood,
    },
    {
      t: "ACCEPTED LOANS",
      v: nf(report.kpi.acceptedLoans),
      tr: fmtTrendPdf(report.kpi.acceptedTrend.label),
      ok: report.kpi.acceptedTrend.up === report.kpi.acceptedTrend.positiveIsGood,
    },
    {
      t: "AVG. RESPONSE TIME",
      v: report.kpi.avgResponseLabel,
      tr: fmtTrendPdf(report.kpi.responseTrend.label),
      ok: report.kpi.responseTrend.up !== report.kpi.responseTrend.positiveIsGood,
    },
  ];
  for (let i = 0; i < 4; i++) {
    const x = margin + i * (kpiW + 3);
    doc.setDrawColor(226, 226, 222);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(x, y, kpiW, kpiH, 2, 2, "FD");
    doc.setFillColor(...BAR_LIME);
    doc.rect(x, y, 1.4, kpiH, "F");
    const k = kpis[i];
    if (!k) continue;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.2);
    doc.setTextColor(...GRAY);
    doc.text(k.t, x + 4, y + 7);
    doc.setFontSize(13);
    doc.setTextColor(...CHARCOAL);
    doc.text(k.v, x + 4, y + 16);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(k.ok ? GREEN[0]! : RED[0]!, k.ok ? GREEN[1]! : RED[1]!, k.ok ? GREEN[2]! : RED[2]!);
    doc.text(k.tr, x + 4, y + 23);
  }
  y += kpiH + 11;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...CHARCOAL);
  doc.text(t("export.pdf.conversationVolume"), margin, y);
  y += 7;

  const chartH = 54;
  const gap = 5;
  const chartW = (pageW - 2 * margin - gap) / 2;
  const cx = margin;
  const cx2 = margin + chartW + gap;
  doc.setDrawColor(228, 228, 224);
  doc.setFillColor(252, 252, 250);
  doc.roundedRect(cx, y, chartW, chartH, 2, 2, "FD");
  doc.roundedRect(cx2, y, chartW, chartH, 2, 2, "FD");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(...GRAY);
  doc.text("Monthly volume — Qualified vs Not Qualified", cx + 3, y + 5.5);
  doc.text("Conversion rate (qualified share of assessments)", cx2 + 3, y + 5.5);

  const bars = report.conversationBars;
  const nB = Math.max(1, bars.length);
  const plotL = cx + 5;
  const plotR = cx + chartW - 5;
  const plotBase = y + chartH - 13;
  const plotTop = y + 11;
  const maxB = Math.max(1, ...bars.map((b) => b.qualified + b.notQualified));
  const gw = (plotR - plotL) / nB;
  const bw = Math.min(3.8, gw * 0.3);
  bars.forEach((b, i) => {
    const x0 = plotL + i * gw + gw * 0.2;
    const hq = (b.qualified / maxB) * (plotBase - plotTop);
    const hn = (b.notQualified / maxB) * (plotBase - plotTop);
    doc.setFillColor(...BAR_LIME);
    doc.rect(x0, plotBase - hq, bw, Math.max(0.3, hq), "F");
    doc.setFillColor(...BAR_GRAY);
    doc.rect(x0 + bw + 0.8, plotBase - hn, bw, Math.max(0.3, hn), "F");
    doc.setFontSize(5.5);
    doc.setTextColor(...GRAY);
    doc.text(b.label, x0 + bw, plotBase + 3.5, { align: "center" as unknown as undefined });
  });

  const pts = report.conversionLine;
  const nP = Math.max(1, pts.length);
  const lineL = cx2 + 7;
  const lineR = cx2 + chartW - 14;
  const lineBase = y + chartH - 16;
  const lineTop = y + 12;
  const xs = pts.map((_, i) => (nP <= 1 ? (lineL + lineR) / 2 : lineL + (i / (nP - 1)) * (lineR - lineL)));
  const ys = pts.map((p) => lineBase - (p.pct / 100) * (lineBase - lineTop));
  doc.setDrawColor(...BAR_LIME);
  doc.setLineWidth(0.75);
  for (let i = 0; i < nP - 1; i++) {
    doc.line(xs[i]!, ys[i]!, xs[i + 1]!, ys[i + 1]!);
  }
  pts.forEach((p, i) => {
    const px = xs[i]!;
    const py = ys[i]!;
    doc.setFillColor(...WHITE);
    doc.circle(px, py, 1.5, "F");
    doc.setDrawColor(...BAR_LIME);
    doc.setLineWidth(0.45);
    doc.circle(px, py, 1.5, "S");
    doc.setFont(i === nP - 1 ? "helvetica" : "helvetica", i === nP - 1 ? "bold" : "normal");
    doc.setFontSize(i === nP - 1 ? 8 : 6.5);
    doc.setTextColor(...CHARCOAL);
    doc.text(`${p.pct}%`, px, lineBase + 5 + (i === nP - 1 ? 1 : 0), { align: "center" as unknown as undefined });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(5.5);
    doc.setTextColor(...GRAY);
    doc.text(p.label, px, lineBase + 10, { align: "center" as unknown as undefined });
  });

  y += chartH + 9;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...CHARCOAL);
  doc.text(t("export.pdf.agentSummary"), margin, y);
  y += 6;

  const tblL = margin;
  const tblW = pageW - 2 * margin;
  const agentW = [56, 22, 22, 22, 34, 26];
  const agentX = columnLefts(tblL, agentW);
  const hdrH = 8.5;
  const rowH = 6.8;
  const tblTop = y;

  doc.setFillColor(...DARK);
  doc.rect(tblL, tblTop, tblW, hdrH, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  const agentHdr = ["Agent name", "Conv.", "Res.", "Esc.", "Avg. resp.", "Qual. %"];
  const agentHdrAlign: Array<"left" | "center" | "right"> = ["left", "right", "right", "right", "center", "right"];
  agentHdr.forEach((h, i) =>
    pdfCell(doc, h, agentX[i]!, agentW[i]!, tblTop + 5.8, agentHdrAlign[i]!, 7, LIME)
  );
  y = tblTop + hdrH;
  doc.setDrawColor(...TABLE_BORDER);
  doc.setLineWidth(0.15);
  doc.line(tblL, y, tblL + tblW, y);

  doc.setDrawColor(...TABLE_BORDER);
  doc.setLineWidth(0.1);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...CHARCOAL);

  if (agentRows.length === 0) {
    doc.setFillColor(...WHITE);
    doc.rect(tblL, y, tblW, rowH + 1, "F");
    doc.line(tblL, y + rowH + 1, tblL + tblW, y + rowH + 1);
    pdfCell(doc, "No agent assignments in range for selected filters.", tblL, tblW, y + 4.8, "left", 8, GRAY);
    y += rowH + 1;
  } else {
    agentRows.forEach((r, ri) => {
      if (ri % 2 === 1) {
        doc.setFillColor(...ROW_ALT);
        doc.rect(tblL, y, tblW, rowH, "F");
      }
      const rowCells = [
        r.agent,
        String(r.conversations),
        String(r.resolved),
        String(r.escalated),
        r.avgResponseLabel,
        `${r.qualificationRatePct}%`,
      ];
      const rowAlign: Array<"left" | "center" | "right"> = ["left", "right", "right", "right", "center", "right"];
      rowCells.forEach((cell, i) => pdfCell(doc, cell, agentX[i]!, agentW[i]!, y + 4.9, rowAlign[i]!, 8));
      doc.line(tblL, y + rowH, tblL + tblW, y + rowH);
      y += rowH;
    });

    const sumC = agentRows.reduce((a, r) => a + r.conversations, 0);
    const sumR = agentRows.reduce((a, r) => a + r.resolved, 0);
    const sumE = agentRows.reduce((a, r) => a + r.escalated, 0);
    const wMin = sumC > 0 ? agentRows.reduce((a, r) => a + r.avgResponseMin * r.conversations, 0) / sumC : 0;
    const wQ =
      sumC > 0 ? Math.round(agentRows.reduce((a, r) => a + r.qualificationRatePct * r.conversations, 0) / sumC) : 0;

    doc.setFillColor(...FOOTER_ROW);
    doc.rect(tblL, y, tblW, rowH, "F");
    doc.setLineWidth(0.25);
    doc.line(tblL, y, tblL + tblW, y);
    doc.setLineWidth(0.1);
    doc.setFont("helvetica", "bold");
    const footCells = [
      "Total / avg.",
      String(sumC),
      String(sumR),
      String(sumE),
      formatResponseDuration(wMin),
      `${wQ}%`,
    ];
    const footAlign: Array<"left" | "center" | "right"> = ["left", "right", "right", "right", "center", "right"];
    footCells.forEach((cell, i) => pdfCell(doc, cell, agentX[i]!, agentW[i]!, y + 4.9, footAlign[i]!, 8));
    doc.line(tblL, y + rowH, tblL + tblW, y + rowH);
    y += rowH;
  }

  doc.setDrawColor(...TABLE_BORDER);
  doc.setLineWidth(0.2);
  doc.rect(tblL, tblTop, tblW, y - tblTop, "S");

  y += 8;

  doc.setFillColor(...DARK);
  doc.rect(0, pageH - 11, pageW, 11, "F");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(180, 180, 176);
  doc.text("Confidential — Vitas Dashboard · Kapita Tech", margin, pageH - 4);
  doc.setTextColor(...LIME);
  doc.text("Page 1 / 2", pageW - margin, pageH - 4, { align: "right" });

  // ─── Page 2 ───
  doc.addPage();
  doc.setFillColor(...DARK);
  doc.rect(0, 0, pageW, 11, "F");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...WHITE);
  doc.text(`Vitas · ${t("export.pdf.monthlyTitle")} · ${periodShort}`, margin, 7);
  doc.setTextColor(...LIME);
  doc.text("Page 2 / 2", pageW - margin, 7, { align: "right" });

  y = 16;
  doc.setTextColor(...CHARCOAL);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("CHANNEL BREAKDOWN", margin, y);
  y += 7;

  const cardW = (pageW - 2 * margin - 8) / 3;
  const cardH = 34;
  channelCards.forEach((ch, i) => {
    const x = margin + i * (cardW + 4);
    doc.setDrawColor(224, 224, 220);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(x, y, cardW, cardH, 2, 2, "FD");
    doc.setFillColor(...ch.dotRgb);
    doc.circle(x + 5, y + 6, 1.4, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(...CHARCOAL);
    doc.text(ch.channel, x + 9, y + 7);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...GRAY);
    let ly = y + 13;
    doc.text(`Conversations: ${nf(ch.conversations)}`, x + 4, ly);
    ly += 5;
    doc.text(`Qualified: ${nf(ch.qualified)}`, x + 4, ly);
    ly += 5;
    doc.setFont("helvetica", "bold");
    doc.text(`Conversion rate: ${ch.qualRatePct}%`, x + 4, ly);
    doc.setFont("helvetica", "normal");
    ly += 5;
    doc.text(`Avg. response: ${ch.avgResponseLabel}`, x + 4, ly);
  });
  y += cardH + 10;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...CHARCOAL);
  doc.text("PEAK HOURS (MESSAGES BY HOUR & DAY)", margin, y);
  y += 6;

  const dayLabels = ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"];
  const slotLabels = ["9am", "12pm", "3pm", "6pm"];
  const cellW = 10;
  const cellH = 8;
  const hx0 = margin + 14;
  doc.setFontSize(6.5);
  doc.setTextColor(...GRAY);
  dayLabels.forEach((d, i) => doc.text(d, hx0 + i * cellW + cellW / 2, y, { align: "center" as unknown as undefined }));
  y += 4;
  for (let r = 0; r < 4; r++) {
    doc.setTextColor(...GRAY);
    doc.text(slotLabels[r] ?? "", margin, y + cellH / 2 + r * cellH);
    for (let c = 0; c < 7; c++) {
      const v = heatmap.grid[r]![c] ?? 0;
      const t = v / heatmap.max;
      let R = HEAT_LOW[0]!,
        G = HEAT_LOW[1]!,
        B = HEAT_LOW[2]!;
      if (t > 0.66) {
        R = BAR_LIME[0]!;
        G = BAR_LIME[1]!;
        B = BAR_LIME[2]!;
      } else if (t > 0.33) {
        R = HEAT_MID[0]!;
        G = HEAT_MID[1]!;
        B = HEAT_MID[2]!;
      }
      doc.setFillColor(R, G, B);
      doc.roundedRect(hx0 + c * cellW, y + r * cellH, cellW - 0.8, cellH - 0.8, 1, 1, "F");
    }
  }
  y += 4 * cellH + 5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.5);
  doc.setTextColor(...GRAY);
  doc.setFillColor(...HEAT_LOW);
  doc.rect(margin, y - 2, 4, 3, "F");
  doc.text("Low", margin + 6, y);
  doc.setFillColor(...HEAT_MID);
  doc.rect(margin + 22, y - 2, 4, 3, "F");
  doc.text("Medium", margin + 28, y);
  doc.setFillColor(...BAR_LIME);
  doc.rect(margin + 52, y - 2, 4, 3, "F");
  doc.text("High", margin + 58, y);
  y += 10;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...CHARCOAL);
  doc.text("LEAD QUALIFICATION BREAKDOWN", margin, y);
  y += 7;

  const tableLeft = margin;
  const tableInnerW = pageW - 2 * margin;
  const funW = [54, 26, 26, 26, 28, 22];
  const funX = columnLefts(tableLeft, funW);
  const funTblTop = y;

  doc.setFillColor(...DARK);
  doc.rect(tableLeft, funTblTop, tableInnerW, hdrH, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.5);
  const funHdr = ["Qualification stage", "WhatsApp", "Facebook", "Instagram", "Total", "% of total"];
  const funHdrAlign: Array<"left" | "center" | "right"> = ["left", "right", "right", "right", "right", "right"];
  funHdr.forEach((h, i) =>
    pdfCell(doc, h, funX[i]!, funW[i]!, funTblTop + 5.6, funHdrAlign[i]!, 6.5, LIME)
  );
  y = funTblTop + hdrH;
  doc.setDrawColor(...TABLE_BORDER);
  doc.setLineWidth(0.15);
  doc.line(tableLeft, y, tableLeft + tableInnerW, y);

  doc.setDrawColor(...TABLE_BORDER);
  doc.setLineWidth(0.1);
  doc.setFont("helvetica", "normal");
  funnelRows.forEach((row, ri) => {
    if (ri % 2 === 1) {
      doc.setFillColor(...ROW_ALT);
      doc.rect(tableLeft, y, tableInnerW, rowH, "F");
    }
    const cells = [
      row.stage,
      nf(row.whatsapp),
      nf(row.facebook),
      nf(row.instagram),
      nf(row.total),
      row.pctDisplay,
    ];
    cells.forEach((cell, i) => pdfCell(doc, cell, funX[i]!, funW[i]!, y + 4.9, funHdrAlign[i]!, 8));
    doc.line(tableLeft, y + rowH, tableLeft + tableInnerW, y + rowH);
    y += rowH;
  });

  doc.setDrawColor(...TABLE_BORDER);
  doc.setLineWidth(0.2);
  doc.rect(tableLeft, funTblTop, tableInnerW, y - funTblTop, "S");

  y += 6;

  doc.setFillColor(...DARK);
  doc.rect(0, pageH - 11, pageW, 11, "F");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(180, 180, 176);
  doc.text(`Confidential — Vitas Dashboard · Kapita Tech · Generated ${generated}`, margin, pageH - 4);
  doc.setTextColor(...LIME);
  doc.text("Page 2 / 2", pageW - margin, pageH - 4, { align: "right" });

  const safe = `vitas-monthly-summary_${filters.startISO}_${filters.endISO}`
    .replace(/[^\w\-.]+/g, "_")
    .slice(0, 100);
  doc.save(`${safe}.pdf`);
}