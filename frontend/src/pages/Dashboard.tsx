import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  FileCheck2,
  MapPin,
  Printer,
  ShieldAlert,
  TrendingUp,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import SlemanSchematicMap from "@/components/geo/SlemanSchematicMap";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { apiGet } from "@/lib/api";
import { formatDecimal } from "@/lib/calculations";
import { cn } from "@/lib/utils";
import type { DashboardSummary, GeoRow } from "@/types/simpama";

interface DashboardFullSummary extends DashboardSummary {
  item_completeness: Array<{
    kode: string;
    item: string;
    pct_lengkap: number;
  }>;
  case_comparison: Array<{
    kasus: string;
    lengkap: number;
    tidak_lengkap: number;
  }>;
  risk_distribution: Array<{
    level: string;
    jumlah: number;
  }>;
}

interface GeoDistrictsResponse {
  rows: GeoRow[];
  total: GeoRow;
}

function useCountUp(target: number, durationMs = 550): number {
  const [val, setVal] = useState(0);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduced) {
        setVal(target);
        return;
      }
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - (1 - progress) ** 3;
      setVal(target * eased);
      if (progress < 1) {
        frame = requestAnimationFrame(tick);
      } else {
        setVal(target);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, durationMs]);

  return val;
}

function KpiNumber({
  value,
  decimals = 0,
  suffix = "",
}: {
  value: number;
  decimals?: number;
  suffix?: string;
}) {
  const animated = useCountUp(value);
  return (
    <span className="font-mono text-2xl font-bold tabular-nums sm:text-3xl">
      {decimals > 0
        ? formatDecimal(animated, decimals)
        : Math.round(animated).toLocaleString("id-ID")}
      {suffix}
    </span>
  );
}

const RISK_COLORS: Record<string, string> = {
  Tinggi: "#C0392B",
  Sedang: "#E9B44C",
  Rendah: "#3E9B6B",
};

