import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Copy,
  Download,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import AuditDrawer, {
  type AuditFormPayload,
} from "@/components/audit/AuditDrawer";
import AuditImportDialog from "@/components/audit/AuditImportDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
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
import { apiDelete, apiGet, apiPatch, apiPost, apiPut } from "@/lib/api";
import { formatDecimal } from "@/lib/calculations";
import { cn } from "@/lib/utils";
import type {
  AuditItemRef,
  AuditRecord,
  DistrictRef,
  ParameterRef,
} from "@/types/simpama";

interface AuditListResponse {
  items: AuditRecord[];
  total: number;
  page: number;
  page_size: number;
}

export default function AuditRm() {
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [kasusFilter, setKasusFilter] = useState("ALL");
  const [kecFilter, setKecFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [rtFilter, setRtFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const pageSize = 50;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<AuditRecord | null>(null);
  const [duplicateSrc, setDuplicateSrc] = useState<AuditRecord | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<AuditRecord | null>(null);
  const [clearAllOpen, setClearAllOpen] = useState(false);
  const [clearConfirmText, setClearConfirmText] = useState("");

  const queryParams = useMemo(() => {
    const p = new URLSearchParams();
    p.set("page", String(page));
    p.set("page_size", String(pageSize));
    if (search.trim()) p.set("q", search.trim());
    if (kasusFilter !== "ALL") p.set("kasus", kasusFilter);
    if (kecFilter !== "ALL") p.set("kecamatan", kecFilter);
    if (statusFilter !== "ALL") p.set("status", statusFilter);
    if (rtFilter !== "ALL") p.set("risiko_tinggi", rtFilter);
    return p.toString();
  }, [page, search, kasusFilter, kecFilter, statusFilter, rtFilter]);

  const { data: auditData, isLoading } = useQuery({
    queryKey: ["audits", queryParams],
    queryFn: () => apiGet<AuditListResponse>(`/audits?${queryParams}`),
  });

  const { data: auditItems = [] } = useQuery({
    queryKey: ["reference", "audit-items"],
    queryFn: () => apiGet<AuditItemRef[]>("/reference/audit-items"),
  });

  const { data: districts = [] } = useQuery({
    queryKey: ["reference", "districts"],
    queryFn: () => apiGet<DistrictRef[]>("/reference/districts"),
  });

  const { data: paramsData } = useQuery({
    queryKey: ["reference", "params"],
    queryFn: () => apiGet<ParameterRef>("/reference/params"),
  });

  const invalidateRelated = () => {
    queryClient.invalidateQueries({ queryKey: ["audits"] });
    queryClient.invalidateQueries({ queryKey: ["codings"] });
    queryClient.invalidateQueries({ queryKey: ["stats-summary"] });
    queryClient.invalidateQueries({ queryKey: ["risks"] });
    queryClient.invalidateQueries({ queryKey: ["geo-districts"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    queryClient.invalidateQueries({ queryKey: ["system-counts"] });
  };

  const createMut = useMutation({
    mutationFn: (body: AuditFormPayload) => apiPost<AuditRecord>("/audits", body),
    onSuccess: (created) => {
      invalidateRelated();
      toast.success(`Berkas ${created.kode_rm} berhasil ditambahkan.`);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, body }: { id: string; body: AuditFormPayload }) =>
      apiPut<AuditRecord>(`/audits/${id}`, body),
    onSuccess: (updated) => {
      invalidateRelated();
      toast.success(`Berkas ${updated.kode_rm} berhasil diperbarui.`);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggleMut = useMutation({
    mutationFn: ({ id, kode }: { id: string; kode: string }) =>
      apiPatch<AuditRecord>(`/audits/${id}/toggle-item`, { kode }),
    onSuccess: () => {
      invalidateRelated();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMut = useMutation({
    mutationFn: (row: AuditRecord) => apiDelete(`/audits/${row.id}`),
    onSuccess: (_, deletedRow) => {
      invalidateRelated();
      setDeleteTarget(null);
      toast.success(`Berkas ${deletedRow.kode_rm} dihapus.`, {
        duration: 6000,
        action: {
          label: "Batalkan",
          onClick: () => {
            void createMut.mutateAsync({
              kode_rm: deletedRow.kode_rm,
              tgl_pulang: deletedRow.tgl_pulang,
              kasus: deletedRow.kasus,
              kecamatan: deletedRow.kecamatan,
              risiko_tinggi: deletedRow.risiko_tinggi,
              items: deletedRow.items,
            });
          },
        },
      });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const bulkDeleteMut = useMutation({
    mutationFn: (ids: string[]) =>
      apiPost<{ deleted: number }>("/audits/bulk-delete", { ids }),
    onSuccess: (res) => {
      invalidateRelated();
      setSelectedIds([]);
      toast.success(`${res.deleted} berkas berhasil dihapus.`);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const clearAllMut = useMutation({
    mutationFn: () => apiDelete<{ message: string }>("/audits/all"),
    onSuccess: (res) => {
      invalidateRelated();
      setClearAllOpen(false);
      setClearConfirmText("");
      setSelectedIds([]);
      toast.success(res.message);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const rows = auditData?.items ?? [];
  const total = auditData?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const existingKodeRms = useMemo(() => rows.map((r) => r.kode_rm), [rows]);

  const allSelected =
    rows.length > 0 && rows.every((r) => selectedIds.includes(r.id));

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-primary dark:text-[#D6EEEF] sm:text-3xl">
            Audit & Pendataan Berkas Kamar Bersalin (VK)
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Pendataan berkas persalinan VK (Hipoglikemia neonatal, Ikterus neonatorum, & Asfiksia).
            Klik sel 1/0 untuk ubah cepat inline atau buka drawer input lengkap.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setImportOpen(true)}
            data-testid="btn-import-audit"
            className="gap-1.5"
          >
            <Upload className="h-4 w-4" />
            Impor CSV/XLSX
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              window.open("/api/audits/export?format=xlsx", "_blank", "noopener,noreferrer")
            }
            data-testid="btn-export-audit"
            className="gap-1.5"
          >
            <Download className="h-4 w-4" />
            Ekspor XLSX
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setClearAllOpen(true)}
            className="gap-1.5 text-destructive hover:text-destructive"
          >
            <Trash2 className="h-4 w-4" />
            Kosongkan Data
          </Button>
          <Button
            onClick={() => {
              setEditing(null);
              setDuplicateSrc(null);
              setDrawerOpen(true);
            }}
            data-testid="btn-tambah-audit"
            className="gap-1.5"
          >
            <Plus className="h-4 w-4" />
            Tambah Berkas
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="flex flex-wrap items-center gap-2.5 p-3">
          <div className="relative min-w-[200px] flex-1">
            <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari Kode RM atau Kecamatan..."
              className="pl-8"
              data-testid="input-search-audit"
            />
          </div>

          <Select
            value={kasusFilter}
            onValueChange={(v) => {
              setKasusFilter(v);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-[130px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua Kasus</SelectItem>
              <SelectItem value="Hipoglikemia neonatal">
                Hipoglikemia neonatal
              </SelectItem>
              <SelectItem value="Ikterus neonatorum">
                Ikterus neonatorum
              </SelectItem>
              <SelectItem value="Asfiksia">Asfiksia</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={kecFilter}
            onValueChange={(v) => {
              setKecFilter(v);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-[155px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua Kecamatan</SelectItem>
              {districts.map((d) => (
                <SelectItem key={d.id} value={d.nama}>
                  {d.nama}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={statusFilter}
            onValueChange={(v) => {
              setStatusFilter(v);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-[155px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua Status</SelectItem>
              <SelectItem value="Lengkap">Lengkap</SelectItem>
              <SelectItem value="Tidak Lengkap">Tidak Lengkap</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={rtFilter}
            onValueChange={(v) => {
              setRtFilter(v);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-[150px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Risiko: Semua</SelectItem>
              <SelectItem value="true">Risiko Tinggi</SelectItem>
              <SelectItem value="false">Non-Risiko Tinggi</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="flex items-center justify-between rounded-lg border border-primary/30 bg-primary/8 px-4 py-2.5 text-sm">
          <span className="font-medium">
            {selectedIds.length} berkas dipilih
          </span>
          <div className="flex gap-2">
            <Button
              size="xs"
              variant="destructive"
              onClick={() => bulkDeleteMut.mutate(selectedIds)}
              disabled={bulkDeleteMut.isPending}
              className="gap-1.5"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Hapus Terpilih
            </Button>
            <Button
              size="xs"
              variant="outline"
              onClick={() => setSelectedIds([])}
            >
              Batal Pilih
            </Button>
          </div>
        </div>
      )}

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="space-y-2 p-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-10 animate-pulse rounded bg-muted/60" />
              ))}
            </div>
          ) : rows.length === 0 ? (
            <div className="p-10 text-center text-sm text-muted-foreground">
              Belum ada berkas audit yang sesuai filter. Klik{" "}
              <strong>Tambah Berkas</strong> untuk mulai mengisi.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead className="w-[38px]">
                      <Checkbox
                        checked={allSelected}
                        onCheckedChange={(checked) => {
                          if (checked) setSelectedIds(rows.map((r) => r.id));
                          else setSelectedIds([]);
                        }}
                      />
                    </TableHead>
                    <TableHead className="sticky left-0 z-10 bg-muted/80 backdrop-blur-xs">
                      Kode RM
                    </TableHead>
                    <TableHead>Tgl Pulang</TableHead>
                    <TableHead>Kasus</TableHead>
                    <TableHead>Kecamatan</TableHead>
                    <TableHead className="text-center">RT</TableHead>
                    {auditItems.map((item) => (
                      <TableHead
                        key={item.kode}
                        title={`${item.kode}: ${item.item} (Bobot ${item.bobot})`}
                        className="px-1.5 text-center font-mono text-xs"
                      >
                        {item.kode}
                      </TableHead>
                    ))}
                    <TableHead className="text-right">Skor</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row, idx) => {
                    const isChecked = selectedIds.includes(row.id);
                    return (
                      <TableRow
                        key={row.id}
                        data-testid={`audit-table-row-${idx + 1}`}
                        className={cn(
                          row.risiko_tinggi && "bg-[#E4572E]/[0.03]",
                        )}
                      >
                        <TableCell>
                          <Checkbox
                            checked={isChecked}
                            onCheckedChange={(checked) => {
                              setSelectedIds((prev) =>
                                checked
                                  ? [...prev, row.id]
                                  : prev.filter((id) => id !== row.id),
                              );
                            }}
                          />
                        </TableCell>
                        <TableCell className="sticky left-0 z-10 bg-card font-mono font-bold text-primary dark:text-[#D6EEEF]">
                          {row.kode_rm}
                        </TableCell>
                        <TableCell className="whitespace-nowrap font-mono text-xs tabular-nums">
                          {row.tgl_pulang}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-[11px]">
                            {row.kasus}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs">{row.kecamatan}</TableCell>
                        <TableCell className="text-center">
                          {row.risiko_tinggi ? (
                            <span
                              title="Risiko Tinggi"
                              className="inline-flex items-center gap-0.5 rounded bg-[#C0392B]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#96281B] dark:text-[#FCA5A5]"
                            >
                              <AlertTriangle className="h-3 w-3" />
                              Ya
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        {auditItems.map((item) => {
                          const val = row.items[item.kode] === 1 ? 1 : 0;
                          return (
                            <TableCell key={item.kode} className="px-1 text-center">
                              <button
                                type="button"
                                onClick={() =>
                                  toggleMut.mutate({ id: row.id, kode: item.kode })
                                }
                                data-testid={`cell-${row.kode_rm}-${item.kode}`}
                                className={cn(
                                  "inline-flex h-6 w-6 items-center justify-center rounded font-mono text-xs font-bold transition-colors",
                                  val === 1
                                    ? "bg-[#3E9B6B]/20 text-[#1E6B43] hover:bg-[#3E9B6B]/30 dark:text-[#86EFAC]"
                                    : "bg-[#C0392B]/15 text-[#96281B] hover:bg-[#C0392B]/25 dark:text-[#FCA5A5]",
                                )}
                              >
                                {val}
                              </button>
                            </TableCell>
                          );
                        })}
                        <TableCell className="text-right font-mono font-bold tabular-nums">
                          {formatDecimal(row.skor)}%
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={cn(
                              "whitespace-nowrap text-[11px] font-semibold",
                              row.status === "Lengkap"
                                ? "border-[#3E9B6B]/40 bg-[#3E9B6B]/15 text-[#1E6B43] dark:text-[#86EFAC]"
                                : "border-[#E4572E]/40 bg-[#E4572E]/15 text-[#B53A15] dark:text-[#FDBA74]",
                            )}
                          >
                            {row.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              size="icon-xs"
                              variant="ghost"
                              title="Edit"
                              onClick={() => {
                                setEditing(row);
                                setDuplicateSrc(null);
                                setDrawerOpen(true);
                              }}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="icon-xs"
                              variant="ghost"
                              title="Duplikat"
                              onClick={() => {
                                setEditing(null);
                                setDuplicateSrc(row);
                                setDrawerOpen(true);
                              }}
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="icon-xs"
                              variant="ghost"
                              title="Hapus"
                              className="text-destructive"
                              onClick={() => setDeleteTarget(row)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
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

      {/* Pagination */}
      {total > pageSize && (
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            Menampilkan {rows.length} dari {total} berkas
          </span>
          <div className="flex items-center gap-2">
            <Button
              size="xs"
              variant="outline"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Sebelumnya
            </Button>
            <span>
              Halaman {page} / {totalPages}
            </span>
            <Button
              size="xs"
              variant="outline"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Berikutnya
            </Button>
          </div>
        </div>
      )}

      <AuditDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        editing={editing}
        initialDuplicate={duplicateSrc}
        auditItems={auditItems}
        districts={districts}
        batasLengkap={paramsData?.batas_lengkap ?? 80}
        existingKodeRms={existingKodeRms}
        isSaving={createMut.isPending || updateMut.isPending}
        onSave={async (payload, addAnother) => {
          if (editing) {
            await updateMut.mutateAsync({ id: editing.id, body: payload });
            setDrawerOpen(false);
          } else {
            await createMut.mutateAsync(payload);
            if (!addAnother) setDrawerOpen(false);
          }
        }}
      />

      <AuditImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        onImported={invalidateRelated}
      />

      {/* Delete Confirmation */}
      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Hapus Berkas Audit</DialogTitle>
            <DialogDescription>
              Hapus berkas <strong>{deleteTarget?.kode_rm}</strong>? Baris
              kodifikasi ICD-10 terkait juga akan ikut terhapus.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (deleteTarget) deleteMut.mutate(deleteTarget);
              }}
              disabled={deleteMut.isPending}
            >
              Hapus
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Clear All Confirmation */}
      <Dialog open={clearAllOpen} onOpenChange={setClearAllOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Kosongkan Semua Data Audit</DialogTitle>
            <DialogDescription>
              Ketik <strong>HAPUS</strong> untuk mengonfirmasi penghapusan seluruh
              berkas audit dan kodifikasi.
            </DialogDescription>
          </DialogHeader>
          <Input
            value={clearConfirmText}
            onChange={(e) => setClearConfirmText(e.target.value)}
            placeholder="Ketik HAPUS"
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setClearAllOpen(false)}>
              Batal
            </Button>
            <Button
              variant="destructive"
              disabled={clearConfirmText !== "HAPUS" || clearAllMut.isPending}
              onClick={() => clearAllMut.mutate()}
            >
              Kosongkan Semua
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
