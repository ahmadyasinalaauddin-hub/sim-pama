import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  FileCode2,
  MapPin,
  Plus,
  RotateCcw,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { apiGet, apiPost } from "@/lib/api";
import { formatDecimal } from "@/lib/calculations";
import { cn } from "@/lib/utils";
import type { SystemActionResult, SystemCounts } from "@/types/simpama";

interface ModuleCardSpec {
  key: string;
  path: string;
  title: string;
  category: "ACUAN" | "INPUT" | "PROSES" | "OUTPUT";
  owner: string;
  description: string;
  icon: typeof BookOpen;
  accentColor: string;
  badgeStyle: string;
  metric: (c: SystemCounts | undefined) => string;
}

const MODULE_CARDS: ModuleCardSpec[] = [
  {
    key: "data-acuan",
    path: "/data-acuan",
    title: "Data Acuan",
    category: "ACUAN",
    owner: "Master Data & Ekspor .xlsx",
    description:
      "Parameter RS, 12 item audit (I1–I12), 10 diagnosis ICD-10, 8 kecamatan, dan skala risiko.",
    icon: BookOpen,
    accentColor: "border-t-[#0F5C63]",
    badgeStyle: "bg-[#D6EEEF] text-[#0F5C63] dark:bg-[#144D53] dark:text-[#D6EEEF]",
    metric: (c) =>
      c
        ? `${c.audit_items_count} item · ${c.diagnoses_count} ICD · ${c.districts_count} kec`
        : "12 item · 10 ICD · 8 kec",
  },
  {
    key: "audit-rm",
    path: "/audit-rm",
    title: "Audit Berkas RM",
    category: "INPUT",
    owner: "Input Utama Kelengkapan",
    description:
      "Tabel audit padat dengan toggle 1/0 inline, drawer checklist berbobot, dan impor/ekspor.",
    icon: ClipboardCheck,
    accentColor: "border-t-[#E4572E]",
    badgeStyle: "bg-[#FDF0EC] text-[#C0392B] dark:bg-[#3A1E1A] dark:text-[#F6C9C0]",
    metric: (c) =>
      c
        ? `${c.audits_count} berkas · ${c.audits_lengkap} lengkap`
        : "Belum tersambung",
  },
  {
    key: "kodifikasi",
    path: "/kodifikasi",
    title: "Kodifikasi ICD-10",
    category: "INPUT",
    owner: "Validasi Kode Diagnosis",
    description:
      "Bandingkan kode ICD-10 tertulis dengan kode acuan otomatis untuk kasus Hipoglikemia neonatal, Ikterus neonatorum, dan Asfiksia.",
    icon: FileCode2,
    accentColor: "border-t-[#E4572E]",
    badgeStyle: "bg-[#FDF0EC] text-[#C0392B] dark:bg-[#3A1E1A] dark:text-[#F6C9C0]",
    metric: (c) =>
      c
        ? `${c.codings_sesuai} sesuai · ${c.codings_tidak_sesuai} koreksi`
        : "Validasi otomatis",
  },
  {
    key: "rekap-statistik",
    path: "/rekap-statistik",
    title: "Rekap & Statistik",
    category: "PROSES",
    owner: "Analitik Otomatis",
    description:
      "Kelengkapan per item, ringkasan skor, perbandingan Hipoglikemia neonatal vs Ikterus neonatorum vs Asfiksia, dan proporsi kasus VK.",
    icon: BarChart3,
    accentColor: "border-t-[#E9B44C]",
    badgeStyle: "bg-[#FCF4E4] text-[#8A5B0A] dark:bg-[#3A2D12] dark:text-[#E9B44C]",
    metric: (c) =>
      c ? `Rata-rata ${formatDecimal(c.rata_skor)}% · SC ${formatDecimal(c.angka_sc)}%` : "4 seksi rekap",
  },
  {
    key: "risiko-akreditasi",
    path: "/risiko-akreditasi",
    title: "Risiko & Akreditasi",
    category: "PROSES",
    owner: "Matriks 5×5 & Mitigasi",
    description:
      "Register risiko dinamis berbasis % ketidaklengkapan, matriks 5×5, PIC, dan tenggat SNARS.",
    icon: ShieldAlert,
    accentColor: "border-t-[#E9B44C]",
    badgeStyle: "bg-[#FCF4E4] text-[#8A5B0A] dark:bg-[#3A2D12] dark:text-[#E9B44C]",
    metric: (c) =>
      c ? `${c.risks_count} risiko · ${c.risks_tinggi} tinggi` : "Matriks 5×5",
  },
  {
    key: "peta-zonasi",
    path: "/peta-zonasi",
    title: "Peta Zonasi",
    category: "OUTPUT",
    owner: "Zonasi Wilayah & QGIS",
    description:
      "Peta skematik 8 kecamatan Sleman dan ekspor CSV berformat siap-join untuk QGIS.",
    icon: MapPin,
    accentColor: "border-t-[#3E9B6B]",
    badgeStyle: "bg-[#E8F5EF] text-[#1E6B43] dark:bg-[#143625] dark:text-[#86EFAC]",
    metric: (c) => (c ? `${c.districts_count} kecamatan aktif` : "8 kecamatan"),
  },
  {
    key: "dashboard",
    path: "/dashboard",
    title: "Dashboard Mutu",
    category: "OUTPUT",
    owner: "KPI & Siklus PDCA",
    description:
      "Ringkasan 6 KPI utama, grafik tren bulanan, peta mini, dan rekomendasi PDCA otomatis.",
    icon: Activity,
    accentColor: "border-t-[#3E9B6B]",
    badgeStyle: "bg-[#E8F5EF] text-[#1E6B43] dark:bg-[#143625] dark:text-[#86EFAC]",
    metric: () => "6 KPI · Siklus PDCA",
  },
];

