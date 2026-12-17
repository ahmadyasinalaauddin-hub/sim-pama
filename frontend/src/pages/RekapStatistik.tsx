import { useQuery } from "@tanstack/react-query";
import { Download, Printer } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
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
import type { ParameterRef, StatsSummary } from "@/types/simpama";

export default function RekapStatistik() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["stats-summary"],
    queryFn: () => apiGet<StatsSummary>("/stats/summary"),
  });

  const { data: paramsData } = useQuery({
    queryKey: ["reference", "params"],
    queryFn: () => apiGet<ParameterRef>("/reference/params"),
  });

  const batas = paramsData?.batas_lengkap ?? 80;

  const exportCsv = () => {
    if (!data) return;
    const lines = [
      "Kode,Item,Komponen,Bobot,Jml_Lengkap,Jml_Diaudit,Pct_Lengkap,Keterangan",
      ...data.item_completeness.map(
        (r) =>
          `"${r.kode}","${r.item}","${r.komponen}",${r.bobot},${r.jml_lengkap},${r.jml_diaudit},${r.pct_lengkap},"${r.keterangan}"`,
      ),
    ];
    const blob = new Blob([lines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "rekap-statistik-simpama.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-primary dark:text-[#D6EEEF] sm:text-3xl">
            Rekap & Statistik Mutu (Otomatis)
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Perhitungan otomatis kelengkapan per item, ringkasan skor,
            perbandingan kasus Hipoglikemia neonatal, Ikterus neonatorum, dan Asfiksia, serta komponen
            mutu.
          </p>
        </div>

        <div className="flex gap-2 print:hidden">
          <Button
            variant="outline"
            size="sm"
            onClick={exportCsv}
            disabled={!data}
            className="gap-1.5"
          >
            <Download className="h-4 w-4" />
            Ekspor CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            className="gap-1.5"
          >
            <Printer className="h-4 w-4" />
            Cetak / PDF
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-36 animate-pulse rounded-xl bg-muted/60" />
          ))}
        </div>
      ) : isError || !data ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-destructive">
            Gagal memuat ringkasan statistik.
          </CardContent>
        </Card>
      ) : (
        <>
          {/* B. Ringkasan Skor */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="font-heading text-lg text-primary dark:text-[#D6EEEF]">
                B. Ringkasan Skor & Indikator Utama
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {[
                { label: "Berkas Diaudit", val: String(data.score_summary.jml_berkas) },
                { label: "Rata-rata Skor", val: `${formatDecimal(data.score_summary.rata_skor)}%` },
                { label: "Skor Tertinggi", val: `${formatDecimal(data.score_summary.skor_tertinggi)}%` },
                { label: "Skor Terendah", val: `${formatDecimal(data.score_summary.skor_terendah)}%` },
                { label: "Simpangan Baku", val: formatDecimal(data.score_summary.simpangan_baku, 2) },
                { label: "Berkas Lengkap", val: `${data.score_summary.jml_lengkap} (${formatDecimal(data.score_summary.pct_lengkap)}%)` },
                { label: "Tidak Lengkap", val: String(data.score_summary.jml_tidak_lengkap) },
                { label: "Ketepatan ICD-10", val: `${formatDecimal(data.score_summary.pct_ketepatan_kode)}%` },
                { label: "Angka Kasus VK", val: `${formatDecimal(data.score_summary.angka_sc)}%` },
                { label: "RM Kembali ≤48j", val: `${formatDecimal(data.score_summary.pct_rm_kembali_48j)}%` },
              ].map((m) => (
                <div
                  key={m.label}
                  className="rounded-lg border border-border bg-muted/25 p-3"
                >
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {m.label}
                  </p>
                  <p className="mt-1 font-mono text-lg font-bold tabular-nums text-foreground">
                    {m.val}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* A. Kelengkapan per item */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
            <Card className="lg:col-span-3">
              <CardHeader className="pb-3">
                <CardTitle className="font-heading text-lg text-primary dark:text-[#D6EEEF]">
                  A. Kelengkapan Per Item Audit
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/40">
                        <TableHead>Kode</TableHead>
                        <TableHead>Item</TableHead>
                        <TableHead className="text-center">Bobot</TableHead>
                        <TableHead className="text-right">Lengkap</TableHead>
                        <TableHead className="min-w-[130px]">% Lengkap</TableHead>
                        <TableHead>Keterangan</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.item_completeness.map((r) => (
                        <TableRow key={r.kode}>
                          <TableCell className="font-mono font-bold text-primary dark:text-[#D6EEEF]">
                            {r.kode}
                          </TableCell>
                          <TableCell className="text-xs font-medium">
                            {r.item}
                          </TableCell>
                          <TableCell className="text-center font-mono text-xs">
                            {r.bobot}
                          </TableCell>
                          <TableCell className="text-right font-mono text-xs tabular-nums">
                            {r.jml_lengkap}/{r.jml_diaudit}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                                <div
                                  className={cn(
                                    "h-full",
                                    r.pct_lengkap >= batas
                                      ? "bg-[#3E9B6B]"
                                      : "bg-[#E4572E]",
                                  )}
                                  style={{
                                    width: `${Math.min(100, r.pct_lengkap)}%`,
                                  }}
                                />
                              </div>
                              <span className="w-12 text-right font-mono text-xs tabular-nums">
                                {formatDecimal(r.pct_lengkap)}%
                              </span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={cn(
                                "text-[10px]",
                                r.keterangan === "Baik"
                                  ? "border-[#3E9B6B]/40 bg-[#3E9B6B]/15 text-[#1E6B43] dark:text-[#86EFAC]"
                                  : "border-[#E4572E]/40 bg-[#E4572E]/15 text-[#B53A15] dark:text-[#FDBA74]",
                              )}
                            >
                              {r.keterangan}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader className="pb-2">
                <CardTitle className="font-heading text-base text-primary dark:text-[#D6EEEF]">
                  Grafik % Kelengkapan Item
                </CardTitle>
              </CardHeader>
              <CardContent className="h-[440px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.item_completeness}
                    layout="vertical"
                    margin={{ top: 8, right: 16, left: 0, bottom: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis type="number" domain={[0, 100]} unit="%" />
                    <YAxis type="category" dataKey="kode" width={38} />
                    <Tooltip
                      formatter={(v) => [`${formatDecimal(Number(v))}%`, "% Lengkap"]}
                    />
                    <ReferenceLine
                      x={batas}
                      stroke="#C0392B"
                      strokeDasharray="4 4"
                    />
                    <Bar dataKey="pct_lengkap" radius={[0, 4, 4, 0]}>
                      {data.item_completeness.map((e) => (
                        <Cell
                          key={e.kode}
                          fill={e.pct_lengkap >= batas ? "#3E9B6B" : "#E4572E"}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          {/* C & D: Case Comparison + Component Completeness */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="font-heading text-base text-primary dark:text-[#D6EEEF]">
                  C. Perbandingan Per Kasus (Hipoglikemia neonatal, Ikterus neonatorum, Asfiksia)
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40">
                      <TableHead>Kasus</TableHead>
                      <TableHead className="text-right">Berkas</TableHead>
                      <TableHead className="text-right">Rata Skor</TableHead>
                      <TableHead className="text-right">Lengkap</TableHead>
                      <TableHead className="text-right">% Lengkap</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.case_comparison.map((c) => (
                      <TableRow key={c.kasus}>
                        <TableCell className="font-semibold">{c.kasus}</TableCell>
                        <TableCell className="text-right font-mono tabular-nums">
                          {c.jml_berkas}
                        </TableCell>
                        <TableCell className="text-right font-mono tabular-nums">
                          {formatDecimal(c.rata_skor)}%
                        </TableCell>
                        <TableCell className="text-right font-mono tabular-nums">
                          {c.jml_lengkap}
                        </TableCell>
                        <TableCell className="text-right font-mono tabular-nums">
                          {formatDecimal(c.pct_lengkap)}%
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>

                <div className="h-[220px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.case_comparison}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                      <XAxis dataKey="kasus" />
                      <YAxis domain={[0, 100]} unit="%" />
                      <Tooltip />
                      <Legend />
                      <Bar
                        dataKey="rata_skor"
                        name="Rata-rata Skor (%)"
                        fill="#0F5C63"
                        radius={[4, 4, 0, 0]}
                      />
                      <Bar
                        dataKey="pct_lengkap"
                        name="% Berkas Lengkap"
                        fill="#E9B44C"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="font-heading text-base text-primary dark:text-[#D6EEEF]">
                  D. Kelengkapan Per Komponen Mutu
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40">
                      <TableHead>Komponen</TableHead>
                      <TableHead className="text-right">Jumlah Item</TableHead>
                      <TableHead className="text-right">Rata-rata % Lengkap</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.component_completeness.map((c) => (
                      <TableRow key={c.komponen}>
                        <TableCell className="font-medium">{c.komponen}</TableCell>
                        <TableCell className="text-right font-mono tabular-nums">
                          {c.jumlah_item}
                        </TableCell>
                        <TableCell className="text-right font-mono font-semibold tabular-nums">
                          {formatDecimal(c.pct_lengkap)}%
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>

                <div className="h-[220px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.component_completeness}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                      <XAxis dataKey="komponen" tick={{ fontSize: 11 }} />
                      <YAxis domain={[0, 100]} unit="%" />
                      <Tooltip
                        formatter={(v) => [`${formatDecimal(Number(v))}%`, "% Lengkap"]}
                      />
                      <ReferenceLine
                        y={batas}
                        stroke="#C0392B"
                        strokeDasharray="4 4"
                      />
                      <Bar
                        dataKey="pct_lengkap"
                        name="% Lengkap"
                        fill="#14808A"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
