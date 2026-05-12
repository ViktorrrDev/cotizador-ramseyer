import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const formData = await req.formData();
  const file = formData.get("plano") as File | null;

  if (!file) return NextResponse.json({ error: "No se recibió ningún archivo" }, { status: 400 });

  const bytes = await file.arrayBuffer();
  const base64 = Buffer.from(bytes).toString("base64");

  const mimeType = file.type || "image/jpeg";
  const isImage = mimeType.startsWith("image/");
  if (!isImage) {
    return NextResponse.json({ error: "Solo se aceptan imágenes (PNG, JPG, WEBP)" }, { status: 400 });
  }

  const prompt = `Sos un experto en ingeniería mecánica e industrial. Analizá este plano técnico.

Tu tarea es extraer TODOS los componentes, piezas y materiales visibles.

Para cada pieza identificá:
- descripcion: nombre técnico de la pieza (ej: "Brida de acople", "Eje cilíndrico", "Placa base")
- material: material indicado en el plano (si no dice, usá "Acero S235" como default)
- cantidad: cantidad de piezas (si no se especifica, usá 1)
- masaKg: masa estimada en kg basada en las dimensiones visibles y el material (calculá aproximadamente)
- longitudMm: longitud o dimensión principal en mm si es relevante para corte (0 si no aplica)

Respondé ÚNICAMENTE con un JSON válido con esta estructura exacta, sin texto adicional:
{
  "items": [
    {
      "descripcion": "string",
      "material": "string",
      "cantidad": number,
      "masaKg": number,
      "longitudMm": number
    }
  ],
  "observaciones": "string con notas generales del plano (material principal, normas, etc.)"
}`;

  const body = {
    model: "anthropic/claude-sonnet-4-5",
    max_tokens: 2048,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "image_url",
            image_url: { url: `data:${mimeType};base64,${base64}` },
          },
          { type: "text", text: prompt },
        ],
      },
    ],
  };

  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(60000),
  });

  if (!res.ok) {
    const err = await res.text();
    return NextResponse.json({ error: `Error OpenRouter: ${err.slice(0, 200)}` }, { status: 500 });
  }

  const data = await res.json();
  const text = data.choices?.[0]?.message?.content || "";

  try {
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error("No JSON en respuesta");
    const parsed = JSON.parse(jsonMatch[0]);
    return NextResponse.json(parsed);
  } catch {
    return NextResponse.json({ error: "No se pudo parsear la respuesta de Claude", raw: text.slice(0, 500) }, { status: 500 });
  }
}
