import { formatDecimal } from "@/lib/calculations";
import { cn } from "@/lib/utils";
import type { GeoRow } from "@/types/simpama";

export type GeoColorMode = "RATA_SKOR" | "JML_RISIKO_TINGGI";

interface SlemanSchematicMapProps {
  rows: GeoRow[];
  colorMode: GeoColorMode;
  selectedKecamatan: string | null;
  onSelectKecamatan: (kecamatan: string | null) => void;
  compact?: boolean;
}

interface DistrictPolygon {
  kecamatan: string;
  points: string;
  labelX: number;
  labelY: number;
}

// Schematic layout mirroring relative geography of 8 Sleman districts
const DISTRICT_POLYGONS: DistrictPolygon[] = [
  {
    kecamatan: "Sleman",
    points: "165,24 275,20 295,88 245,118 175,112 150,70",
    labelX: 222,
    labelY: 68,
  },
  {
    kecamatan: "Ngaglik",
    points: "275,20 390,34 405,108 320,126 245,118 295,88",
    labelX: 332,
    labelY: 74,
  },
  {
    kecamatan: "Godean",
    points: "30,115 142,108 168,175 128,220 36,204 20,158",
    labelX: 94,
    labelY: 162,
  },
  {
    kecamatan: "Mlati",
    points: "142,108 245,118 265,182 182,192 168,175",
    labelX: 204,
    labelY: 152,
  },
  {
    kecamatan: "Depok",
    points: "245,118 352,124 368,198 282,212 265,182",
    labelX: 306,
    labelY: 168,
  },
  {
    kecamatan: "Kalasan",
    points: "390,92 492,102 510,185 420,204 368,198 352,124",
    labelX: 432,
    labelY: 150,
  },
  {
    kecamatan: "Gamping",
    points: "86,216 182,192 248,205 242,276 128,284 78,254",
    labelX: 162,
    labelY: 242,
  },
  {
    kecamatan: "Berbah",
    points: "338,204 446,198 486,258 416,288 332,274 316,232",
    labelX: 402,
    labelY: 244,
  },
];

function getFillColor(row: GeoRow | undefined, mode: GeoColorMode): {
  fill: string;
  text: string;
} {
  if (!row || row.jml_kasus === 0) {
    return { fill: "#D1D5DB", text: "#374151" };
  }
  if (mode === "JML_RISIKO_TINGGI") {
    if (row.jml_risiko_tinggi >= 3) return { fill: "#C0392B", text: "#FFFFFF" };
    if (row.jml_risiko_tinggi === 2) return { fill: "#E4572E", text: "#FFFFFF" };
    if (row.jml_risiko_tinggi === 1) return { fill: "#E9B44C", text: "#1F2A2E" };
    return { fill: "#3E9B6B", text: "#FFFFFF" };
  }
  if (row.kategori === "Hijau") return { fill: "#3E9B6B", text: "#FFFFFF" };
  if (row.kategori === "Kuning") return { fill: "#E9B44C", text: "#1F2A2E" };
  return { fill: "#C0392B", text: "#FFFFFF" };
}

