import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useMemo, useRef, useState } from "react";
import type {
  DiseaseCountRow,
  GeoJsonCollection,
} from "@/components/geo/ShpChoroplethMap";
import { Button } from "@/components/ui/button";
import { formatDecimal } from "@/lib/calculations";
import type { GeoRow } from "@/types/simpama";

export type BmkgMetric =
  | "RATA_SKOR"
  | "HIPOGLIKEMIA"
  | "IKTERUS"
  | "ASFIKSIA"
  | "JML_RISIKO_TINGGI";

export type BasemapType = "osm" | "satellite" | "dark";

interface BmkgLeafletMapProps {
  geoRows: GeoRow[];
  diseases: DiseaseCountRow[];
  uploadedGeoJson: GeoJsonCollection | null;
  metric: BmkgMetric;
  selectedKecamatan: string | null;
  onSelectKecamatan: (kec: string | null) => void;
}

// Built-in coordinates for 14 Kota Yogyakarta + 8 Sleman districts
const DISTRICT_COORDS: Record<string, [number, number]> = {
  // Kota Yogyakarta
  tegalrejo: [-7.7815, 110.3548],
  jetis: [-7.7833, 110.3653],
  gondokusuman: [-7.7848, 110.3832],
  danurejan: [-7.7918, 110.3728],
  gedongtengen: [-7.7905, 110.3601],
  ngampilan: [-7.8007, 110.3578],
  wirobrajan: [-7.7995, 110.3485],
  mantrijeron: [-7.8165, 110.3585],
  kraton: [-7.8085, 110.3642],
  gondomanan: [-7.8012, 110.3698],
  pakualaman: [-7.8015, 110.3765],
  mergangsan: [-7.8162, 110.3738],
  umbulharjo: [-7.8142, 110.3915],
  kotagede: [-7.8268, 110.3995],
  // Kabupaten Sleman
  sleman: [-7.7161, 110.3556],
  ngaglik: [-7.7186, 110.4021],
  mlati: [-7.7428, 110.3595],
  depok: [-7.7689, 110.4095],
  godean: [-7.7697, 110.2939],
  gamping: [-7.7931, 110.3194],
  kalasan: [-7.7667, 110.4722],
  berbah: [-7.8089, 110.4494],
};

function makeHexPolygon(lat: number, lng: number, rLat = 0.0085, rLng = 0.0095): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i + Math.PI / 6;
    pts.push([lat + rLat * Math.sin(angle), lng + rLng * Math.cos(angle)]);
  }
  return pts;
}

function isWgs84GeoJson(gj: GeoJsonCollection | null): boolean {
  if (!gj || gj.features.length === 0) return false;
  for (const f of gj.features) {
    if (!f.geometry || !f.geometry.coordinates) continue;
    const flat = JSON.stringify(f.geometry.coordinates);
    const nums = flat.match(/-?\d+(\.\d+)?/g);
    if (!nums || nums.length < 2) continue;
    const x = Number(nums[0]);
    const y = Number(nums[1]);
    return Math.abs(x) <= 180 && Math.abs(y) <= 90;
  }
  return false;
}

function getZoneColor(
  geoRow: GeoRow | undefined,
  disRow: DiseaseCountRow | undefined,
  metric: BmkgMetric,
): string {
  if (metric === "HIPOGLIKEMIA") {
    const v = geoRow?.jml_hipoglikemia ?? disRow?.sc_count ?? 0;
    if (v >= 4) return "#C0392B";
    if (v >= 2) return "#E4572E";
    if (v >= 1) return "#E9B44C";
    return "#3E9B6B";
  }
  if (metric === "IKTERUS") {
    const v = geoRow?.jml_ikterus ?? disRow?.ikterus_count ?? 0;
    if (v >= 4) return "#C0392B";
    if (v >= 2) return "#E4572E";
    if (v >= 1) return "#E9B44C";
    return "#3E9B6B";
  }
  if (metric === "ASFIKSIA") {
    const v = geoRow?.jml_asfiksia ?? 0;
    if (v >= 4) return "#C0392B";
    if (v >= 2) return "#E4572E";
    if (v >= 1) return "#E9B44C";
    return "#3E9B6B";
  }
  if (metric === "JML_RISIKO_TINGGI") {
    const v = geoRow?.jml_risiko_tinggi ?? 0;
    if (v >= 3) return "#C0392B";
    if (v === 2) return "#E4572E";
    if (v === 1) return "#E9B44C";
    return "#3E9B6B";
  }
  if (!geoRow || geoRow.jml_kasus === 0) return "#9CA3AF";
  if (geoRow.kategori === "Hijau") return "#3E9B6B";
  if (geoRow.kategori === "Kuning") return "#E9B44C";
  return "#C0392B";
}

