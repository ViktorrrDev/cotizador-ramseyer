import { BOMItem } from "./parseBOM";

export interface PriceConfig {
  aceroUsdKg: number;
  aceroInoxUsdKg: number;
  aluminioUsdKg: number;
  otroUsdKg: number;
  corteLaserUsdM: number;
  manoObraUsdHora: number;
  horasEstimadas: number;
  margenPct: number;
}

export const DEFAULT_PRICES: PriceConfig = {
  aceroUsdKg: 2.5,
  aceroInoxUsdKg: 5.0,
  aluminioUsdKg: 4.5,
  otroUsdKg: 3.0,
  corteLaserUsdM: 8.0,
  manoObraUsdHora: 18.0,
  horasEstimadas: 20,
  margenPct: 30,
};

function pricePerKg(material: string, cfg: PriceConfig): number {
  const m = material.toLowerCase();
  if (m.includes("inox")) return cfg.aceroInoxUsdKg;
  if (m.includes("alumin")) return cfg.aluminioUsdKg;
  if (m.includes("acero") || m.includes("steel") || m.includes("s235") || m.includes("a36") || m.includes("1045"))
    return cfg.aceroUsdKg;
  return cfg.otroUsdKg;
}

export interface CostLine {
  item: BOMItem;
  costoMaterial: number;
  costoCorteLaser: number;
  costoTotal: number;
}

export interface CostSummary {
  lines: CostLine[];
  subtotalMateriales: number;
  subtotalCorte: number;
  subtotalManoObra: number;
  subtotalSinMargen: number;
  margenUsd: number;
  total: number;
}

export function calculateCosts(items: BOMItem[], cfg: PriceConfig): CostSummary {
  const lines: CostLine[] = items.map((item) => {
    const costoMaterial = item.masaKg * item.cantidad * pricePerKg(item.material, cfg);
    const longitudM = (item.longitudMm / 1000) * item.cantidad;
    const costoCorteLaser = longitudM > 0 ? longitudM * cfg.corteLaserUsdM : 0;
    return {
      item,
      costoMaterial,
      costoCorteLaser,
      costoTotal: costoMaterial + costoCorteLaser,
    };
  });

  const subtotalMateriales = lines.reduce((s, l) => s + l.costoMaterial, 0);
  const subtotalCorte = lines.reduce((s, l) => s + l.costoCorteLaser, 0);
  const subtotalManoObra = cfg.manoObraUsdHora * cfg.horasEstimadas;
  const subtotalSinMargen = subtotalMateriales + subtotalCorte + subtotalManoObra;
  const margenUsd = subtotalSinMargen * (cfg.margenPct / 100);
  const total = subtotalSinMargen + margenUsd;

  return { lines, subtotalMateriales, subtotalCorte, subtotalManoObra, subtotalSinMargen, margenUsd, total };
}