export default function SlemanSchematicMap({
  rows,
  colorMode,
  selectedKecamatan,
  onSelectKecamatan,
  compact = false,
}: SlemanSchematicMapProps) {
  const rowMap = new Map(rows.map((r) => [r.kecamatan, r]));
  const slemanNames = new Set(DISTRICT_POLYGONS.map((p) => p.kecamatan));
  const isSleman =
    rows.length === 0 || rows.some((r) => slemanNames.has(r.kecamatan));

  // Dynamic tile grid for non-Sleman datasets (e.g. Kota Yogyakarta)
  const dynamicCols = Math.min(4, Math.max(2, Math.ceil(Math.sqrt(rows.length))));
  const tileW = 118;
  const tileH = 74;
  const gap = 10;
  const dynRows = Math.max(1, Math.ceil(rows.length / dynamicCols));
  const dynSvgW = dynamicCols * tileW + (dynamicCols - 1) * gap + 24;
  const dynSvgH = dynRows * tileH + (dynRows - 1) * gap + 24;

  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-lg border border-border bg-[#F5EFE6]/60 p-3 dark:bg-[#0D2C30]/60">
        {isSleman ? (
          <svg
            viewBox="0 0 530 305"
            className={cn("h-auto w-full select-none", compact && "max-h-[220px]")}
            role="img"
            aria-label="Peta skematik 8 kecamatan rujukan Kabupaten Sleman"
          >
            <defs>
              <pattern
                id="geo-grid"
                width="24"
                height="24"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M 24 0 L 0 0 0 24"
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity="0.06"
                  strokeWidth="1"
                />
              </pattern>
            </defs>
            <rect width="530" height="305" fill="url(#geo-grid)" />

            {DISTRICT_POLYGONS.map((poly) => {
              const row = rowMap.get(poly.kecamatan);
              const { fill, text } = getFillColor(row, colorMode);
              const isSelected = selectedKecamatan === poly.kecamatan;

              return (
                <g
                  key={poly.kecamatan}
                  data-testid={`geo-poly-${poly.kecamatan}`}
                  onClick={() =>
                    onSelectKecamatan(isSelected ? null : poly.kecamatan)
                  }
                  className="cursor-pointer transition-opacity hover:opacity-90"
                >
                  <polygon
                    points={poly.points}
                    fill={fill}
                    stroke={isSelected ? "#0F5C63" : "#FFFFFF"}
                    strokeWidth={isSelected ? 4 : 2}
                    strokeLinejoin="round"
                  />
                  <title>
                    {row
                      ? `${row.kecamatan} (${row.kode_wilayah}): ${row.jml_kasus} kasus · Rata skor ${formatDecimal(row.rata_skor)}% · Risiko tinggi ${row.jml_risiko_tinggi} · Kategori ${row.kategori}`
                      : poly.kecamatan}
                  </title>
                  <text
                    x={poly.labelX}
                    y={poly.labelY - 4}
                    textAnchor="middle"
                    fill={text}
                    fontSize="12"
                    fontWeight="700"
                    className="pointer-events-none"
                  >
                    {poly.kecamatan}
                  </text>
                  <text
                    x={poly.labelX}
                    y={poly.labelY + 13}
                    textAnchor="middle"
                    fill={text}
                    fontSize="11"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="600"
                    className="pointer-events-none"
                  >
                    {row && row.jml_kasus > 0
                      ? colorMode === "JML_RISIKO_TINGGI"
                        ? `${row.jml_risiko_tinggi} RT`
                        : `${formatDecimal(row.rata_skor)}%`
                      : "Kosong"}
                  </text>
                </g>
              );
            })}
          </svg>
        ) : (
          <svg
            viewBox={`0 0 ${dynSvgW} ${dynSvgH}`}
            className={cn("h-auto w-full select-none", compact && "max-h-[220px]")}
            role="img"
            aria-label="Peta skematik zonasi kecamatan rujukan"
          >
            {rows.map((row, idx) => {
              const col = idx % dynamicCols;
              const r = Math.floor(idx / dynamicCols);
              const x = 12 + col * (tileW + gap);
              const y = 12 + r * (tileH + gap);
              const { fill, text } = getFillColor(row, colorMode);
              const isSelected = selectedKecamatan === row.kecamatan;

              return (
                <g
                  key={row.kecamatan}
                  data-testid={`geo-poly-${row.kecamatan}`}
                  onClick={() =>
                    onSelectKecamatan(isSelected ? null : row.kecamatan)
                  }
                  className="cursor-pointer transition-opacity hover:opacity-90"
                >
                  <rect
                    x={x}
                    y={y}
                    width={tileW}
                    height={tileH}
                    rx={10}
                    fill={fill}
                    stroke={isSelected ? "#0F5C63" : "#FFFFFF"}
                    strokeWidth={isSelected ? 3.5 : 2}
                  />
                  <title>
                    {`${row.kecamatan} (${row.kode_wilayah}): ${row.jml_kasus} kasus · Rata skor ${formatDecimal(row.rata_skor)}% · Risiko tinggi ${row.jml_risiko_tinggi} · Kategori ${row.kategori}`}
                  </title>
                  <text
                    x={x + tileW / 2}
                    y={y + 30}
                    textAnchor="middle"
                    fill={text}
                    fontSize="12"
                    fontWeight="700"
                    className="pointer-events-none"
                  >
                    {row.kecamatan}
                  </text>
                  <text
                    x={x + tileW / 2}
                    y={y + 50}
                    textAnchor="middle"
                    fill={text}
                    fontSize="11"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="600"
                    className="pointer-events-none"
                  >
                    {row.jml_kasus > 0
                      ? colorMode === "JML_RISIKO_TINGGI"
                        ? `${row.jml_risiko_tinggi} RT`
                        : `${formatDecimal(row.rata_skor)}%`
                      : "Kosong"}
                  </text>
                </g>
              );
            })}
          </svg>
        )}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        {colorMode === "RATA_SKOR" ? (
          <>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-xs bg-[#3E9B6B]" />
              Hijau (≥ Batas Lengkap)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-xs bg-[#E9B44C]" />
              Kuning (≥ Batas Kuning)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-xs bg-[#C0392B]" />
              Merah (&lt; Batas Kuning)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-xs bg-[#D1D5DB]" />
              Tidak ada data
            </span>
          </>
        ) : (
          <>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-xs bg-[#3E9B6B]" />0 Kasus Risiko Tinggi
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-xs bg-[#E9B44C]" />1 Kasus
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-xs bg-[#E4572E]" />2 Kasus
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-xs bg-[#C0392B]" />≥3 Kasus
            </span>
          </>
        )}
      </div>
    </div>
  );
}
