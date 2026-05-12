import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { CostSummary } from "./calculateCosts";

export interface QuoteInfo {
  cliente: string;
  proyecto: string;
  fechaEntrega: string;
  validezDias: number;
  numeroCotizacion: string;
}

function fmt(n: number) {
  return `USD ${n.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function generatePDF(info: QuoteInfo, summary: CostSummary) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const W = 210;
  const margin = 15;
  const FOOTER_Y = 278;

  // ── Header ─────────────────────────────────────────────────────────────
  doc.setFillColor(20, 30, 48);
  doc.rect(0, 0, W, 36, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("COTIZACIÓN DE MATERIALES", margin, 14);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text("Generado automáticamente desde lista de materiales SolidWorks", margin, 21);
  doc.text("Zenvia AI · Sistema de cotización automática", margin, 27);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(100, 180, 255);
  doc.text("COTIZACIÓN", W - margin, 14, { align: "right" });
  doc.setFontSize(9);
  doc.setTextColor(200, 210, 230);
  doc.text(`N° ${info.numeroCotizacion}`, W - margin, 21, { align: "right" });
  doc.text(`Fecha: ${new Date().toLocaleDateString("es-AR")}`, W - margin, 27, { align: "right" });

  // ── Client / project block ──────────────────────────────────────────────
  let y = 43;
  doc.setTextColor(30, 30, 30);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text("CLIENTE", margin, y);
  doc.text("PROYECTO", 110, y);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  y += 5;
  doc.text(info.cliente || "—", margin, y);
  doc.text(info.proyecto || "—", 110, y);

  y += 4;
  doc.setFontSize(8);
  doc.setTextColor(110, 110, 110);
  doc.text(`Entrega: ${info.fechaEntrega || "A confirmar"}   ·   Validez: ${info.validezDias} días`, margin, y);

  // ── Separator ──────────────────────────────────────────────────────────
  y += 5;
  doc.setDrawColor(220, 220, 220);
  doc.line(margin, y, W - margin, y);
  y += 4;

  // ── Items table ────────────────────────────────────────────────────────
  doc.setTextColor(30, 30, 30);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text("DETALLE DE ÍTEMS", margin, y);
  y += 3;

  // Altura máxima disponible para la tabla (deja 58mm para totales + footer)
  const tableMaxY = FOOTER_Y - 58;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    tableWidth: "auto",
    head: [["Ítem", "Descripción", "Material", "Cant.", "Masa (kg)", "Costo mat.", "Costo corte", "Total"]],
    body: summary.lines.map((l) => [
      l.item.item,
      l.item.descripcion || l.item.partNumber,
      l.item.material,
      l.item.cantidad,
      (l.item.masaKg * l.item.cantidad).toFixed(1),
      fmt(l.costoMaterial),
      l.costoCorteLaser > 0 ? fmt(l.costoCorteLaser) : "—",
      fmt(l.costoTotal),
    ]),
    headStyles: {
      fillColor: [20, 30, 48],
      textColor: [255, 255, 255],
      fontSize: 7,
      fontStyle: "bold",
      halign: "center",
      cellPadding: 2.5,
    },
    bodyStyles: { fontSize: 7.5, textColor: [40, 40, 40], cellPadding: 2 },
    alternateRowStyles: { fillColor: [246, 248, 251] },
    columnStyles: {
      0: { halign: "center", cellWidth: 10 },
      3: { halign: "center", cellWidth: 11 },
      4: { halign: "right", cellWidth: 17 },
      5: { halign: "right", cellWidth: 26 },
      6: { halign: "right", cellWidth: 22 },
      7: { halign: "right", cellWidth: 23 },
    },
    // Si la tabla supera el espacio disponible, cortar en esa posición
    pageBreak: "avoid",
    rowPageBreak: "avoid",
    didParseCell: (data) => {
      if (data.row.section === "body" && data.cell.y > tableMaxY) {
        data.cell.styles.fontSize = 0;
        data.cell.text = [];
      }
    },
  });

  // ── Totals block ───────────────────────────────────────────────────────
  y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;

  // Asegurar que los totales entren antes del footer
  if (y + 45 > FOOTER_Y) y = FOOTER_Y - 48;

  const colLeft = 118;
  const colRight = W - margin;

  function totRow(label: string, value: string, bold = false, highlight = false) {
    if (highlight) {
      doc.setFillColor(20, 30, 48);
      doc.rect(colLeft - 4, y - 4.5, colRight - colLeft + 4, 7.5, "F");
      doc.setTextColor(255, 255, 255);
    } else {
      doc.setTextColor(70, 70, 70);
    }
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(bold ? 9 : 8);
    doc.text(label, colLeft, y);
    doc.text(value, colRight, y, { align: "right" });
    y += 6.5;
    doc.setTextColor(70, 70, 70);
  }

  totRow("Materiales", fmt(summary.subtotalMateriales));
  totRow("Corte láser", fmt(summary.subtotalCorte));
  totRow("Mano de obra", fmt(summary.subtotalManoObra));

  doc.setDrawColor(190, 190, 190);
  doc.line(colLeft - 4, y - 2, colRight, y - 2);

  totRow("Subtotal", fmt(summary.subtotalSinMargen));
  const margenPct = summary.subtotalSinMargen > 0
    ? Math.round((summary.margenUsd / summary.subtotalSinMargen) * 100)
    : 0;
  totRow(`Margen (${margenPct}%)`, fmt(summary.margenUsd));

  y += 1;
  totRow("TOTAL", fmt(summary.total), true, true);

  // ── Footer fijo al fondo ───────────────────────────────────────────────
  doc.setFillColor(237, 240, 245);
  doc.rect(0, FOOTER_Y + 2, W, 20, "F");
  doc.setTextColor(140, 140, 140);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.text(`Cotización N° ${info.numeroCotizacion}  ·  Validez ${info.validezDias} días corridos  ·  Precios en USD`, W / 2, FOOTER_Y + 8, { align: "center" });
  doc.text("Zenvia AI · Sistema de cotización automática · zenviaai.net", W / 2, FOOTER_Y + 13, { align: "center" });

  doc.save(`Cotizacion_${info.numeroCotizacion}_${info.cliente.replace(/\s+/g, "_") || "cliente"}.pdf`);
}
