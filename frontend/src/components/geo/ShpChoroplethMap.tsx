import { useMemo } from "react";
import { cn } from "@/lib/utils";

export interface GeoJsonFeature {
  type: "Feature";
  properties: Record<string, unknown>;
  geometry: {
    type: "Polygon" | "MultiPolygon" | string;
    coordinates: unknown;
  } | null;
}

export interface GeoJsonCollection {
  type: "FeatureCollection";
  features: GeoJsonFeature[];
}

export interface DiseaseCountRow {
  kecamatan: string;
  sc_count: number;
  ikterus_count: number;
  total_kasus: number;
}

export type DiseaseMetric = "total_kasus" | "sc_count" | "ikterus_count";

interface ShpChoroplethMapProps {
  geojson: GeoJsonCollection;
  diseases: DiseaseCountRow[];
  metric: DiseaseMetric;
  selectedName: string | null;
  onSelectName: (name: string | null) => void;
}

function iterPolygons(geom: GeoJsonFeature["geometry"]): number[][][][] {
  if (!geom || !geom.coordinates) return [];
  if (geom.type === "Polygon") {
    return [geom.coordinates as number[][][]];
  }
  if (geom.type === "MultiPolygon") {
    return geom.coordinates as number[][][][];
  }
  return [];
}

function getColor(val: number, maxVal: number): { fill: string; text: string } {
  if (val <= 0 || maxVal <= 0) {
    return { fill: "#E5E7EB", text: "#374151" };
  }
  const ratio = val / maxVal;
  if (ratio >= 0.75) return { fill: "#C0392B", text: "#FFFFFF" };
  if (ratio >= 0.5) return { fill: "#E4572E", text: "#FFFFFF" };
  if (ratio >= 0.25) return { fill: "#E9B44C", text: "#1F2A2E" };
  return { fill: "#3E9B6B", text: "#FFFFFF" };
}

export default function ShpChoroplethMap({
  geojson,
  diseases,
  metric,
  selectedName,
  onSelectName,
}: ShpChoroplethMapProps) {
  const diseaseMap = useMemo(() => {
    const map = new Map<string, DiseaseCountRow>();
    for (const d of diseases) {
      map.set(d.kecamatan.trim().toLowerCase(), d);
    }
    return map;
  }, [diseases]);

  const projected = useMemo(() => {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (const f of geojson.features) {
      for (const poly of iterPolygons(f.geometry)) {
        for (const ring of poly) {
          for (const pt of ring) {
            if (pt.length < 2) continue;
            const [x, y] = pt;
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
    }

    const svgW = 640;
    const svgH = 420;
    const pad = 22;
    const spanX = Math.max(1e-9, maxX - minX);
    const spanY = Math.max(1e-9, maxY - minY);
    const scale = Math.min((svgW - pad * 2) / spanX, (svgH - pad * 2) / spanY);
    const offsetX = (svgW - spanX * scale) / 2;
    const offsetY = (svgH - spanY * scale) / 2;

    const project = (x: number, y: number): [number, number] => [
      offsetX + (x - minX) * scale,
      svgH - (offsetY + (y - minY) * scale),
    ];

    let maxMetricVal = 0;
    const items = geojson.features.map((f, idx) => {
      const name = String(f.properties?._kecamatan || `Wilayah ${idx + 1}`);
      const dRow = diseaseMap.get(name.trim().toLowerCase());
      const val = dRow ? dRow[metric] : 0;
      if (val > maxMetricVal) maxMetricVal = val;

      const paths: string[] = [];
      let sumX = 0;
      let sumY = 0;
      let countPt = 0;

      for (const poly of iterPolygons(f.geometry)) {
        for (const ring of poly) {
          if (ring.length === 0) continue;
          const cmds = ring.map((pt, pIdx) => {
            const [px, py] = project(pt[0], pt[1]);
            if (pIdx === 0 || pIdx % 2 === 0) {
              sumX += px;
              sumY += py;
              countPt += 1;
            }
            return `${pIdx === 0 ? "M" : "L"}${px.toFixed(1)},${py.toFixed(1)}`;
          });
          paths.push(`${cmds.join(" ")} Z`);
        }
      }

      return {
        key: `${name}-${idx}`,
        name,
        dRow,
        val,
        pathD: paths.join(" "),
        cx: countPt > 0 ? sumX / countPt : svgW / 2,
        cy: countPt > 0 ? sumY / countPt : svgH / 2,
      };
    });

    return { items, maxMetricVal, svgW, svgH };
  }, [geojson, diseaseMap, metric]);

  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-lg border border-border bg-[#F5EFE6]/60 p-2 dark:bg-[#0D2C30]/60">
        <svg
          viewBox={`0 0 ${projected.svgW} ${projected.svgH}`}
          className="h-auto max-h-[440px] w-full select-none"
          role="img"
          aria-label="Peta Choropleth Shapefile QGIS"
        >
          {projected.items.map((item) => {
            const { fill, text } = getColor(item.val, projected.maxMetricVal);
            const isSelected = selectedName === item.name;
            return (
              <g
                key={item.key}
                onClick={() => onSelectName(isSelected ? null : item.name)}
                className={cn("cursor-pointer transition-opacity hover:opacity-90")}
              >
                <path
                  d={item.pathD}
                  fill={fill}
                  fillRule="evenodd"
                  stroke={isSelected ? "#0F5C63" : "#FFFFFF"}
                  strokeWidth={isSelected ? 3 : 1.5}
                />
                <title>
                  {item.dRow
                    ? `${item.name}: SC = ${item.dRow.sc_count}, Ikterus Neonatorum = ${item.dRow.ikterus_count}, Total = ${item.dRow.total_kasus}`
                    : `${item.name}: Belum ada data penyakit`}
                </title>
                <text
                  x={item.cx}
                  y={item.cy - 2}
                  textAnchor="middle"
                  fill={text}
                  fontSize="10"
                  fontWeight="700"
                  className="pointer-events-none"
                >
                  {item.name}
                </text>
                {item.dRow && (
                  <text
                    x={item.cx}
                    y={item.cy + 11}
                    textAnchor="middle"
                    fill={text}
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="600"
                    className="pointer-events-none"
                  >
                    {item.val} kasus
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-xs bg-[#E5E7EB]" />0 / Tidak ada data
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-xs bg-[#3E9B6B]" />
          Rendah
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-xs bg-[#E9B44C]" />
          Sedang
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-xs bg-[#E4572E]" />
          Tinggi
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-xs bg-[#C0392B]" />
          Sangat Tinggi
        </span>
      </div>
    </div>
  );
}
