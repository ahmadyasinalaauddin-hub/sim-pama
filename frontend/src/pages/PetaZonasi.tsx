import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, FileSpreadsheet, Globe2, Layers, MapPin, Upload } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import BmkgLeafletMap, {
  type BmkgMetric,
} from "@/components/geo/BmkgLeafletMap";
import ShpChoroplethMap, {
  type DiseaseCountRow,
  type DiseaseMetric,
  type GeoJsonCollection,
} from "@/components/geo/ShpChoroplethMap";
import SlemanSchematicMap, {
  type GeoColorMode,
} from "@/components/geo/SlemanSchematicMap";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { apiGet } from "@/lib/api";
import { formatDecimal } from "@/lib/calculations";
import { cn } from "@/lib/utils";
import type { GeoRow, KategoriZonasi } from "@/types/simpama";

interface GeoDistrictsResponse {
  rows: GeoRow[];
  total: GeoRow;
  batas_lengkap: number;
  batas_kuning: number;
}

interface CustomLayerResponse {
  map_filename: string | null;
  geojson: GeoJsonCollection | null;
  disease_filename: string | null;
  diseases: DiseaseCountRow[];
}

function kategoriBadgeClass(kategori: KategoriZonasi): string {
  if (kategori === "Hijau") {
    return "bg-[#3E9B6B]/15 text-[#1E6B43] border-[#3E9B6B]/30 dark:text-[#86EFAC]";
  }
  if (kategori === "Kuning") {
    return "bg-[#E9B44C]/20 text-[#8A6112] border-[#E9B44C]/40 dark:text-[#FDE68A]";
  }
  if (kategori === "Merah") {
    return "bg-[#C0392B]/15 text-[#96281B] border-[#C0392B]/30 dark:text-[#FCA5A5]";
  }
  return "bg-muted text-muted-foreground border-border";
}

