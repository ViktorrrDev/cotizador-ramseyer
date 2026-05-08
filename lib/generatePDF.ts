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

  // ── Header ─────────────────────────────────────────────────────────────
  doc.setFillColor(20, 30, 48);
  doc.rect(0, 0, W, 38, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("AGLIETTO INGENIERÍA", margin, 15);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text("Fabricación de maquinaria y estructuras metálicas a medida", margin, 22);
  doc.text("Romang, Santa Fe · Argentina", margin, 28);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(100, 180, 255);
  doc.text("COTIZACIÓN", W - margin, 15, { align: "right" });
  doc.setFontSize(10);
  doc.setTextColor(200, 210, 230);
  doc.text(`N° ${info.numeroCotizacion}`, W - margin, 22, { align: "right" });
  doc.text(`Fecha: ${new Date().toLocaleDateString("es-AR")}`, W - margin, 28, { align: "right" });

  // ── Client / project block ──────────────────────────────────────────────
  let y = 46;
  doc.setTextColor(30, 30, 30);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("CLIENTE", margin, y);
  doc.text("PROYECTO", 110, y);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  y += 5;
  doc.text(info.cliente || "—", margin, y);
  doc.text(info.proyecto || "—", 110, y);

  y += 5;
  doc.setFontSize(8.5);
  doc.setTextColor(100, 100, 100);
  doc.text(`Entrega estimada: ${info.fechaEntrega || "A confirmar"}`, margin, y);
  doc.text(`Validez: ${info.validezDias} días corridos`, 110, y);

  // ── Separator ──────────────────────────────────────────────────────────
  y += 6;
  doc.setDrawColor(200, 200, 200);
  doc.line(margin, y, W - margin, y);
  y += 6;

  // ── Items table ────────────────────────────────────────────────────────
  doc.setTextColor(30, 30, 30);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("DETALLE DE ÍTEMS", margin, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [["Ítem", "Descripción", "Material", "Cant.", "Masa (kg)", "Costo material", "Costo corte", "Total"]],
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
      fontSize: 7.5,
      fontStyle: "bold",
      halign: "center",
    },
    bodyStyles: { fontSize: 8, textColor: [40, 40, 40] },
    alternateRowStyles: { fillColor: [245, 247, 250] },
    columnStyles: {
      0: { halign: "center", cellWidth: 10 },
      3: { halign: "center", cellWidth: 12 },
      4: { halign: "right", cellWidth: 18 },
      5: { halign: "right", cellWidth: 28 },
      6: { halign: "right", cellWidth: 22 },
      7: { halign: "right", cellWidth: 24 },
    },
    didDrawPage: () => {},
  });

  // ── Totals block ───────────────────────────────────────────────────────
  y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;

  const colLeft = 120;
  const colRight = W - margin;

  function row(label: string, value: string, bold = false, highlight = false) {
    if (highlight) {
      doc.setFillColor(20, 30, 48);
      doc.rect(colLeft - 5, y - 5, colRight - colLeft + 5, 8, "F");
      doc.setTextColor(255, 255, 255);
    } else {
      doc.setTextColor(60, 60, 60);
    }
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(bold ? 9.5 : 8.5);
    doc.text(label, colLeft, y);
    doc.text(value, colRight, y, { align: "right" });
    y += 7;
    doc.setTextColor(60, 60, 60);
  }

  row("Materiales", fmt(summary.subtotalMateriales));
  row("Corte láser", fmt(summary.subtotalCorte));
  row("Mano de obra", fmt(summary.subtotalManoObra));

  doc.setDrawColor(180, 180, 180);
  doc.line(colLeft - 5, y - 2, colRight, y - 2);

  row("Subtotal", fmt(summary.subtotalSinMargen));
  row(`Margen (${summary.lines.length > 0 ? Math.round((summary.margenUsd / summary.subtotalSinMargen) * 100) : 0}%)`, fmt(summary.margenUsd));

  y += 1;
  row("TOTAL", fmt(summary.total), true, true);

  // ── Notes ──────────────────────────────────────────────────────────────
  y += 8;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(130, 130, 130);
  doc.text("• Precios expresados en dólares estadounidenses (USD). Condiciones de pago a convenir.", margin, y);
  y += 5;
  doc.text(`• Cotización válida por ${info.validezDias} días corridos desde la fecha de emisión.`, margin, y);
  y += 5;
  doc.text("• Los plazos de entrega son estimativos y sujetos a confirmación de materiales.", margin, y);

  // ── Footer ─────────────────────────────────────────────────────────────
  doc.setFillColor(240, 242, 246);
  doc.rect(0, 282, W, 15, "F");
  doc.setTextColor(120, 120, 120);
  doc.setFontSize(7.5);
  doc.text("Aglietto Ingeniería · Romang, Santa Fe · Argentina", W / 2, 288, { align: "center" });
  doc.text("Generado con sistema automatizado de cotizaciones · Zenvia AI", W / 2, 293, { align: "center" });

  doc.save(`Cotizacion_${info.numeroCotizacion}_${info.cliente.replace(/\s+/g, "_")}.pdf`);
}
