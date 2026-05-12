import * as XLSX from "xlsx";

export interface BOMItem {
  item: number;
  partNumber: string;
  descripcion: string;
  material: string;
  cantidad: number;
  masaKg: number;
  longitudMm: number;
}

const COL_ALIASES: Record<keyof BOMItem, string[]> = {
  item: ["item", "ítem", "item no", "item no.", "nro", "#"],
  partNumber: ["part number", "número de pieza", "numero de pieza", "part no", "codigo", "código", "part"],
  descripcion: ["descripcion", "descripción", "description", "desc", "nombre", "detalle"],
  material: ["material", "mat", "materia"],
  cantidad: ["cantidad", "qty", "qty.", "cant", "cant.", "quantity", "cantidad total"],
  masaKg: ["masa", "masa (kg)", "mass", "mass (kg)", "peso", "peso (kg)", "weight", "kg"],
  longitudMm: ["longitud", "longitud (mm)", "length", "length (mm)", "largo", "largo (mm)", "mm"],
};

function matchCol(header: string): keyof BOMItem | null {
  const h = header.toLowerCase().trim();
  for (const [field, aliases] of Object.entries(COL_ALIASES)) {
    if (aliases.some((a) => h === a || h.includes(a))) {
      return field as keyof BOMItem;
    }
  }
  return null;
}

export function parseBOM(file: File): Promise<BOMItem[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target!.result as ArrayBuffer);
        const wb = XLSX.read(data, { type: "array" });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows: string[][] = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });

        if (rows.length < 2) {
          reject(new Error("El archivo no tiene datos suficientes"));
          return;
        }

        // Find header row (first row with recognizable columns)
        let headerIdx = 0;
        let colMap: Record<number, keyof BOMItem> = {};

        for (let r = 0; r < Math.min(5, rows.length); r++) {
          const map: Record<number, keyof BOMItem> = {};
          rows[r].forEach((cell, i) => {
            const field = matchCol(String(cell));
            if (field) map[i] = field;
          });
          if (Object.keys(map).length >= 3) {
            headerIdx = r;
            colMap = map;
            break;
          }
        }

        const items: BOMItem[] = [];
        for (let r = headerIdx + 1; r < rows.length; r++) {
          const row = rows[r];
          if (row.every((c) => !c)) continue;

          const item: Partial<BOMItem> = {
            item: r - headerIdx,
            partNumber: "",
            descripcion: "",
            material: "Acero S235",
            cantidad: 1,
            masaKg: 0,
            longitudMm: 0,
          };

          for (const [colIdx, field] of Object.entries(colMap)) {
            const val = row[Number(colIdx)];
            if (field === "item" || field === "cantidad" || field === "masaKg" || field === "longitudMm") {
              (item as Record<string, number | string>)[field] = parseFloat(String(val).replace(",", ".")) || 0;
            } else {
              (item as Record<string, string>)[field] = String(val).trim();
            }
          }

          // Ignorar filas de metadata (cantidad=0 y masa=0, o item=0)
          const esMetadata = (item.cantidad === 0 && item.masaKg === 0) || item.item === 0;
          if ((item.descripcion || item.partNumber) && !esMetadata) {
            items.push(item as BOMItem);
          }
        }

        resolve(items);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = () => reject(new Error("Error al leer el archivo"));
    reader.readAsArrayBuffer(file);
  });
}
