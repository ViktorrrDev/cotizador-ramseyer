"use client";

import { useState, useRef, useCallback } from "react";
import { parseBOM, BOMItem } from "@/lib/parseBOM";
import { calculateCosts, CostSummary, DEFAULT_PRICES, PriceConfig } from "@/lib/calculateCosts";
import { generatePDF, QuoteInfo } from "@/lib/generatePDF";

function fmt(n: number) {
  return `USD ${n.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function genNumCot() {
  const d = new Date();
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}-${Math.floor(Math.random() * 900 + 100)}`;
}

export default function CotizadorApp() {
  const [items, setItems] = useState<BOMItem[]>([]);
  const [fileName, setFileName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [summary, setSummary] = useState<CostSummary | null>(null);
  const [prices, setPrices] = useState<PriceConfig>(DEFAULT_PRICES);
  const [info, setInfo] = useState<QuoteInfo>({
    cliente: "",
    proyecto: "",
    fechaEntrega: "",
    validezDias: 30,
    numeroCotizacion: genNumCot(),
  });
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleFile = useCallback(async (file: File) => {
    setError("");
    setLoading(true);
    try {
      const parsed = await parseBOM(file);
      setItems(parsed);
      setFileName(file.name);
      setSummary(calculateCosts(parsed, prices));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Error al procesar el archivo");
    } finally {
      setLoading(false);
    }
  }, [prices]);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  const onPriceChange = (field: keyof PriceConfig, val: string) => {
    const updated = { ...prices, [field]: parseFloat(val) || 0 };
    setPrices(updated);
    if (items.length) setSummary(calculateCosts(items, updated));
  };

  const onGenerate = () => {
    if (!summary) return;
    generatePDF(info, summary);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-[#141e30] text-white px-6 py-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight">Aglietto Ingeniería</h1>
            <p className="text-xs text-blue-300 mt-0.5">Cotizador automático — SolidWorks → PDF</p>
          </div>
          <span className="text-xs text-gray-400 bg-white/10 px-3 py-1 rounded-full">Zenvia AI</span>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8 space-y-6">

        {/* Step 1: Upload */}
        <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-4">
            1 · Subir BOM de SolidWorks
          </h2>

          <div
            className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
              dragging ? "border-blue-400 bg-blue-50" : "border-gray-300 hover:border-gray-400"
            }`}
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            onClick={() => inputRef.current?.click()}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
            />
            {loading ? (
              <p className="text-blue-600 font-medium">Procesando archivo...</p>
            ) : fileName ? (
              <div>
                <p className="text-green-600 font-semibold">{fileName}</p>
                <p className="text-sm text-gray-500 mt-1">{items.length} ítems detectados · Click para cambiar</p>
              </div>
            ) : (
              <div>
                <p className="text-gray-600 font-medium">Arrastrá el BOM acá o hacé click para seleccionar</p>
                <p className="text-sm text-gray-400 mt-1">Formatos: .xlsx · .xls · .csv</p>
              </div>
            )}
          </div>

          {error && <p className="mt-3 text-red-600 text-sm">{error}</p>}

          <div className="mt-3 flex items-center gap-2">
            <a
              href="/sample-bom.xlsx"
              download
              className="text-xs text-blue-600 underline hover:text-blue-800"
              onClick={(e) => e.stopPropagation()}
            >
              Descargar BOM de ejemplo
            </a>
            <span className="text-xs text-gray-400">(para probar la demo)</span>
          </div>
        </section>

        {items.length > 0 && (
          <>
            {/* Step 2: Project info */}
            <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-4">
                2 · Datos de la cotización
              </h2>
              <div className="grid grid-cols-2 gap-4">
                {[
                  { label: "Cliente", field: "cliente", placeholder: "Nombre del cliente" },
                  { label: "Proyecto", field: "proyecto", placeholder: "Nombre del proyecto" },
                  { label: "Fecha de entrega", field: "fechaEntrega", type: "date" },
                  { label: "Validez (días)", field: "validezDias", type: "number" },
                ].map(({ label, field, placeholder, type }) => (
                  <div key={field}>
                    <label className="block text-xs text-gray-500 mb-1 font-medium">{label}</label>
                    <input
                      type={type || "text"}
                      placeholder={placeholder}
                      value={String(info[field as keyof QuoteInfo])}
                      onChange={(e) => setInfo({ ...info, [field]: type === "number" ? parseInt(e.target.value) || 30 : e.target.value })}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
                    />
                  </div>
                ))}
              </div>
              <div className="mt-3">
                <label className="block text-xs text-gray-500 mb-1 font-medium">N° de cotización</label>
                <input
                  type="text"
                  value={info.numeroCotizacion}
                  onChange={(e) => setInfo({ ...info, numeroCotizacion: e.target.value })}
                  className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-48 focus:outline-none focus:ring-2 focus:ring-blue-300"
                />
              </div>
            </section>

            {/* Step 3: Prices */}
            <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-4">
                3 · Precios y margen
              </h2>
              <div className="grid grid-cols-3 gap-4">
                {[
                  { label: "Acero (USD/kg)", field: "aceroUsdKg" },
                  { label: "Acero inox (USD/kg)", field: "aceroInoxUsdKg" },
                  { label: "Aluminio (USD/kg)", field: "aluminioUsdKg" },
                  { label: "Corte láser (USD/m)", field: "corteLaserUsdM" },
                  { label: "Mano de obra (USD/h)", field: "manoObraUsdHora" },
                  { label: "Horas estimadas", field: "horasEstimadas" },
                ].map(({ label, field }) => (
                  <div key={field}>
                    <label className="block text-xs text-gray-500 mb-1 font-medium">{label}</label>
                    <input
                      type="number"
                      step="0.1"
                      value={prices[field as keyof PriceConfig]}
                      onChange={(e) => onPriceChange(field as keyof PriceConfig, e.target.value)}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
                    />
                  </div>
                ))}
              </div>
              <div className="mt-4 flex items-center gap-4">
                <div className="flex-1">
                  <label className="block text-xs text-gray-500 mb-1 font-medium">Margen (%)</label>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={prices.margenPct}
                    onChange={(e) => onPriceChange("margenPct", e.target.value)}
                    className="w-full"
                  />
                </div>
                <div className="text-center min-w-[60px]">
                  <span className="text-2xl font-bold text-[#141e30]">{prices.margenPct}%</span>
                </div>
              </div>
            </section>

            {/* Step 4: Preview table */}
            <section className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-4">
                4 · Vista previa de ítems
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-[#141e30] text-white">
                      {["Ítem", "Descripción", "Material", "Cant.", "Masa total (kg)", "Costo material", "Costo corte", "Total"].map((h) => (
                        <th key={h} className="px-3 py-2 text-left text-xs font-semibold">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {summary?.lines.map((l, i) => (
                      <tr key={i} className={i % 2 === 0 ? "bg-gray-50" : "bg-white"}>
                        <td className="px-3 py-2 text-gray-500">{l.item.item}</td>
                        <td className="px-3 py-2 font-medium text-gray-800">{l.item.descripcion || l.item.partNumber}</td>
                        <td className="px-3 py-2 text-gray-600">{l.item.material}</td>
                        <td className="px-3 py-2 text-center">{l.item.cantidad}</td>
                        <td className="px-3 py-2 text-right">{(l.item.masaKg * l.item.cantidad).toFixed(1)}</td>
                        <td className="px-3 py-2 text-right text-blue-700">{fmt(l.costoMaterial)}</td>
                        <td className="px-3 py-2 text-right text-purple-600">{l.costoCorteLaser > 0 ? fmt(l.costoCorteLaser) : "—"}</td>
                        <td className="px-3 py-2 text-right font-semibold">{fmt(l.costoTotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Totals */}
              {summary && (
                <div className="mt-6 flex justify-end">
                  <div className="w-72 space-y-1.5 text-sm">
                    {[
                      { label: "Materiales", value: summary.subtotalMateriales },
                      { label: "Corte láser", value: summary.subtotalCorte },
                      { label: "Mano de obra", value: summary.subtotalManoObra },
                      { label: "Subtotal", value: summary.subtotalSinMargen },
                      { label: `Margen (${prices.margenPct}%)`, value: summary.margenUsd },
                    ].map(({ label, value }) => (
                      <div key={label} className="flex justify-between text-gray-600">
                        <span>{label}</span>
                        <span>{fmt(value)}</span>
                      </div>
                    ))}
                    <div className="border-t border-gray-300 pt-2 flex justify-between font-bold text-base text-[#141e30]">
                      <span>TOTAL</span>
                      <span>{fmt(summary.total)}</span>
                    </div>
                  </div>
                </div>
              )}
            </section>

            {/* Generate button */}
            <div className="flex justify-end pb-8">
              <button
                onClick={onGenerate}
                className="bg-[#141e30] hover:bg-[#1e2d45] text-white font-semibold px-8 py-3 rounded-xl text-sm transition-colors shadow-md"
              >
                Generar cotización PDF
              </button>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
