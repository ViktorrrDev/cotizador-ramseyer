import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side

wb = openpyxl.Workbook()
ws = wb.active
ws.title = "Lista de Materiales"

# Colores
header_fill = PatternFill("solid", fgColor="141E30")
alt_fill = PatternFill("solid", fgColor="F5F7FA")
thin = Border(
    left=Side(style="thin", color="CCCCCC"),
    right=Side(style="thin", color="CCCCCC"),
    top=Side(style="thin", color="CCCCCC"),
    bottom=Side(style="thin", color="CCCCCC"),
)

headers = ["ITEM NO.", "NÚMERO DE PIEZA", "DESCRIPCIÓN", "MATERIAL", "CANTIDAD", "MASA (kg)", "LONGITUD (mm)"]
col_widths = [10, 18, 38, 18, 12, 12, 14]

for i, (h, w) in enumerate(zip(headers, col_widths), 1):
    cell = ws.cell(row=1, column=i, value=h)
    cell.font = Font(bold=True, color="FFFFFF", size=10)
    cell.fill = header_fill
    cell.alignment = Alignment(horizontal="center", vertical="center")
    cell.border = thin
    ws.column_dimensions[chr(64 + i)].width = w

ws.row_dimensions[1].height = 22

# BOM de una estructura portante para transportador de cadena
items = [
    (1,  "EST-001",   "Perfil UPN 120 — Larguero principal",      "Acero S235",    4,  14.8, 3000),
    (2,  "EST-002",   "Perfil UPN 80 — Travesaño transversal",     "Acero S235",    6,   5.9, 1200),
    (3,  "EST-003",   "Perfil L 60x60x6 — Rigidizador angular",    "Acero S235",    8,   2.7,  800),
    (4,  "CHAPA-001", "Chapa 8mm — Placa lateral de cierre",       "Acero S235",    2,   9.6,  600),
    (5,  "CHAPA-002", "Chapa 10mm — Base de apoyo",                "Acero S235",    1,  12.3,  800),
    (6,  "CHAPA-003", "Chapa 5mm — Cubierta superior",             "Acero S235",    1,   6.2, 1000),
    (7,  "TUBO-001",  "Tubo cuadrado 40x40x3 — Soporte intermedio","Acero S235",    8,   2.4,  750),
    (8,  "EJE-001",   "Eje de transmisión Ø50mm",                  "Acero 1045",    2,   3.8,  600),
    (9,  "BUJE-001",  "Buje de bronce autolubricante Ø50/70",      "Bronce",        4,   0.6,   80),
    (10, "PLATO-001", "Plato tensor de cadena",                    "Acero S235",    2,   4.1,  350),
    (11, "BRICE-001", "Brida de montaje motor",                    "Acero S235",    1,   3.2,  200),
    (12, "TUBO-002",  "Tubo redondo Ø60x4 — Eje rodillo",         "Acero S235",    3,   2.1,  900),
    (13, "BULON-001", "Bulón M16x60 Gr.8.8",                       "Acero Gr.8.8", 24,   0.12,   0),
    (14, "TUERCA-001","Tuerca M16 autoblocante Gr.8",              "Acero Gr.8",   24,   0.04,   0),
    (15, "ARAND-001", "Arandela plana M16",                        "Acero",        48,   0.02,   0),
]

for r, row_data in enumerate(items, 2):
    fill = alt_fill if r % 2 == 0 else PatternFill()
    for c, val in enumerate(row_data, 1):
        cell = ws.cell(row=r, column=c, value=val)
        cell.border = thin
        cell.alignment = Alignment(horizontal="center" if c in [1, 5, 6, 7] else "left", vertical="center")
        cell.font = Font(size=9.5)
        if fill.fill_type:
            cell.fill = fill
    ws.row_dimensions[r].height = 18

# Metadata
ws.cell(row=len(items) + 3, column=1, value="Proyecto:").font = Font(bold=True, size=9)
ws.cell(row=len(items) + 3, column=2, value="Estructura portante transportador de cadena — Prototipo demo")
ws.cell(row=len(items) + 4, column=1, value="Elaborado:").font = Font(bold=True, size=9)
ws.cell(row=len(items) + 4, column=2, value="Elaborado con SolidWorks — exportado para cotizador Zenvia AI")

wb.save("public/sample-bom.xlsx")
print("BOM guardado en public/sample-bom.xlsx")
