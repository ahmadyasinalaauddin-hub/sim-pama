import { useQuery } from "@tanstack/react-query";
import { Download, Layers, MapPin } from "lucide-react";
import { useMemo, useState } from "react";
import SlemanSchematicMap, {
  type GeoColorMode,
} from "@/components/geo/SlemanSchematicMap";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  const [colorMode, setColorMode] = useState<GeoColorMode>("RATA_SKOR");
  const [selectedKecamatan, setSelectedKecamatan] = useState<string | null>(
    null,
  );

  const { data, isLoading, isError } = useQuery({
    queryKey: ["geo-districts"],
    queryFn: () => apiGet<GeoDistrictsResponse>("/geo/districts"),
  });

  const rows = data?.rows ?? [];
  const total = data?.total;

  const selectedRow = useMemo(
    () => rows.find((r) => r.kecamatan === selectedKecamatan) ?? null,
    [rows, selectedKecamatan],
  );

  const handleExportCsv = () => {
    window.open("/api/geo/export-csv", "_blank", "noopener,noreferrer");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-primary dark:text-[#D6EEEF] sm:text-3xl">
            Peta Zonasi Rujukan (Geo)
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Agregasi mutu kelengkapan RM dan kasus risiko tinggi per kecamatan
            rujukan di Kabupaten Sleman, siap ekspor ke QGIS.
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

      {/* Map + District Detail */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="font-heading flex items-center gap-2 text-lg text-primary dark:text-[#D6EEEF]">
              <MapPin className="h-5 w-5 text-accent" />
              Peta Skematik 8 Kecamatan Sleman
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