export default function PetaZonasi() {
  const queryClient = useQueryClient();
  const [colorMode, setColorMode] = useState<GeoColorMode>("RATA_SKOR");
  const [selectedKecamatan, setSelectedKecamatan] = useState<string | null>(
    null,
  );
  const [bmkgMetric, setBmkgMetric] = useState<BmkgMetric>("RATA_SKOR");
  const [diseaseMetric, setDiseaseMetric] =
    useState<DiseaseMetric>("total_kasus");
  const [selectedShpDistrict, setSelectedShpDistrict] = useState<string | null>(
    null,
  );
  const [uploadingMap, setUploadingMap] = useState(false);
  const [uploadingDisease, setUploadingDisease] = useState(false);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["geo-districts"],
    queryFn: () => apiGet<GeoDistrictsResponse>("/geo/districts"),
  });

  const { data: customLayer } = useQuery({
    queryKey: ["geo-custom-layer"],
    queryFn: () => apiGet<CustomLayerResponse>("/geo/custom-layer"),
  });

  const rows = data?.rows ?? [];
  const total = data?.total;

  const selectedRow = useMemo(
    () => rows.find((r) => r.kecamatan === selectedKecamatan) ?? null,
    [rows, selectedKecamatan],
  );

  const selectedDiseaseRow = useMemo(() => {
    if (!selectedShpDistrict || !customLayer?.diseases) return null;
    return (
      customLayer.diseases.find(
        (d) =>
          d.kecamatan.trim().toLowerCase() ===
          selectedShpDistrict.trim().toLowerCase(),
      ) ?? null
    );
  }, [selectedShpDistrict, customLayer]);

  const handleUploadFile = async (
    endpoint: "/api/geo/upload-map" | "/api/geo/upload-disease",
    file: File,
    setBusy: (v: boolean) => void,
    successLabel: string,
  ) => {
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(endpoint, { method: "POST", body: fd });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: "Gagal unggah." }));
        throw new Error(err.detail || "Gagal mengunggah file.");
      }
      await queryClient.invalidateQueries({ queryKey: ["geo-custom-layer"] });
      toast.success(successLabel);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengunggah file.");
    } finally {
      setBusy(false);
    }
  };

  const handleExportCsv = () => {
    window.open("/api/geo/export-csv", "_blank", "noopener,noreferrer");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-primary dark:text-[#D6EEEF] sm:text-3xl">
            Peta Zonasi & Sebaran Kasus VK (Geo)
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Unggah peta SHP QGIS dan data jumlah kasus Hipoglikemia neonatal, Ikterus neonatorum & Asfiksia
            (bayi kuning) untuk langsung menampilkan peta sebaran.
          </p>
        </div>

        <Button
          onClick={handleExportCsv}
          data-testid="btn-export-qgis-csv"
          className="gap-2 self-start sm:self-auto"
        >
          <Download className="h-4 w-4" />
          Ekspor CSV untuk QGIS
        </Button>
      </div>

      {/* Interactive BMKG-style Leaflet Map */}
      <Card className="border-t-4 border-t-[#14808A]">
        <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="font-heading flex items-center gap-2 text-lg text-primary dark:text-[#D6EEEF]">
            <Globe2 className="h-5 w-5 text-[#14808A]" />
            Peta Interaktif Geografis (Gaya BMKG)
          </CardTitle>

          <div className="flex flex-wrap items-center gap-1 rounded-md border border-border bg-muted/40 p-1">
            {(
              [
                ["RATA_SKOR", "Skor Mutu"],
                ["HIPOGLIKEMIA", "Hipoglikemia neonatal"],
                ["IKTERUS", "Ikterus neonatorum"],
                ["ASFIKSIA", "Asfiksia"],
                ["JML_RISIKO_TINGGI", "Risiko Tinggi"],
              ] as Array<[BmkgMetric, string]>
            ).map(([m, label]) => (
              <Button
                key={m}
                size="xs"
                variant={bmkgMetric === m ? "default" : "ghost"}
                onClick={() => setBmkgMetric(m)}
              >
                {label}
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent>
          <BmkgLeafletMap
            geoRows={rows}
            diseases={customLayer?.diseases ?? []}
            uploadedGeoJson={customLayer?.geojson ?? null}
            metric={bmkgMetric}
            selectedKecamatan={selectedKecamatan}
            onSelectKecamatan={setSelectedKecamatan}
          />
        </CardContent>
      </Card>

      {/* Upload 2 Files: SHP Map + SC & Ikterus Disease Counts */}
      <Card className="border-t-4 border-t-primary">
        <CardHeader className="pb-3">
          <CardTitle className="font-heading flex items-center gap-2 text-lg text-primary dark:text-[#D6EEEF]">
            <Upload className="h-5 w-5 text-accent" />
            Impor Peta QGIS (.shp / .zip / .geojson) & Data Kasus VK
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-1.5 rounded-lg border border-border bg-muted/25 p-3.5">
              <Label htmlFor="upload-qgis-shp" className="font-semibold">
                1. File Peta dari QGIS (.zip berisi .shp+.dbf, .shp, atau .geojson)
              </Label>
              <Input
                id="upload-qgis-shp"
                type="file"
                accept=".zip,.shp,.geojson,.json"
                disabled={uploadingMap}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    void handleUploadFile(
                      "/api/geo/upload-map",
                      f,
                      setUploadingMap,
                      `Peta ${f.name} berhasil dimuat.`,
                    );
                  }
                }}
              />
              <p className="text-xs text-muted-foreground">
                {uploadingMap
                  ? "Memproses geometri peta..."
                  : customLayer?.map_filename
                    ? `Aktif: ${customLayer.map_filename} (${customLayer.geojson?.features.length ?? 0} wilayah)`
                    : "Tip: Zip file .shp dan .dbf dari QGIS agar nama kecamatan terbaca otomatis."}
              </p>
            </div>

            <div className="space-y-1.5 rounded-lg border border-border bg-muted/25 p-3.5">
              <Label htmlFor="upload-disease-xlsx" className="font-semibold">
                2. Data Jumlah Penyakit Hipoglikemia neonatal, Ikterus neonatorum & Asfiksia (.xlsx / .csv)
              </Label>
              <Input
                id="upload-disease-xlsx"
                type="file"
                accept=".xlsx,.csv"
                disabled={uploadingDisease}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    void handleUploadFile(
                      "/api/geo/upload-disease",
                      f,
                      setUploadingDisease,
                      `Data penyakit ${f.name} berhasil dimuat.`,
                    );
                  }
                }}
              />
              <p className="text-xs text-muted-foreground">
                {uploadingDisease
                  ? "Membaca data SC & Ikterus Neonatorum..."
                  : customLayer?.disease_filename
                    ? `Aktif: ${customLayer.disease_filename} (${customLayer.diseases.length} kecamatan)`
                    : "Mendukung tabel rekap (Kecamatan, SC, Ikterus) atau file data audit per pasien."}
              </p>
            </div>
          </div>

          {customLayer?.geojson && (
            <div className="space-y-3 pt-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-primary dark:text-[#D6EEEF]">
                  <FileSpreadsheet className="h-4 w-4" />
                  Peta Sebaran Kasus SHP ({customLayer.map_filename})
                </div>
                <div className="flex items-center gap-1 rounded-md border border-border bg-muted/40 p-1">
                  {(
                    [
                      ["total_kasus", "Total Kasus"],
                      ["sc_count", "Hipoglikemia neonatal"],
                      ["ikterus_count", "Ikterus Neonatorum"],
                    ] as Array<[DiseaseMetric, string]>
                  ).map(([m, label]) => (
                    <Button
                      key={m}
                      size="xs"
                      variant={diseaseMetric === m ? "default" : "ghost"}
                      onClick={() => setDiseaseMetric(m)}
                    >
                      {label}
                    </Button>
                  ))}
                </div>
              </div>

              <ShpChoroplethMap
                geojson={customLayer.geojson}
                diseases={customLayer.diseases}
                metric={diseaseMetric}
                selectedName={selectedShpDistrict}
                onSelectName={setSelectedShpDistrict}
              />

              {selectedShpDistrict && (
                <div className="rounded-lg border border-primary/25 bg-primary/5 px-4 py-2.5 text-xs">
                  <strong>{selectedShpDistrict}</strong>:{" "}
                  {selectedDiseaseRow
                    ? `SC = ${selectedDiseaseRow.sc_count} kasus · Ikterus Neonatorum (Bayi Kuning) = ${selectedDiseaseRow.ikterus_count} kasus · Total = ${selectedDiseaseRow.total_kasus} kasus`
                    : "Belum ada data penyakit untuk kecamatan ini."}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Schematic Map + District Detail */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="font-heading flex items-center gap-2 text-lg text-primary dark:text-[#D6EEEF]">
              <MapPin className="h-5 w-5 text-accent" />
              Peta Skematik Zonasi Mutu ({rows.length} Kecamatan)
            </CardTitle>

            <div className="flex items-center gap-1.5 rounded-md border border-border bg-muted/40 p-1">
              <Button
                size="xs"
                variant={colorMode === "RATA_SKOR" ? "default" : "ghost"}
                onClick={() => setColorMode("RATA_SKOR")}
                data-testid="btn-geo-mode-skor"
              >
                Rata-rata Skor
              </Button>
              <Button
                size="xs"
                variant={colorMode === "JML_RISIKO_TINGGI" ? "default" : "ghost"}
                onClick={() => setColorMode("JML_RISIKO_TINGGI")}
                data-testid="btn-geo-mode-risiko"
              >
                Risiko Tinggi
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="h-[280px] animate-pulse rounded-lg bg-muted/60" />
            ) : isError ? (
              <div className="p-8 text-center text-sm text-destructive">
                Gagal memuat data zonasi kecamatan.
              </div>
            ) : (
              <SlemanSchematicMap
                rows={rows}
                colorMode={colorMode}
                selectedKecamatan={selectedKecamatan}
                onSelectKecamatan={setSelectedKecamatan}
              />
            )}
          </CardContent>
        </Card>

        {/* Selected District Detail + QGIS Guide */}
        <div className="space-y-4">
          <Card data-testid="card-geo-detail">
            <CardHeader className="pb-2">
              <CardTitle className="font-heading text-base text-primary dark:text-[#D6EEEF]">
                {selectedRow
                  ? `Detail Kecamatan ${selectedRow.kecamatan}`
                  : "Detail Wilayah"}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-sm">
              {selectedRow ? (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Kode Wilayah</span>
                    <span className="font-mono font-semibold">
                      {selectedRow.kode_wilayah}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Kategori</span>
                    <Badge
                      variant="outline"
                      className={kategoriBadgeClass(selectedRow.kategori)}
                    >
                      {selectedRow.kategori}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Jumlah Kasus</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {selectedRow.jml_kasus}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Rata-rata Skor</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {formatDecimal(selectedRow.rata_skor)}%
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">
                      Berkas Tidak Lengkap
                    </span>
                    <span className="font-mono font-semibold tabular-nums">
                      {selectedRow.jml_tidak_lengkap} (
                      {formatDecimal(selectedRow.pct_tidak_lengkap)}%)
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">
                      Kasus Risiko Tinggi
                    </span>
                    <span className="font-mono font-semibold tabular-nums">
                      {selectedRow.jml_risiko_tinggi}
                    </span>
                  </div>
                </>
              ) : (
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Klik salah satu kecamatan pada peta atau tabel untuk melihat
                  ringkasan mutu dan kasus risiko tinggi di wilayah tersebut.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="font-heading flex items-center gap-2 text-base text-primary dark:text-[#D6EEEF]">
                <Layers className="h-4 w-4 text-primary" />
                5 Langkah Join di QGIS
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-muted-foreground">
                <li>
                  Siapkan layer batas kecamatan (BPS / Ina-Geoportal) dengan
                  atribut kode atau nama yang cocok.
                </li>
                <li>
                  Simpan CSV, lalu{" "}
                  <strong>Layer &gt; Add Layer &gt; Add Delimited Text Layer</strong>{" "}
                  (tanpa geometri).
                </li>
                <li>
                  Klik dua kali layer kecamatan &gt; <strong>Joins</strong> &gt;
                  tambahkan CSV (join field = <code>KODE_WILAYAH</code> atau{" "}
                  <code>KECAMATAN</code>).
                </li>
                <li>
                  <strong>Symbology &gt; Graduated</strong>, pilih kolom{" "}
                  <code>RATA_SKOR</code> atau <code>JML_RISIKO_TINGGI</code>,
                  gradasi hijau–merah.
                </li>
                <li>
                  Tambahkan titik lokasi RS, lalu{" "}
                  <strong>Project &gt; New Print Layout</strong> (judul, legenda,
                  skala, arah utara).
                </li>
              </ol>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Geo Table */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="font-heading text-lg text-primary dark:text-[#D6EEEF]">
            Tabel Zonasi Per Kecamatan (Format QGIS)
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="space-y-2 p-6">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-10 animate-pulse rounded-md bg-muted/60"
                />
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead>KODE_WILAYAH</TableHead>
                    <TableHead>KECAMATAN</TableHead>
                    <TableHead className="text-right">JML_KASUS</TableHead>
                    <TableHead className="text-right">RATA_SKOR</TableHead>
                    <TableHead className="text-right">
                      JML_TIDAK_LENGKAP
                    </TableHead>
                    <TableHead className="text-right">
                      JML_RISIKO_TINGGI
                    </TableHead>
                    <TableHead className="text-right">
                      PCT_TIDAK_LENGKAP
                    </TableHead>
                    <TableHead>KATEGORI</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row) => {
                    const isSelected = selectedKecamatan === row.kecamatan;
                    return (
                      <TableRow
                        key={row.kode_wilayah}
                        data-testid={`geo-row-${row.kode_wilayah}`}
                        onClick={() =>
                          setSelectedKecamatan(
                            isSelected ? null : row.kecamatan,
                          )
                        }
                        className={cn(
                          "cursor-pointer",
                          isSelected && "bg-primary/8",
                        )}
                      >
                        <TableCell className="font-mono font-semibold">
                          {row.kode_wilayah}
                        </TableCell>
                        <TableCell className="font-medium">
                          {row.kecamatan}
                        </TableCell>
                        <TableCell className="text-right font-mono tabular-nums">
                          {row.jml_kasus}
                        </TableCell>
                        <TableCell className="text-right font-mono tabular-nums">
                          {formatDecimal(row.rata_skor)}
                        </TableCell>
                        <TableCell className="text-right font-mono tabular-nums">
                          {row.jml_tidak_lengkap}
                        </TableCell>
                        <TableCell className="text-right font-mono tabular-nums">
                          {row.jml_risiko_tinggi}
                        </TableCell>
                        <TableCell className="text-right font-mono tabular-nums">
                          {formatDecimal(row.pct_tidak_lengkap)}%
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={kategoriBadgeClass(row.kategori)}
                          >
                            {row.kategori}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {total && (
                    <TableRow
                      data-testid="geo-row-TOTAL"
                      className="bg-muted/50 font-semibold"
                    >
                      <TableCell className="font-mono">TOTAL</TableCell>
                      <TableCell>{total.kecamatan}</TableCell>
                      <TableCell className="text-right font-mono tabular-nums">
                        {total.jml_kasus}
                      </TableCell>
                      <TableCell className="text-right font-mono tabular-nums">
                        {formatDecimal(total.rata_skor)}
                      </TableCell>
                      <TableCell className="text-right font-mono tabular-nums">
                        {total.jml_tidak_lengkap}
                      </TableCell>
                      <TableCell className="text-right font-mono tabular-nums">
                        {total.jml_risiko_tinggi}
                      </TableCell>
                      <TableCell className="text-right font-mono tabular-nums">
                        {formatDecimal(total.pct_tidak_lengkap)}%
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={kategoriBadgeClass(total.kategori)}
                        >
                          {total.kategori}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