const PIPELINE_STEPS = [
  {
    num: "01",
    stage: "INPUT",
    title: "Audit RM & Kodifikasi",
    detail: "Checklist 12 item berbobot & validasi kode ICD-10 per berkas.",
    color: "bg-[#E4572E] text-white",
  },
  {
    num: "02",
    stage: "PROSES",
    title: "Rekap & Matriks Risiko 5×5",
    detail: "Hitung skor, simpangan baku, Likelihood, dan prioritas mitigasi.",
    color: "bg-[#E9B44C] text-[#1F2A2E]",
  },
  {
    num: "03",
    stage: "OUTPUT",
    title: "Zonasi Rujukan & PDCA",
    detail: "Pemetaan 8 kecamatan (siap QGIS) & rekomendasi tindak lanjut.",
    color: "bg-[#3E9B6B] text-white",
  },
];

export default function Home() {
  const queryClient = useQueryClient();
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const { data: counts, isError } = useQuery({
    queryKey: ["system-counts"],
    queryFn: () => apiGet<SystemCounts>("/system/counts"),
  });

  const resetSeedMutation = useMutation({
    mutationFn: () => apiPost<SystemActionResult>("/system/reset-seed"),
    onSuccess: (res) => {
      queryClient.invalidateQueries();
      toast.success(res.message);
    },
    onError: () => {
      toast.error("Tidak dapat terhubung ke server backend.");
    },
  });

  const clearMutation = useMutation({
    mutationFn: () => apiPost<SystemActionResult>("/system/clear"),
    onSuccess: (res) => {
      queryClient.invalidateQueries();
      toast.success(res.message);
      setConfirmClearOpen(false);
    },
    onError: () => {
      toast.error("Tidak dapat mengosongkan data saat backend offline.");
    },
  });

  const totalAudits = counts?.audits_count ?? 0;
  const totalLengkap = counts?.audits_lengkap ?? 0;
  const totalKoreksi = counts?.codings_tidak_sesuai ?? 0;

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      {/* Hero Banner */}
      <section
        data-testid="home-hero"
        className="bg-clinical-grid relative overflow-hidden rounded-xl border border-border bg-card p-6 shadow-xs sm:p-8"
      >
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-muted/70 px-3 py-1 text-xs font-semibold text-primary">
              <span className="h-2 w-2 rounded-full bg-[#3E9B6B]" />
              <span>
                {counts?.params.nama_rs ?? "RS [Isi Nama RS]"} ·{" "}
                {counts?.params.periode ?? "Triwulan III 2026"}
              </span>
            </div>
            <h1 className="font-heading text-2xl font-bold tracking-tight text-primary sm:text-4xl dark:text-[#D6EEEF]">
              Monitoring Mutu &amp; Kesiapan Akreditasi Maternal-Neonatal
            </h1>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              {isError ? (
                "Mode pratinjau statis aktif. Sambungkan backend FastAPI untuk memuat data audit langsung dari MongoDB."
              ) : counts ? (
                <>
                  Ringkasan periode ini:{" "}
                  <span className="tabular-nums font-semibold text-foreground">
                    {totalAudits} berkas diaudit
                  </span>{" "}
                  ·{" "}
                  <span className="tabular-nums font-semibold text-[#1E6B43] dark:text-[#86EFAC]">
                    {totalLengkap} lengkap
                  </span>{" "}
                  ·{" "}
                  <span className="tabular-nums font-semibold text-[#C0392B] dark:text-[#F6C9C0]">
                    {totalKoreksi} kode perlu dikoreksi
                  </span>
                  .
                </>
              ) : (
                "Memuat ringkasan kondisi mutu periode berjalan..."
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/audit-rm"
              data-testid="btn-hero-tambah-audit"
              className={cn(
                buttonVariants({ size: "default" }),
                "bg-accent text-accent-foreground hover:bg-accent/90 gap-2",
              )}
            >
              <Plus className="h-4 w-4" />
              Tambah berkas audit
            </Link>
            <Button
              variant="outline"
              size="default"
              data-testid="btn-reset-seed"
              disabled={resetSeedMutation.isPending}
              onClick={() => resetSeedMutation.mutate()}
              className="gap-2"
            >
              <RotateCcw className="h-4 w-4 text-primary" />
              {resetSeedMutation.isPending ? "Memuat..." : "Muat data contoh"}
            </Button>
            <Button
              variant="outline"
              size="default"
              data-testid="btn-clear-data"
              onClick={() => setConfirmClearOpen(true)}
              className="gap-2 text-destructive hover:text-destructive"
            >
              <Trash2 className="h-4 w-4" />
              Mulai dari kosong
            </Button>
          </div>
        </div>

        {/* Asymmetric KPI Ribbon Bar */}
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
          <div className="rounded-lg border border-border border-l-4 border-l-[#0F5C63] bg-background/70 p-4 lg:col-span-4">
            <div className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              Rata-rata Skor Kelengkapan
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span
                data-testid="hero-kpi-rata-skor"
                className="tabular-nums text-3xl font-bold text-primary dark:text-[#D6EEEF]"
              >
                {counts ? `${formatDecimal(counts.rata_skor)}%` : "—"}
              </span>
              <span className="text-xs text-muted-foreground">
                Target ≥ {counts?.params.batas_lengkap ?? 80}%
              </span>
            </div>
          </div>

          <div className="rounded-lg border border-border border-l-4 border-l-[#3E9B6B] bg-background/70 p-4 lg:col-span-3">
            <div className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              Berkas Lengkap
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span
                data-testid="hero-kpi-lengkap"
                className="tabular-nums text-2xl font-bold text-foreground"
              >
                {counts ? `${counts.audits_lengkap}/${counts.audits_count}` : "—"}
              </span>
              <span className="tabular-nums text-xs text-muted-foreground">
                ({counts ? `${formatDecimal(counts.pct_lengkap)}%` : "—"})
              </span>
            </div>
          </div>

          <div className="rounded-lg border border-border border-l-4 border-l-[#E9B44C] bg-background/70 p-4 lg:col-span-3">
            <div className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              Ketepatan Kode ICD-10
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span
                data-testid="hero-kpi-icd"
                className="tabular-nums text-2xl font-bold text-foreground"
              >
                {counts ? `${formatDecimal(counts.pct_ketepatan_kode)}%` : "—"}
              </span>
              <span className="tabular-nums text-xs text-muted-foreground">
                {counts ? `${counts.codings_tidak_sesuai} tidak sesuai` : ""}
              </span>
            </div>
          </div>

          <div className="rounded-lg border border-border border-l-4 border-l-[#E4572E] bg-background/70 p-4 lg:col-span-2">
            <div className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              Risiko Tinggi
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span
                data-testid="hero-kpi-risiko-tinggi"
                className="tabular-nums text-2xl font-bold text-foreground"
              >
                {counts ? counts.risks_tinggi : "—"}
              </span>
              <span className="text-xs text-muted-foreground">item</span>
            </div>
          </div>
        </div>
      </section>

      {/* Numbered Flow Pipeline: Input -> Proses -> Output */}
      <section aria-label="Alur Kerja SIM-PAMA RS" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            Alur Kerja Terintegrasi (Single Source of Truth)
          </h2>
          <span className="hidden items-center gap-1.5 text-xs text-muted-foreground sm:inline-flex">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#3E9B6B]" />
            Perubahan di modul Input langsung memperbarui Rekap, Risiko, Peta &amp; Dashboard
          </span>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {PIPELINE_STEPS.map((step, index) => (
            <div
              key={step.num}
              className="relative flex items-start gap-3.5 rounded-lg border border-border bg-card p-4"
            >
              <div
                className={cn(
                  "tabular-nums flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-xs font-bold",
                  step.color,
                )}
              >
                {step.num}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                  {step.stage}
                </div>
                <div className="font-semibold text-foreground">{step.title}</div>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                  {step.detail}
                </p>
              </div>
              {index < PIPELINE_STEPS.length - 1 && (
                <ArrowRight className="hidden h-4 w-4 shrink-0 self-center text-muted-foreground/60 md:block" />
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 7 Folder-Style Navigation Cards */}
      <section aria-label="Modul Aplikasi" className="space-y-3">
        <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          7 Modul Operasional SIM-PAMA RS
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {MODULE_CARDS.map((mod) => {
            const Icon = mod.icon;
            return (
              <Link
                key={mod.key}
                to={mod.path}
                data-testid={`folder-card-${mod.key}`}
                className="group block focus:outline-none"
              >
                <Card
                  className={cn(
                    "h-full border border-border border-t-4 transition-all duration-150 group-hover:-translate-y-0.5 group-hover:border-primary/50 group-hover:shadow-sm",
                    mod.accentColor,
                  )}
                >
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 items-center justify-center rounded-md bg-muted text-primary">
                          <Icon className="h-4 w-4" />
                        </div>
                        <div>
                          <CardTitle className="text-base font-semibold text-foreground group-hover:text-primary">
                            {mod.title}
                          </CardTitle>
                          <div className="text-[11px] text-muted-foreground">
                            {mod.owner}
                          </div>
                        </div>
                      </div>
                      <Badge className={cn("border-0 text-[10px] font-semibold", mod.badgeStyle)}>
                        {mod.category}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="flex flex-col justify-between gap-3 pt-1">
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {mod.description}
                    </p>
                    <div className="flex items-center justify-between border-t border-border/70 pt-2.5 text-xs">
                      <span className="tabular-nums font-medium text-foreground">
                        {mod.metric(counts)}
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-primary group-hover:translate-x-0.5 transition-transform">
                        Buka <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Confirm Clear Data Dialog */}
      <Dialog open={confirmClearOpen} onOpenChange={setConfirmClearOpen}>
        <DialogContent className="sm:max-w-md" data-testid="confirm-clear-dialog">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg text-destructive">
              Kosongkan Data Audit &amp; Kodifikasi?
            </DialogTitle>
            <DialogDescription className="text-sm leading-relaxed">
              Seluruh <strong>berkas audit RM</strong> dan baris{" "}
              <strong>kodifikasi ICD-10</strong> akan dihapus agar Anda bisa
              mulai menginput dari nol. Data acuan (12 item audit, 10 diagnosis,
              8 kecamatan) tetap dipertahankan.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:justify-end">
            <Button
              variant="outline"
              onClick={() => setConfirmClearOpen(false)}
            >
              Batal
            </Button>
            <Button
              variant="destructive"
              data-testid="btn-confirm-clear"
              disabled={clearMutation.isPending}
              onClick={() => clearMutation.mutate()}
            >
              {clearMutation.isPending ? "Mengosongkan..." : "Ya, Kosongkan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