const TILE_LAYERS: Record<BasemapType, { url: string; attr: string }> = {
  osm: {
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attr: "&copy; OpenStreetMap contributors",
  },
  satellite: {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attr: "&copy; Esri World Imagery",
  },
  dark: {
    url: "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
    attr: "&copy; OpenStreetMap &copy; CARTO",
  },
};

export default function BmkgLeafletMap({
  geoRows,
  diseases,
  uploadedGeoJson,
  metric,
  selectedKecamatan,
  onSelectKecamatan,
}: BmkgLeafletMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileRef = useRef<L.TileLayer | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const [basemap, setBasemap] = useState<BasemapType>("osm");

  const geoMap = useMemo(
    () => new Map(geoRows.map((r) => [r.kecamatan.trim().toLowerCase(), r])),
    [geoRows],
  );
  const disMap = useMemo(
    () => new Map(diseases.map((d) => [d.kecamatan.trim().toLowerCase(), d])),
    [diseases],
  );

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [-7.7956, 110.3695],
      zoom: 12,
      zoomControl: true,
    });

    const tile = L.tileLayer(TILE_LAYERS.osm.url, {
      attribution: TILE_LAYERS.osm.attr,
      maxZoom: 18,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);

    mapRef.current = map;
    tileRef.current = tile;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      tileRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Switch basemap
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileRef.current) {
      map.removeLayer(tileRef.current);
    }
    const cfg = TILE_LAYERS[basemap];
    tileRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attr,
      maxZoom: 18,
    }).addTo(map);
  }, [basemap]);

  // Render polygons & markers
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const bounds = L.latLngBounds([]);

    const buildPopupHtml = (name: string) => {
      const key = name.trim().toLowerCase();
      const gr = geoMap.get(key);
      const dr = disMap.get(key);
      return `
        <div style="font-family: sans-serif; min-width: 180px; font-size: 12px;">
          <div style="font-weight: 700; font-size: 13px; color: #0F5C63; margin-bottom: 4px;">
            Kec. ${name}
          </div>
          <div>Total Kasus Audit: <b>${gr?.jml_kasus ?? dr?.total_kasus ?? 0}</b></div>
          <div>Rata-rata Skor: <b>${gr ? `${formatDecimal(gr.rata_skor)}%` : "—"}</b> (${gr?.kategori ?? "Tidak ada data"})</div>
          <div>Hipoglikemia neonatal: <b>${gr?.jml_hipoglikemia ?? dr?.sc_count ?? 0}</b></div>
          <div>Ikterus neonatorum: <b>${gr?.jml_ikterus ?? dr?.ikterus_count ?? 0}</b></div>
          <div>Asfiksia: <b>${gr?.jml_asfiksia ?? 0}</b></div>
          <div>Risiko Tinggi: <b>${gr?.jml_risiko_tinggi ?? 0}</b></div>
        </div>
      `;
    };

    if (uploadedGeoJson && isWgs84GeoJson(uploadedGeoJson)) {
      const gjLayer = L.geoJSON(uploadedGeoJson as unknown as GeoJSON.GeoJsonObject, {
        style: (feature) => {
          const name = String(feature?.properties?._kecamatan || "");
          const key = name.trim().toLowerCase();
          const gr = geoMap.get(key);
          const dr = disMap.get(key);
          const color = getZoneColor(gr, dr, metric);
          const isSel = selectedKecamatan?.toLowerCase() === key;
          return {
            color: isSel ? "#0F5C63" : "#FFFFFF",
            weight: isSel ? 3 : 1.5,
            fillColor: color,
            fillOpacity: 0.65,
          };
        },
        onEachFeature: (feature, layer) => {
          const name = String(feature?.properties?._kecamatan || "Wilayah");
          layer.bindPopup(buildPopupHtml(name));
          layer.on("click", () => {
            onSelectKecamatan(name);
          });
        },
      });
      gjLayer.addTo(group);
      const b = gjLayer.getBounds();
      if (b.isValid()) bounds.extend(b);
    } else {
      // Render built-in polygons & BMKG-style circular markers for active districts
      const names = new Set<string>();
      for (const r of geoRows) names.add(r.kecamatan);
      for (const d of diseases) names.add(d.kecamatan);

      for (const name of names) {
        const key = name.trim().toLowerCase();
        const coords = DISTRICT_COORDS[key];
        if (!coords) continue;

        const gr = geoMap.get(key);
        const dr = disMap.get(key);
        const color = getZoneColor(gr, dr, metric);
        const isSel = selectedKecamatan?.toLowerCase() === key;
        const hexPts = makeHexPolygon(coords[0], coords[1]);

        const poly = L.polygon(hexPts, {
          color: isSel ? "#0F5C63" : "#FFFFFF",
          weight: isSel ? 3 : 1.5,
          fillColor: color,
          fillOpacity: 0.62,
        })
          .bindPopup(buildPopupHtml(name))
          .on("click", () => onSelectKecamatan(name));

        poly.addTo(group);

        const labelVal =
          metric === "HIPOGLIKEMIA"
            ? `${gr?.jml_hipoglikemia ?? dr?.sc_count ?? 0} Hipo`
            : metric === "IKTERUS"
              ? `${gr?.jml_ikterus ?? dr?.ikterus_count ?? 0} Ikt`
              : metric === "ASFIKSIA"
                ? `${gr?.jml_asfiksia ?? 0} Asf`
                : metric === "JML_RISIKO_TINGGI"
                  ? `${gr?.jml_risiko_tinggi ?? 0} RT`
                  : gr && gr.jml_kasus > 0
                    ? `${formatDecimal(gr.rata_skor)}%`
                    : "0";

        const marker = L.marker(coords, {
          interactive: false,
          icon: L.divIcon({
            className: "",
            html: `<div style="transform:translate(-50%,-50%);text-align:center;pointer-events:none;text-shadow:0 1px 3px rgba(0,0,0,0.75);color:#fff;font-size:10px;font-weight:700;line-height:1.1;white-space:nowrap;">${name}<br/><span style="font-family:monospace;font-size:10px;">${labelVal}</span></div>`,
          }),
        });
        marker.addTo(group);

        bounds.extend(coords);
      }
    }

    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 13 });
    }
  }, [geoRows, diseases, uploadedGeoJson, metric, selectedKecamatan, geoMap, disMap, onSelectKecamatan]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">
          Peta Interaktif Geografis (Klik wilayah untuk detail kasus & skor)
        </span>
        <div className="flex items-center gap-1 rounded-md border border-border bg-muted/40 p-1">
          {(
            [
              ["osm", "Peta Jalan"],
              ["satellite", "Satelit"],
              ["dark", "Gelap"],
            ] as Array<[BasemapType, string]>
          ).map(([b, label]) => (
            <Button
              key={b}
              size="xs"
              variant={basemap === b ? "default" : "ghost"}
              onClick={() => setBasemap(b)}
            >
              {label}
            </Button>
          ))}
        </div>
      </div>

      <div
        ref={containerRef}
        className="h-[430px] w-full overflow-hidden rounded-xl border border-border shadow-xs"
      />

      <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-xs bg-[#3E9B6B]" />
          Zona Hijau / Rendah
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-xs bg-[#E9B44C]" />
          Zona Kuning / Sedang
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-xs bg-[#E4572E]" />
          Tinggi
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-xs bg-[#C0392B]" />
          Zona Merah / Kritis
        </span>
      </div>
    </div>
  );
}
