"use client";

import { useState, useRef, useCallback, useEffect } from "react";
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

const inputCls = "w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2.5 text-sm text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent";
const labelCls = "block text-xs text-slate-400 mb-1.5 font-medium uppercase tracking-wide";

type EntryMode = "bom" | "plano";

export default function CotizadorApp() {
  const [mode, setMode] = useState<EntryMode>("bom");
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
  const planoRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [draggingPlano, setDraggingPlano] = useState(false);
  const [planoLoading, setPlanoLoading] = useState(false);
  const [planoError, setPlanoError] = useState("");
  const [planoObs, setPlanoObs] = useState("");
  const [preciosLoading, setPreciosLoading] = useState(true);

  // Cargar precios desde Supabase al montar
  useEffect(() => {
    fetch("/api/materiales")
      .then((r) => r.json())
      .then((data: { nombre: string; precio_kg: number | null; precio_m: number | null }[]) => {
        if (!Array.isArray(data)) return;
        const updated = { ...DEFAULT_PRICES };
        data.forEach((m) => {
          const n = m.nombre.toLowerCase();
          if (n.includes("inox 304") || n.includes("inox")) updated.aceroInoxUsdKg = m.precio_kg ?? updated.aceroInoxUsdKg;
          else if (n.includes("aluminio") || n.includes("aluminum")) updated.aluminioUsdKg = m.precio_kg ?? updated.aluminioUsdKg;
          else if (n.includes("acero") || n.includes("steel") || n.includes("s235") || n.includes("a36")) updated.aceroUsdKg = m.precio_kg ?? updated.aceroUsdKg;
          if (n.includes("corte") || n.includes("laser")) updated.corteLaserUsdM = m.precio_m ?? updated.corteLaserUsdM;
        });
        setPrices(updated);
      })
      .catch(() => {})
      .finally(() => setPreciosLoading(false));
  }, []);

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

  const handlePlano = useCallback(async (file: File) => {
    setPlanoError("");
    setPlanoLoading(true);
    setPlanoObs("");
    try {
      const fd = new FormData();
      fd.append("plano", file);
      const res = await fetch("/api/analizar-plano", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error al analizar el plano");

      const bomItems: BOMItem[] = (data.items || []).map((it: {
        descripcion: string; material: string; cantidad: number; masaKg: number; longitudMm: number;
      }, i: number) => ({
        item: i + 1,
        partNumber: `P${String(i + 1).padStart(3, "0")}`,
        descripcion: it.descripcion,
        material: it.material || "Acero S235",
        cantidad: it.cantidad || 1,
        masaKg: it.masaKg || 0,
        longitudMm: it.longitudMm || 0,
      }));

      setItems(bomItems);
      setFileName(`plano_${file.name}`);
      setSummary(calculateCosts(bomItems, prices));
      if (data.observaciones) setPlanoObs(data.observaciones);
      setMode("bom");
    } catch (e: unknown) {
      setPlanoError(e instanceof Error ? e.message : "Error al analizar el plano");
    } finally {
      setPlanoLoading(false);
    }
  }, [prices]);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault(); setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  const onDropPlano = useCallback((e: React.DragEvent) => {
    e.preventDefault(); setDraggingPlano(false);
    const file = e.dataTransfer.files[0];
    if (file) handlePlano(file);
  }, [handlePlano]);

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
    <div className="min-h-screen bg-slate-900 text-white">

      {/* Header */}
      <header className="bg-slate-800 border-b border-slate-700 px-6 py-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white">Cotizador Automático</h1>
            <p className="text-xs text-blue-400 mt-0.5">SolidWorks → cálculo de costos → PDF</p>
          </div>
          <span className="text-xs text-slate-300 bg-slate-700 border border-slate-600 px-3 py-1 rounded-full">Zenvia AI</span>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8 space-y-5">

        {/* Mode selector */}
        <div className="flex gap-2">
          <button
            onClick={() => setMode("bom")}
            className={`px-5 py-2 rounded-lg text-sm font-semibold transition-colors ${mode === "bom" ? "bg-blue-600 text-white" : "bg-slate-700 text-slate-300 hover:bg-slate-600"}`}
          >
            Subir BOM de SolidWorks
          </button>
          <button
            onClick={() => setMode("plano")}
            className={`px-5 py-2 rounded-lg text-sm font-semibold transition-colors ${mode === "plano" ? "bg-purple-600 text-white" : "bg-slate-700 text-slate-300 hover:bg-slate-600"}`}
          >
            Analizar plano con IA
          </button>
        </div>

        {/* Step 1A: BOM Upload */}
        {mode === "bom" && (
          <section className="bg-slate-800 rounded-xl border border-slate-700 p-6">
            <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-4">
              1 · Subir BOM de SolidWorks
            </h2>
            <div
              className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
                dragging ? "border-blue-400 bg-blue-900/20" : "border-slate-600 hover:border-slate-500 hover:bg-slate-700/30"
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
                <p className="text-blue-400 font-medium">Procesando archivo...</p>
              ) : fileName && !fileName.startsWith("plano_") ? (
                <div>
                  <p className="text-green-400 font-semibold">{fileName}</p>
                  <p className="text-sm text-slate-400 mt-1">{items.length} ítems detectados · Click para cambiar</p>
                </div>
              ) : (
                <div>
                  <p className="text-slate-300 font-medium">Arrastrá el BOM acá o hacé click para seleccionar</p>
                  <p className="text-sm text-slate-500 mt-1">Formatos: .xlsx · .xls · .csv</p>
                </div>
              )}
            </div>
            {error && <p className="mt-3 text-red-400 text-sm">{error}</p>}
            <div className="mt-3">
              <a href="/sample-bom.xlsx" download className="text-xs text-blue-400 underline hover:text-blue-300" onClick={(e) => e.stopPropagation()}>
                Descargar BOM de ejemplo
              </a>
            </div>
          </section>
        )}

        {/* Step 1B: Plano Upload */}
        {mode === "plano" && (
          <section className="bg-slate-800 rounded-xl border border-slate-700 p-6">
            <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-1">
              1 · Subir plano técnico
            </h2>
            <p className="text-xs text-slate-500 mb-4">Claude Vision analiza el plano y genera el BOM automáticamente</p>
            <div
              className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
                draggingPlano ? "border-purple-400 bg-purple-900/20" : "border-slate-600 hover:border-purple-500 hover:bg-slate-700/30"
              }`}
              onDragOver={(e) => { e.preventDefault(); setDraggingPlano(true); }}
              onDragLeave={() => setDraggingPlano(false)}
              onDrop={onDropPlano}
              onClick={() => planoRef.current?.click()}
            >
              <input
                ref={planoRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && handlePlano(e.target.files[0])}
              />
              {planoLoading ? (
                <div>
                  <div className="inline-block w-6 h-6 border-2 border-purple-400 border-t-transparent rounded-full animate-spin mb-2" />
                  <p className="text-purple-400 font-medium">Claude está analizando el plano...</p>
                  <p className="text-sm text-slate-500 mt-1">Esto puede tardar 15-30 segundos</p>
                </div>
              ) : items.length > 0 && fileName.startsWith("plano_") ? (
                <div>
                  <p className="text-green-400 font-semibold">Plano analizado</p>
                  <p className="text-sm text-slate-400 mt-1">{items.length} componentes detectados · Click para cambiar plano</p>
                </div>
              ) : (
                <div>
                  <p className="text-slate-300 font-medium">Arrastrá el plano acá o hacé click para seleccionar</p>
                  <p className="text-sm text-slate-500 mt-1">Formatos: PNG · JPG · WEBP</p>
                </div>
              )}
            </div>
            {planoError && <p className="mt-3 text-red-400 text-sm">{planoError}</p>}
            <div className="mt-3">
              <a href="/sample-plano.jpeg" download className="text-xs text-purple-400 underline hover:text-purple-300">
                Descargar plano de ejemplo
              </a>
            </div>
            {planoObs && (
              <div className="mt-3 bg-slate-700/50 rounded-lg px-4 py-3 text-xs text-slate-300">
                <span className="text-slate-400 font-semibold uppercase tracking-wide">Observaciones: </span>
                {planoObs}
              </div>
            )}
          </section>
        )}

        {items.length > 0 && (
          <>
            {/* Step 2: Project info */}
            <section className="bg-slate-800 rounded-xl border border-slate-700 p-6">
              <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-5">
                2 · Datos de la cotización
              </h2>
              <div className="grid grid-cols-2 gap-4">
                {[
                  { label: "Cliente", field: "cliente", placeholder: "Nombre del cliente" },
                  { label: "Proyecto", field: "proyecto", placeholder: "Nombre del proyecto" },
                ].map(({ label, field, placeholder }) => (
                  <div key={field}>
                    <label className={labelCls}>{label}</label>
                    <input
                      type="text"
                      placeholder={placeholder}
                      value={String(info[field as keyof QuoteInfo])}
                      onChange={(e) => setInfo({ ...info, [field]: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                ))}
                <div>
                  <label className={labelCls}>Fecha de entrega</label>
                  <input
                    type="date"
                    value={info.fechaEntrega}
                    onChange={(e) => setInfo({ ...info, fechaEntrega: e.target.value })}
                    className={inputCls + " [color-scheme:dark]"}
                  />
                </div>
                <div>
                  <label className={labelCls}>Validez (días)</label>
                  <input
                    type="number"
                    value={info.validezDias}
                    onChange={(e) => setInfo({ ...info, validezDias: parseInt(e.target.value) || 30 })}
                    className={inputCls}
                  />
                </div>
              </div>
              <div className="mt-4 w-48">
                <label className={labelCls}>N° de cotización</label>
                <input
                  type="text"
                  value={info.numeroCotizacion}
                  onChange={(e) => setInfo({ ...info, numeroCotizacion: e.target.value })}
                  className={inputCls}
                />
              </div>
            </section>

            {/* Step 3: Prices */}
            <section className="bg-slate-800 rounded-xl border border-slate-700 p-6">
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-widest">
                  3 · Precios y margen
                </h2>
                {preciosLoading ? (
                  <span className="text-xs text-slate-500">Cargando precios...</span>
                ) : (
                  <span className="text-xs text-green-400">Precios cargados desde base de datos</span>
                )}
              </div>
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
                    <label className={labelCls}>{label}</label>
                    <input
                      type="number"
                      step="0.1"
                      value={prices[field as keyof PriceConfig]}
                      onChange={(e) => onPriceChange(field as keyof PriceConfig, e.target.value)}
                      className={inputCls}
                    />
                  </div>
                ))}
              </div>

              {/* Margin slider */}
              <div className="mt-6 bg-slate-700/50 rounded-lg p-4 flex items-center gap-6">
                <div className="flex-1">
                  <label className={labelCls}>Margen de ganancia</label>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={prices.margenPct}
                    onChange={(e) => onPriceChange("margenPct", e.target.value)}
                    className="w-full accent-blue-400"
                  />
                  <div className="flex justify-between text-xs text-slate-500 mt-1">
                    <span>0%</span><span>50%</span><span>100%</span>
                  </div>
                </div>
                <div className="text-center min-w-[72px] bg-slate-800 rounded-lg py-3 px-4 border border-slate-600">
                  <span className="text-3xl font-bold text-blue-400">{prices.margenPct}</span>
                  <span className="text-lg text-blue-400">%</span>
                </div>
              </div>
            </section>

            {/* Step 4: Preview table */}
            <section className="bg-slate-800 rounded-xl border border-slate-700 p-6">
              <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-4">
                4 · Vista previa de ítems
              </h2>
              <div className="overflow-x-auto rounded-lg border border-slate-700">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-slate-900 text-slate-300">
                      {["Ítem", "Descripción", "Material", "Cant.", "Masa total (kg)", "Costo material", "Costo corte", "Total"].map((h) => (
                        <th key={h} className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wide first:rounded-tl-lg last:rounded-tr-lg">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {summary?.lines.map((l, i) => (
                      <tr key={i} className={`border-t border-slate-700 ${i % 2 === 0 ? "bg-slate-800" : "bg-slate-750"} hover:bg-slate-700 transition-colors`}>
                        <td className="px-3 py-2.5 text-slate-400 font-mono text-xs">{l.item.item}</td>
                        <td className="px-3 py-2.5 font-medium text-white">{l.item.descripcion || l.item.partNumber}</td>
                        <td className="px-3 py-2.5 text-slate-300">{l.item.material}</td>
                        <td className="px-3 py-2.5 text-center text-slate-200 font-semibold">{l.item.cantidad}</td>
                        <td className="px-3 py-2.5 text-right text-slate-200">{(l.item.masaKg * l.item.cantidad).toFixed(1)}</td>
                        <td className="px-3 py-2.5 text-right text-blue-300 font-medium">{fmt(l.costoMaterial)}</td>
                        <td className="px-3 py-2.5 text-right text-purple-300">{l.costoCorteLaser > 0 ? fmt(l.costoCorteLaser) : <span className="text-slate-600">—</span>}</td>
                        <td className="px-3 py-2.5 text-right font-bold text-white">{fmt(l.costoTotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {summary && (
                <div className="mt-6 flex justify-end">
                  <div className="w-80 bg-slate-900 rounded-xl border border-slate-700 overflow-hidden">
                    <div className="p-4 space-y-2">
                      {[
                        { label: "Materiales", value: summary.subtotalMateriales, color: "text-blue-300" },
                        { label: "Corte láser", value: summary.subtotalCorte, color: "text-purple-300" },
                        { label: "Mano de obra", value: summary.subtotalManoObra, color: "text-emerald-300" },
                      ].map(({ label, value, color }) => (
                        <div key={label} className="flex justify-between text-sm">
                          <span className="text-slate-400">{label}</span>
                          <span className={`font-medium ${color}`}>{fmt(value)}</span>
                        </div>
                      ))}
                      <div className="border-t border-slate-700 pt-2 flex justify-between text-sm">
                        <span className="text-slate-400">Subtotal</span>
                        <span className="text-slate-200 font-medium">{fmt(summary.subtotalSinMargen)}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-slate-400">Margen ({prices.margenPct}%)</span>
                        <span className="text-yellow-300 font-medium">{fmt(summary.margenUsd)}</span>
                      </div>
                    </div>
                    <div className="bg-blue-600 px-4 py-3 flex justify-between items-center">
                      <span className="font-bold text-white text-sm uppercase tracking-wide">Total</span>
                      <span className="font-bold text-white text-lg">{fmt(summary.total)}</span>
                    </div>
                  </div>
                </div>
              )}
            </section>

            {/* Generate button */}
            <div className="flex justify-end pb-8">
              <button
                onClick={onGenerate}
                className="bg-blue-600 hover:bg-blue-500 text-white font-semibold px-10 py-3.5 rounded-xl text-sm transition-colors shadow-lg shadow-blue-900/40"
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
