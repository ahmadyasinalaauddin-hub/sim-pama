import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Check,
  Clock,
  Info,
  Pencil,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import CustomRiskDialog, {
  type CustomRiskPayload,
} from "@/components/risk/CustomRiskDialog";
import RiskMatrix5x5 from "@/components/risk/RiskMatrix5x5";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { apiDelete, apiGet, apiPost, apiPut } from "@/lib/api";
import { formatDecimal } from "@/lib/calculations";
import { cn } from "@/lib/utils";
import type {
  LevelRisiko,
  RiskRecord,
  RiskScaleRef,
  StatusTindakLanjut,
} from "@/types/simpama";

interface DraftEdit {
  mitigasi: string;
  pic: string;
  tenggat: string;
  status: StatusTindakLanjut;
}

function getDeadlineStatus(
  tenggat: string,
  status: StatusTindakLanjut,
): "overdue" | "soon" | "ok" {
  if (!tenggat || status === "Selesai") return "ok";
  const target = new Date(`${tenggat}T00:00:00`);
  if (Number.isNaN(target.getTime())) return "ok";
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.ceil(
    (target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
  );
  if (diffDays < 0) return "overdue";
  if (diffDays <= 14) return "soon";
  return "ok";
}

function levelBadgeClass(level: LevelRisiko): string {
  if (level === "Tinggi") {
    return "bg-[#C0392B]/15 text-[#96281B] border-[#C0392B]/30 dark:text-[#FCA5A5]";
  }
  if (level === "Sedang") {
    return "bg-[#E9B44C]/20 text-[#8A6112] border-[#E9B44C]/40 dark:text-[#FDE68A]";
  }
  return "bg-[#3E9B6B]/15 text-[#1E6B43] border-[#3E9B6B]/30 dark:text-[#86EFAC]";
}

function statusBadgeClass(status: StatusTindakLanjut): string {
  if (status === "Selesai") {
    return "bg-[#3E9B6B]/15 text-[#1E6B43] border-[#3E9B6B]/30 dark:text-[#86EFAC]";
  }
  if (status === "Proses") {
    return "bg-[#E9B44C]/20 text-[#8A6112] border-[#E9B44C]/40 dark:text-[#FDE68A]";
  }
  return "bg-[#E4572E]/15 text-[#B53A15] border-[#E4572E]/30 dark:text-[#FDBA74]";
}

export default function RisikoAkreditasi() {
  const queryClient = useQueryClient();

  const [levelFilter, setLevelFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [picFilter, setPicFilter] = useState<string>("ALL");
  const [selectedCell, setSelectedCell] = useState<{
    likelihood: number;
    dampak: number;
  } | null>(null);

  const [editingKode, setEditingKode] = useState<string | null>(null);
  const [draft, setDraft] = useState<DraftEdit | null>(null);
  const [customOpen, setCustomOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<RiskRecord | null>(null);

  const {
    data: risks = [],
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["risks"],
    queryFn: () => apiGet<RiskRecord[]>("/risks"),
  });

  const { data: riskScale } = useQuery({
    queryKey: ["reference", "risk-scale"],
    queryFn: () => apiGet<RiskScaleRef>("/reference/risk-scale"),
  });

  const updateMutation = useMutation({
    mutationFn: ({ kode, body }: { kode: string; body: DraftEdit }) =>
      apiPut<RiskRecord>(`/risks/${encodeURIComponent(kode)}`, body),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ["risks"] });
      queryClient.invalidateQueries({ queryKey: ["system-counts"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
      setEditingKode(null);
      setDraft(null);
      toast.success(`Mitigasi risiko ${updated.kode} berhasil diperbarui.`);
    },
    onError: (err: Error) => {
      toast.error(err.message || "Gagal menyimpan perubahan risiko.");
    },
  });

  const createMutation = useMutation({
    mutationFn: (payload: CustomRiskPayload) =>
      apiPost<RiskRecord>("/risks", payload),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ["risks"] });
      queryClient.invalidateQueries({ queryKey: ["system-counts"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
      setCustomOpen(false);
      toast.success(`Risiko kustom ${created.kode} berhasil ditambahkan.`);
    },
    onError: (err: Error) => {
      toast.error(err.message || "Gagal menambahkan risiko kustom.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (kode: string) =>
      apiDelete<{ message: string }>(`/risks/${encodeURIComponent(kode)}`),
    onSuccess: (_, kode) => {
      queryClient.invalidateQueries({ queryKey: ["risks"] });
      queryClient.invalidateQueries({ queryKey: ["system-counts"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
      setDeleteTarget(null);
      toast.success(`Risiko kustom ${kode} berhasil dihapus.`);
    },
    onError: (err: Error) => {
      toast.error(err.message || "Gagal menghapus risiko kustom.");
    },
  });

  const summary = useMemo(() => {
    let tinggi = 0;
    let sedang = 0;
    let rendah = 0;
    for (const r of risks) {
      if (r.level === "Tinggi") tinggi += 1;
      else if (r.level === "Sedang") sedang += 1;
      else rendah += 1;
    }
    return { tinggi, sedang, rendah };
  }, [risks]);

  const picOptions = useMemo(() => {
    const set = new Set<string>();
    for (const r of risks) {
      if (r.pic.trim()) set.add(r.pic.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [risks]);

  const filteredRisks = useMemo(() => {
    return risks.filter((r) => {
      if (levelFilter !== "ALL" && r.level !== levelFilter) return false;
      if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
      if (picFilter !== "ALL" && r.pic.trim() !== picFilter) return false;
      if (
        selectedCell &&
        (r.likelihood !== selectedCell.likelihood ||
          r.dampak !== selectedCell.dampak)
      ) {
        return false;
      }
      return true;
    });
  }, [risks, levelFilter, statusFilter, picFilter, selectedCell]);

  const suggestedCode = useMemo(() => {
    const customCount = risks.filter((r) => r.is_custom).length + 1;
    return `R-${String(customCount).padStart(2, "0")}`;
  }, [risks]);

  const startEdit = (row: RiskRecord) => {
    setEditingKode(row.kode);
    setDraft({
      mitigasi: row.mitigasi,
      pic: row.pic,
      tenggat: row.tenggat,
      status: row.status,
    });
  };

  const cancelEdit = () => {
    setEditingKode(null);
    setDraft(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-primary dark:text-[#D6EEEF] sm:text-3xl">
            Risiko & Akreditasi Klinis
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Register risiko otomatis dari persentase ketidaklengkapan audit RM,
            matriks 5×5, dan pelacakan mitigasi SNARS.
          </p>
        </div>
        <Button
          onClick={() => setCustomOpen(true)}
          data-testid="btn-tambah-risiko"
          className="gap-2 self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          Tambah Risiko Manual
        </Button>
      </div>

      {/* 3 Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card
          className="border-l-4 border-l-[#C0392B]"
          data-testid="card-risk-tinggi"
        >
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Risiko Tinggi
              </p>
              <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-[#C0392B] dark:text-[#FCA5A5]">
                {summary.tinggi}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Skor ≥ {riskScale?.batas_tinggi ?? 15} · Eskalasi Komite Mutu
              </p>
            </div>
            <div className="rounded-full bg-[#C0392B]/12 p-3 text-[#C0392B]">
              <ShieldAlert className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        <Card
          className="border-l-4 border-l-[#E9B44C]"
          data-testid="card-risk-sedang"
        >
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Risiko Sedang
              </p>
              <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-[#A67414] dark:text-[#FDE68A]">
                {summary.sedang}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Skor {riskScale?.batas_sedang ?? 8}–
                {(riskScale?.batas_tinggi ?? 15) - 1} · Supervisi unit
              </p>
            </div>
            <div className="rounded-full bg-[#E9B44C]/18 p-3 text-[#A67414]">
              <AlertTriangle className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        <Card
          className="border-l-4 border-l-[#3E9B6B]"
          data-testid="card-risk-rendah"
        >
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Risiko Rendah
              </p>
              <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-[#2A7B52] dark:text-[#86EFAC]">
                {summary.rendah}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Skor &lt; {riskScale?.batas_sedang ?? 8} · Monitoring rutin
              </p>
            </div>
            <div className="rounded-full bg-[#3E9B6B]/15 p-3 text-[#2A7B52]">
              <ShieldCheck className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 5x5 Matrix */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
          <div>
            <CardTitle className="font-heading text-lg text-primary dark:text-[#D6EEEF]">
              Matriks Risiko 5×5 (Likelihood × Dampak)
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Likelihood dihitung otomatis dari % item tidak lengkap pada Audit Berkas RM.
            </p>
          </div>
          {selectedCell && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSelectedCell(null)}
              data-testid="btn-clear-matrix-filter"
              className="gap-1.5"
            >
              <X className="h-3.5 w-3.5" />
              Hapus Filter Sel (L{selectedCell.likelihood} × D{selectedCell.dampak})
            </Button>
          )}
        </CardHeader>
        <CardContent>
          <RiskMatrix5x5
            risks={risks}
            scale={riskScale}
            selectedCell={selectedCell}
            onSelectCell={setSelectedCell}
          />
        </CardContent>
      </Card>

      {/* SNARS Notice */}
      <div className="flex items-start gap-2.5 rounded-lg border border-primary/20 bg-primary/5 px-4 py-3 text-xs text-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <p>
          <strong>Catatan Standar Akreditasi:</strong> Pemetaan standar memakai
          istilah umum SNARS (MIRM, AP, PP, HPK, PAB, PMKP). Sesuaikan dengan
          instrumen standar akreditasi yang berlaku di rumah sakit Anda.
        </p>
      </div>

      {/* Filter Bar + Register Table */}
      <Card>
        <CardHeader className="space-y-3 pb-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <CardTitle className="font-heading text-lg text-primary dark:text-[#D6EEEF]">
              Register Risiko & Rencana Mitigasi ({filteredRisks.length})
            </CardTitle>

            <div className="flex flex-wrap items-center gap-2">
              <Select value={levelFilter} onValueChange={setLevelFilter}>
                <SelectTrigger className="w-[140px]" data-testid="filter-risk-level">
                  <SelectValue placeholder="Semua Level" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Semua Level</SelectItem>
                  <SelectItem value="Tinggi">Tinggi</SelectItem>
                  <SelectItem value="Sedang">Sedang</SelectItem>
                  <SelectItem value="Rendah">Rendah</SelectItem>
                </SelectContent>
              </Select>

              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[145px]" data-testid="filter-risk-status">
                  <SelectValue placeholder="Semua Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Semua Status</SelectItem>
                  <SelectItem value="Belum">Belum</SelectItem>
                  <SelectItem value="Proses">Proses</SelectItem>
                  <SelectItem value="Selesai">Selesai</SelectItem>
                </SelectContent>
              </Select>

              <Select value={picFilter} onValueChange={setPicFilter}>
                <SelectTrigger className="w-[180px]" data-testid="filter-risk-pic">
                  <SelectValue placeholder="Semua PIC" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Semua PIC</SelectItem>
                  {picOptions.map((pic) => (
                    <SelectItem key={pic} value={pic}>
                      {pic}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {isLoading ? (
            <div className="space-y-2 p-6">
              {Array.from({ length: 5 }).map((_, i) => (
                <div
                  key={i}
                  className="h-12 animate-pulse rounded-md bg-muted/60"
                />
              ))}
            </div>
          ) : isError ? (
            <div className="p-8 text-center text-sm text-destructive">
              Gagal memuat data register risiko. Pastikan server API berjalan.
            </div>
          ) : filteredRisks.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              Tidak ada risiko yang sesuai dengan filter saat ini.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead className="w-[74px]">Kode</TableHead>
                    <TableHead className="min-w-[200px]">
                      Risiko & Standar
                    </TableHead>
                    <TableHead className="text-right">% Tdk Lkp</TableHead>
                    <TableHead className="text-center">L × D</TableHead>
                    <TableHead className="text-center">Skor / Level</TableHead>
                    <TableHead className="min-w-[220px]">
                      Rencana Mitigasi
                    </TableHead>
                    <TableHead className="min-w-[140px]">PIC</TableHead>
                    <TableHead className="min-w-[145px]">Tenggat</TableHead>
                    <TableHead className="min-w-[120px]">Status</TableHead>
                    <TableHead className="w-[110px] text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredRisks.map((row) => {
                    const isEditing = editingKode === row.kode && draft !== null;
                    const deadlineState = getDeadlineStatus(
                      row.tenggat,
                      row.status,
                    );

                    return (
                      <TableRow
                        key={row.kode}
                        data-testid={`risk-row-${row.kode}`}
                        className="align-top"
                      >
                        <TableCell className="font-mono font-bold text-primary dark:text-[#D6EEEF]">
                          <div className="flex flex-col gap-1">
                            <span>{row.kode}</span>
                            {row.is_custom && (
                              <Badge variant="outline" className="w-fit text-[10px]">
                                Kustom
                              </Badge>
                            )}
                          </div>
                        </TableCell>

                        <TableCell>
                          <p className="text-sm font-medium leading-snug text-foreground">
                            {row.risiko}
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {row.standar || "—"}
                          </p>
                        </TableCell>

                        <TableCell className="text-right font-mono tabular-nums">
                          {row.is_custom
                            ? "—"
                            : `${formatDecimal(row.pct_tidak_lengkap)}%`}
                        </TableCell>

                        <TableCell className="text-center font-mono text-xs tabular-nums">
                          {row.likelihood} × {row.dampak}
                        </TableCell>

                        <TableCell className="text-center">
                          <div className="flex flex-col items-center gap-1">
                            <span className="font-mono text-sm font-bold tabular-nums">
                              {row.skor_risiko}
                            </span>
                            <Badge
                              variant="outline"
                              data-testid={`risk-level-${row.kode}`}
                              className={cn(
                                "text-[11px] font-semibold",
                                levelBadgeClass(row.level),
                              )}
                            >
                              {row.level}
                            </Badge>
                          </div>
                        </TableCell>

                        <TableCell>
                          {isEditing ? (
                            <Textarea
                              value={draft.mitigasi}
                              onChange={(e) =>
                                setDraft({ ...draft, mitigasi: e.target.value })
                              }
                              rows={2}
                              className="min-w-[200px] text-xs"
                              data-testid={`input-mitigasi-${row.kode}`}
                            />
                          ) : (
                            <p className="text-xs leading-relaxed text-foreground">
                              {row.mitigasi || "—"}
                            </p>
                          )}
                        </TableCell>

                        <TableCell>
                          {isEditing ? (
                            <Input
                              value={draft.pic}
                              onChange={(e) =>
                                setDraft({ ...draft, pic: e.target.value })
                              }
                              className="h-8 text-xs"
                              data-testid={`input-pic-${row.kode}`}
                            />
                          ) : (
                            <span className="text-xs text-foreground">
                              {row.pic || "—"}
                            </span>
                          )}
                        </TableCell>

                        <TableCell>
                          {isEditing ? (
                            <Input
                              type="date"
                              value={draft.tenggat}
                              onChange={(e) =>
                                setDraft({ ...draft, tenggat: e.target.value })
                              }
                              className="h-8 text-xs"
                              data-testid={`input-tenggat-${row.kode}`}
                            />
                          ) : (
                            <div className="flex flex-col gap-1">
                              <span className="font-mono text-xs tabular-nums">
                                {row.tenggat || "—"}
                              </span>
                              {deadlineState === "overdue" && (
                                <Badge
                                  variant="outline"
                                  className="w-fit gap-1 border-[#C0392B]/40 bg-[#C0392B]/15 text-[10px] text-[#96281B] dark:text-[#FCA5A5]"
                                >
                                  <Clock className="h-3 w-3" />
                                  Terlewat
                                </Badge>
                              )}
                              {deadlineState === "soon" && (
                                <Badge
                                  variant="outline"
                                  className="w-fit gap-1 border-[#E9B44C]/50 bg-[#E9B44C]/20 text-[10px] text-[#8A6112] dark:text-[#FDE68A]"
                                >
                                  <Clock className="h-3 w-3" />
                                  ≤14 hari
                                </Badge>
                              )}
                            </div>
                          )}
                        </TableCell>

                        <TableCell>
                          {isEditing ? (
                            <Select
                              value={draft.status}
                              onValueChange={(v) =>
                                setDraft({
                                  ...draft,
                                  status: v as StatusTindakLanjut,
                                })
                              }
                            >
                              <SelectTrigger
                                size="sm"
                                className="w-[110px]"
                                data-testid={`select-status-${row.kode}`}
                              >
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="Belum">Belum</SelectItem>
                                <SelectItem value="Proses">Proses</SelectItem>
                                <SelectItem value="Selesai">Selesai</SelectItem>
                              </SelectContent>
                            </Select>
                          ) : (
                            <Badge
                              variant="outline"
                              data-testid={`badge-status-${row.kode}`}
                              className={cn(
                                "text-[11px] font-semibold",
                                statusBadgeClass(row.status),
                              )}
                            >
                              {row.status}
                            </Badge>
                          )}
                        </TableCell>

                        <TableCell className="text-right">
                          {isEditing ? (
                            <div className="flex justify-end gap-1">
                              <Button
                                size="icon-xs"
                                variant="default"
                                onClick={() =>
                                  updateMutation.mutate({
                                    kode: row.kode,
                                    body: draft,
                                  })
                                }
                                disabled={updateMutation.isPending}
                                data-testid={`btn-save-risk-${row.kode}`}
                                title="Simpan"
                              >
                                <Check className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                size="icon-xs"
                                variant="outline"
                                onClick={cancelEdit}
                                data-testid={`btn-cancel-risk-${row.kode}`}
                                title="Batal"
                              >
                                <X className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          ) : (
                            <div className="flex justify-end gap-1">
                              <Button
                                size="icon-xs"
                                variant="ghost"
                                onClick={() => startEdit(row)}
                                data-testid={`btn-edit-risk-${row.kode}`}
                                title="Edit mitigasi"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              {row.is_custom && (
                                <Button
                                  size="icon-xs"
                                  variant="ghost"
                                  onClick={() => setDeleteTarget(row)}
                                  data-testid={`btn-delete-risk-${row.kode}`}
                                  className="text-destructive hover:text-destructive"
                                  title="Hapus risiko kustom"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              )}
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <CustomRiskDialog
        open={customOpen}
        onOpenChange={setCustomOpen}
        onSubmit={async (payload) => {
          await createMutation.mutateAsync(payload);
        }}
        isSubmitting={createMutation.isPending}
        suggestedCode={suggestedCode}
      />

      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Hapus Risiko Kustom</DialogTitle>
            <DialogDescription>
              Yakin ingin menghapus risiko{" "}
              <strong>{deleteTarget?.kode}</strong> ({deleteTarget?.risiko})?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteTarget(null)}
              disabled={deleteMutation.isPending}
            >
              Batal
            </Button>
            <Button
              variant="destructive"
              data-testid="btn-confirm-delete-risk"
              disabled={deleteMutation.isPending}
              onClick={() => {
                if (deleteTarget) {
                  deleteMutation.mutate(deleteTarget.kode);
                }
              }}
            >
              {deleteMutation.isPending ? "Menghapus..." : "Hapus"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