export default function Dashboard() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["dashboard-summary"],
    queryFn: () => apiGet<DashboardFullSummary>("/dashboard/summary"),
  });

  const { data: geoData } = useQuery({
    queryKey: ["geo-districts"],
    queryFn: () => apiGet<GeoDistrictsResponse>("/geo/districts"),
  });

  const kpis = data?.kpis;
  const params = data?.params;
  const batasLengkap = params?.batas_lengkap ?? 80;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between print:mb-4">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-primary dark:text-[#D6EEEF] sm:text-3xl">
            Dashboard Mutu & Siklus PDCA
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {params
              ? `${params.nama_rs} · ${params.unit} · ${params.periode}`
              : "Ringkasan eksekutif mutu rekam medis maternal-neonatal"}
          </p>
        </div>

        <Button
          variant="outline"
          onClick={() => window.print()}
          data-testid="btn-print-dashboard"
          className="gap-2 self-start sm:self-auto print:hidden"
        >
          <Printer className="h-4 w-4" />
          Cetak / Unduh PDF
        </Button>
      </div>

      {/* 6 KPI Cards */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-xl bg-muted/60"
            />
          ))}
        </div>
      ) : isError || !kpis ? (
        <Card>
          <CardContent className="p-6 text-center text-sm text-destructive">
            Gagal memuat data dashboard. Pastikan backend API aktif.
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {/* 1. Berkas diaudit */}
            <Card
              className="border-l-4 border-l-[#0F5C63]"
              data-testid="kpi-jml-berkas"
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Berkas Diaudit
                  </span>
                  <ClipboardList className="h-4 w-4 text-primary" />
                </div>
                <div className="mt-2 text-primary dark:text-[#D6EEEF]">
                  <KpiNumber value={kpis.jml_berkas} />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Angka Kasus VK: {formatDecimal(kpis.angka_sc)}% ({params?.jumlah_sc ?? 0}/
                  {params?.total_persalinan ?? 0})
                </p>
              </CardContent>
            </Card>

            {/* 2. Rata-rata skor */}
            <Card
              className={cn(
                "border-l-4",
                kpis.rata_skor >= batasLengkap
                  ? "border-l-[#3E9B6B]"
                  : "border-l-[#E9B44C]",
              )}
              data-testid="kpi-rata-skor"
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Rata-rata Skor
                  </span>
                  <TrendingUp className="h-4 w-4 text-[#14808A]" />
                </div>
                <div className="mt-2">
                  <KpiNumber value={kpis.rata_skor} decimals={1} suffix="%" />
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all",
                      kpis.rata_skor >= batasLengkap
                        ? "bg-[#3E9B6B]"
                        : "bg-[#E9B44C]",
                    )}
                    style={{ width: `${Math.min(100, kpis.rata_skor)}%` }}
                  />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Target ≥ {formatDecimal(batasLengkap, 0)}%
                </p>
              </CardContent>
            </Card>

            {/* 3. % Berkas lengkap */}
            <Card
              className={cn(
                "border-l-4",
                kpis.pct_lengkap >= 80
                  ? "border-l-[#3E9B6B]"
                  : "border-l-[#E4572E]",
              )}
              data-testid="kpi-pct-lengkap"
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    % Berkas Lengkap
                  </span>
                  <FileCheck2 className="h-4 w-4 text-[#3E9B6B]" />
                </div>
                <div className="mt-2">
                  <KpiNumber value={kpis.pct_lengkap} decimals={1} suffix="%" />
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-[#E4572E] transition-all"
                    style={{ width: `${Math.min(100, kpis.pct_lengkap)}%` }}
                  />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Berkas dengan skor ≥ {formatDecimal(batasLengkap, 0)}%
                </p>
              </CardContent>
            </Card>

            {/* 4. % Ketepatan kode ICD-10 */}
            <Card
              className={cn(
                "border-l-4",
                kpis.pct_ketepatan_kode >= 80
                  ? "border-l-[#3E9B6B]"
                  : "border-l-[#E9B44C]",
              )}
              data-testid="kpi-ketepatan-kode"
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Ketepatan Kode ICD-10
                  </span>
                  <CheckCircle2 className="h-4 w-4 text-[#14808A]" />
                </div>
                <div className="mt-2">
                  <KpiNumber
                    value={kpis.pct_ketepatan_kode}
                    decimals={1}
                    suffix="%"
                  />
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-[#14808A] transition-all"
                    style={{
                      width: `${Math.min(100, kpis.pct_ketepatan_kode)}%`,
                    }}
                  />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Kesesuaian kode tertulis vs acuan
                </p>
              </CardContent>
            </Card>

            {/* 5. Risiko level Tinggi */}
            <Card
              className={cn(
                "border-l-4",
                kpis.risiko_tinggi_count > 0
                  ? "border-l-[#C0392B]"
                  : "border-l-[#3E9B6B]",
              )}
              data-testid="kpi-risiko-tinggi"
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Risiko Level Tinggi
                  </span>
                  <ShieldAlert className="h-4 w-4 text-[#C0392B]" />
                </div>
                <div className="mt-2 text-[#C0392B] dark:text-[#FCA5A5]">
                  <KpiNumber value={kpis.risiko_tinggi_count} />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Perlu eskalasi & mitigasi prioritas
                </p>
              </CardContent>
            </Card>

            {/* 6. Item kelengkapan terendah */}
            <Card
              className="border-l-4 border-l-[#E4572E]"
              data-testid="kpi-item-terendah"
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Item Terendah ({kpis.item_terendah_kode})
                  </span>
                  <AlertTriangle className="h-4 w-4 text-[#E4572E]" />
                </div>
                <div className="mt-2 text-[#E4572E]">
                  <KpiNumber
                    value={kpis.item_terendah_pct}
                    decimals={1}
                    suffix="%"
                  />
                </div>
                <p className="mt-1 line-clamp-1 text-xs font-medium text-foreground">
                  {kpis.item_terendah_nama}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* 4 Charts */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Chart 1: % Kelengkapan per item */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="font-heading text-base text-primary dark:text-[#D6EEEF]">
                  Kelengkapan Per Item Audit (Urut Terendah)
                </CardTitle>
              </CardHeader>
              <CardContent className="h-[320px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.item_completeness}
                    layout="vertical"
                    margin={{ top: 8, right: 20, left: 8, bottom: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis type="number" domain={[0, 100]} unit="%" />
                    <YAxis
                      type="category"
                      dataKey="kode"
                      width={42}
                      tick={{ fontSize: 12 }}
                    />
                    <Tooltip
                      formatter={(value) => [
                        `${formatDecimal(Number(value))}%`,
                        "Kelengkapan",
                      ]}
                      labelFormatter={(label) => {
                        const found = data.item_completeness.find(
                          (x) => x.kode === String(label),
                        );
                        return found ? `${found.kode} — ${found.item}` : String(label);
                      }}
                    />
                    <ReferenceLine
                      x={batasLengkap}
                      stroke="#C0392B"
                      strokeDasharray="4 4"
                    />
                    <Bar dataKey="pct_lengkap" radius={[0, 4, 4, 0]}>
                      {data.item_completeness.map((entry) => (
                        <Cell
                          key={entry.kode}
                          fill={
                            entry.pct_lengkap >= batasLengkap
                              ? "#3E9B6B"
                              : entry.pct_lengkap >= 60
                                ? "#E9B44C"
                                : "#E4572E"
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Chart 2: Tren rata-rata skor per bulan */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="font-heading text-base text-primary dark:text-[#D6EEEF]">
                  Tren Rata-rata Skor Per Bulan
                </CardTitle>
              </CardHeader>
              <CardContent className="h-[320px]">
                {data.monthly_trend.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                    Belum ada data tren bulanan.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={data.monthly_trend}
                      margin={{ top: 12, right: 20, left: 0, bottom: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                      <XAxis dataKey="bulan" tick={{ fontSize: 12 }} />
                      <YAxis domain={[0, 100]} unit="%" />
                      <Tooltip
                        formatter={(value) => [
                          `${formatDecimal(Number(value))}%`,
                          "Rata-rata Skor",
                        ]}
                      />
                      <ReferenceLine
                        y={batasLengkap}
                        stroke="#3E9B6B"
                        strokeDasharray="4 4"
                      />
                      <Line
                        type="monotone"
                        dataKey="rata_skor"
                        stroke="#0F5C63"
                        strokeWidth={3}
                        dot={{ r: 5, fill: "#E4572E" }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            {/* Chart 3: Lengkap vs Tidak Lengkap per kasus */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="font-heading text-base text-primary dark:text-[#D6EEEF]">
                  Kelengkapan Berkas Per Kasus (Hipoglikemia neonatal, Ikterus neonatorum, Asfiksia)
                </CardTitle>
              </CardHeader>
              <CardContent className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.case_comparison}
                    margin={{ top: 12, right: 20, left: 0, bottom: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="kasus" />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Legend />
                    <Bar
                      dataKey="lengkap"
                      name="Lengkap"
                      fill="#3E9B6B"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="tidak_lengkap"
                      name="Tidak Lengkap"
                      fill="#E4572E"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Chart 4: Distribusi Level Risiko */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="font-heading text-base text-primary dark:text-[#D6EEEF]">
                  Distribusi Level Risiko Klinis
                </CardTitle>
              </CardHeader>
              <CardContent className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.risk_distribution}
                    margin={{ top: 12, right: 20, left: 0, bottom: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="level" />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="jumlah" name="Jumlah Item" radius={[4, 4, 0, 0]}>
                      {data.risk_distribution.map((entry) => (
                        <Cell
                          key={entry.level}
                          fill={RISK_COLORS[entry.level] ?? "#14808A"}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          {/* Geo Summary + Mini Map */}
          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
              <CardTitle className="font-heading flex items-center gap-2 text-lg text-primary dark:text-[#D6EEEF]">
                <MapPin className="h-5 w-5 text-accent" />
                Ringkasan Peta Zonasi Rujukan
              </CardTitle>
              <Link
                to="/peta-zonasi"
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "print:hidden",
                )}
              >
                Buka Peta Lengkap
              </Link>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg border border-[#3E9B6B]/30 bg-[#3E9B6B]/10 p-3">
                    <p className="text-xs text-muted-foreground">Zona Hijau</p>
                    <p className="font-mono text-2xl font-bold text-[#1E6B43] dark:text-[#86EFAC]">
                      {data.geo_summary.hijau}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[#E9B44C]/40 bg-[#E9B44C]/15 p-3">
                    <p className="text-xs text-muted-foreground">Zona Kuning</p>
                    <p className="font-mono text-2xl font-bold text-[#8A6112] dark:text-[#FDE68A]">
                      {data.geo_summary.kuning}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[#C0392B]/30 bg-[#C0392B]/12 p-3">
                    <p className="text-xs text-muted-foreground">Zona Merah</p>
                    <p className="font-mono text-2xl font-bold text-[#96281B] dark:text-[#FCA5A5]">
                      {data.geo_summary.merah}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border bg-muted/40 p-3">
                    <p className="text-xs text-muted-foreground">Risiko Tinggi</p>
                    <p className="font-mono text-2xl font-bold text-foreground">
                      {data.geo_summary.total_risiko_tinggi}
                    </p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-2">
                <SlemanSchematicMap
                  rows={geoData?.rows ?? []}
                  colorMode="RATA_SKOR"
                  selectedKecamatan={null}
                  onSelectKecamatan={() => {}}
                  compact
                />
              </div>
            </CardContent>
          </Card>

          {/* 4-Step PDCA Cycle */}
          <Card data-testid="card-pdca-cycle">
            <CardHeader className="pb-3">
              <CardTitle className="font-heading flex items-center gap-2 text-lg text-primary dark:text-[#D6EEEF]">
                <Activity className="h-5 w-5 text-primary" />
                Rekomendasi Siklus PDCA Otomatis
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
              <div
                className="rounded-xl border border-[#0F5C63]/30 bg-[#0F5C63]/8 p-4"
                data-testid="pdca-plan"
              >
                <Badge className="mb-2 bg-[#0F5C63] text-white">1. PLAN</Badge>
                <p className="text-sm leading-relaxed text-foreground">
                  {data.pdca.plan}
                </p>
              </div>

              <div
                className="rounded-xl border border-[#14808A]/30 bg-[#14808A]/8 p-4"
                data-testid="pdca-do"
              >
                <Badge className="mb-2 bg-[#14808A] text-white">2. DO</Badge>
                <p className="text-sm leading-relaxed text-foreground">
                  {data.pdca.do}
                </p>
              </div>

              <div
                className="rounded-xl border border-[#E9B44C]/40 bg-[#E9B44C]/12 p-4"
                data-testid="pdca-check"
              >
                <Badge className="mb-2 bg-[#E9B44C] text-[#1F2A2E]">
                  3. CHECK
                </Badge>
                <p className="text-sm leading-relaxed text-foreground">
                  {data.pdca.check}
                </p>
              </div>

              <div
                className="rounded-xl border border-[#3E9B6B]/35 bg-[#3E9B6B]/10 p-4"
                data-testid="pdca-act"
              >
                <Badge className="mb-2 bg-[#3E9B6B] text-white">4. ACT</Badge>
                <p className="text-sm leading-relaxed text-foreground">
                  {data.pdca.act}
                </p>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
