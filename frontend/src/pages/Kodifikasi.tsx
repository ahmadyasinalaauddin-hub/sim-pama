import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  HelpCircle,
  Pencil,
  Search,
  X,
  XCircle,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { apiGet, apiPut } from "@/lib/api";
import { formatDecimal } from "@/lib/calculations";
import { cn } from "@/lib/utils";
import type { CodingRecord, DiagnosisRef } from "@/types/simpama";

export default function Kodifikasi() {
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<{
    diagnosis_resume: string;
    kode_tertulis: string;
  } | null>(null);

  const { data: codings = [], isLoading } = useQuery({
    queryKey: ["codings"],
    queryFn: () => apiGet<CodingRecord[]>("/coding"),
  });

  const { data: diagnoses = [] } = useQuery({
    queryKey: ["reference", "diagnoses"],
    queryFn: () => apiGet<DiagnosisRef[]>("/reference/diagnoses"),
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ["codings"] });
    queryClient.invalidateQueries({ queryKey: ["stats-summary"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    queryClient.invalidateQueries({ queryKey: ["system-counts"] });
  };

  const updateMut = useMutation({
    mutationFn: ({
      id,
      body,
    }: {
      id: string;
      body: { diagnosis_resume: string; kode_tertulis: string };
      prev?: { diagnosis_resume: string; kode_tertulis: string };
    }) => apiPut<CodingRecord>(`/coding/${id}`, body),
    onSuccess: (updated, vars) => {
      invalidateAll();
      setEditingId(null);
      setDraft(null);
      toast.success(`Kodifikasi ${updated.kode_rm} diperbarui.`, {
        duration: 6000,
        action: vars.prev
          ? {
              label: "Batalkan",
              onClick: () => {
                void apiPut(`/coding/${vars.id}`, vars.prev).then(() => {
                  invalidateAll();
                });
              },
            }
          : undefined,
      });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const stats = useMemo(() => {
    let sesuai = 0;
    let tidakSesuai = 0;
    let belum = 0;
    for (const c of codings) {
      if (c.status === "Sesuai") sesuai += 1;
      else if (c.status === "Tidak Sesuai") tidakSesuai += 1;
      else belum += 1;
    }
    const rated = sesuai + tidakSesuai;
    const pct = rated > 0 ? Math.round((sesuai / rated) * 1000) / 10 : 0;
    return { sesuai, tidakSesuai, belum, pct };
  }, [codings]);

  const filtered = useMemo(() => {
    return codings.filter((c) => {
      if (statusFilter === "BELUM" && c.status !== "") return false;
      if (
        statusFilter !== "ALL" &&
        statusFilter !== "BELUM" &&
        c.status !== statusFilter
      ) {
        return false;
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        if (
          !c.kode_rm.toLowerCase().includes(q) &&
          !c.diagnosis_resume.toLowerCase().includes(q) &&
          !c.kode_tertulis.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [codings, statusFilter, search]);

  const donutData = [
    { name: "Sesuai", value: stats.sesuai, color: "#3E9B6B" },
    { name: "Tidak Sesuai", value: stats.tidakSesuai, color: "#C0392B" },
    { name: "Belum Diisi", value: stats.belum, color: "#D1D5DB" },
  ].filter((d) => d.value > 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-bold tracking-tight text-primary dark:text-[#D6EEEF] sm:text-3xl">
          Kodifikasi ICD-10
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Validasi kesesuaian kode ICD-10 tertulis pada berkas RM terhadap kode
          acuan diagnosis resume.
        </p>
      </div>

      {/* Summary Cards + Donut */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
        <Card className="border-l-4 border-l-[#3E9B6B]">
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Sesuai
              </p>
              <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-[#2A7B52] dark:text-[#86EFAC]">
                {stats.sesuai}
              </p>
            </div>
            <CheckCircle2 className="h-6 w-6 text-[#3E9B6B]" />
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-[#C0392B]">
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Tidak Sesuai
              </p>
              <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-[#C0392B] dark:text-[#FCA5A5]">
                {stats.tidakSesuai}
              </p>
            </div>
            <XCircle className="h-6 w-6 text-[#C0392B]" />
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-border">
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Belum Diisi
              </p>
              <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-muted-foreground">
                {stats.belum}
              </p>
            </div>
            <HelpCircle className="h-6 w-6 text-muted-foreground" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Ketepatan Kode
              </p>
              <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-primary dark:text-[#D6EEEF]">
                {formatDecimal(stats.pct)}%
              </p>
            </div>
            <div className="h-16 w-20">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={
                      donutData.length > 0
                        ? donutData
                        : [{ name: "Kosong", value: 1, color: "#E5E7EB" }]
                    }
                    dataKey="value"
                    innerRadius={18}
                    outerRadius={28}
                    strokeWidth={0}
                  >
                    {(donutData.length > 0
                      ? donutData
                      : [{ name: "Kosong", value: 1, color: "#E5E7EB" }]
                    ).map((d, i) => (
                      <Cell key={i} fill={d.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Table */}
      <Card>
        <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="font-heading text-lg text-primary dark:text-[#D6EEEF]">
            Daftar Kodifikasi ({filtered.length})
          </CardTitle>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-[220px]">
              <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari Kode RM / Diagnosis..."
                className="pl-8"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[155px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Status</SelectItem>
                <SelectItem value="Sesuai">Sesuai</SelectItem>
                <SelectItem value="Tidak Sesuai">Tidak Sesuai</SelectItem>
                <SelectItem value="BELUM">Belum Diisi</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {isLoading ? (
            <div className="space-y-2 p-6">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-10 animate-pulse rounded bg-muted/60" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              Tidak ada data kodifikasi yang sesuai filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <datalist id="icd10-suggestions">
                {diagnoses.map((d) => (
                  <option key={d.id} value={d.kode_icd10}>
                    {d.nama}
                  </option>
                ))}
              </datalist>

              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead className="w-[50px]">No</TableHead>
                    <TableHead>Kode RM</TableHead>
                    <TableHead>Kasus</TableHead>
                    <TableHead className="min-w-[230px]">
                      Diagnosis di Resume
                    </TableHead>
                    <TableHead>Kode Tertulis</TableHead>
                    <TableHead>Kode Benar</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-[90px] text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((row, idx) => {
                    const isEditing = editingId === row.id && draft !== null;
                    const isMismatch = row.status === "Tidak Sesuai";

                    return (
                      <TableRow
                        key={row.id}
                        data-testid={`coding-row-${row.kode_rm}`}
                        className={cn(isMismatch && "bg-[#C0392B]/[0.06]")}
                      >
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {idx + 1}
                        </TableCell>
                        <TableCell className="font-mono font-bold text-primary dark:text-[#D6EEEF]">
                          {row.kode_rm}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-[11px]">
                            {row.kasus}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {isEditing ? (
                            <Select
                              value={draft.diagnosis_resume}
                              onValueChange={(v) =>
                                setDraft({ ...draft, diagnosis_resume: v })
                              }
                            >
                              <SelectTrigger className="w-full text-xs">
                                <SelectValue placeholder="Pilih diagnosis" />
                              </SelectTrigger>
                              <SelectContent>
                                {diagnoses.map((d) => (
                                  <SelectItem key={d.id} value={d.nama}>
                                    {d.nama} ({d.kode_icd10})
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          ) : (
                            <span className="text-sm">
                              {row.diagnosis_resume || "—"}
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          {isEditing ? (
                            <Input
                              list="icd10-suggestions"
                              value={draft.kode_tertulis}
                              onChange={(e) =>
                                setDraft({
                                  ...draft,
                                  kode_tertulis: e.target.value.toUpperCase(),
                                })
                              }
                              className="h-8 w-[110px] font-mono text-xs"
                              placeholder="O42.9"
                            />
                          ) : isMismatch ? (
                            <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-[#96281B] dark:text-[#FCA5A5]">
                              {row.kode_tertulis || "—"}
                              <ArrowRight className="h-3 w-3" />
                              {row.kode_benar}
                            </span>
                          ) : (
                            <span className="font-mono font-semibold">
                              {row.kode_tertulis || "—"}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {row.kode_benar || "—"}
                        </TableCell>
                        <TableCell>
                          {row.status ? (
                            <Badge
                              variant="outline"
                              className={cn(
                                "text-[11px] font-semibold",
                                row.status === "Sesuai"
                                  ? "border-[#3E9B6B]/40 bg-[#3E9B6B]/15 text-[#1E6B43] dark:text-[#86EFAC]"
                                  : "border-[#C0392B]/40 bg-[#C0392B]/15 text-[#96281B] dark:text-[#FCA5A5]",
                              )}
                            >
                              {row.status}
                            </Badge>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              Belum diisi
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          {isEditing ? (
                            <div className="flex justify-end gap-1">
                              <Button
                                size="icon-xs"
                                onClick={() =>
                                  updateMut.mutate({
                                    id: row.id,
                                    body: draft,
                                    prev: {
                                      diagnosis_resume: row.diagnosis_resume,
                                      kode_tertulis: row.kode_tertulis,
                                    },
                                  })
                                }
                                disabled={updateMut.isPending}
                              >
                                <Check className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                size="icon-xs"
                                variant="outline"
                                onClick={() => {
                                  setEditingId(null);
                                  setDraft(null);
                                }}
                              >
                                <X className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          ) : (
                            <Button
                              size="icon-xs"
                              variant="ghost"
                              onClick={() => {
                                setEditingId(row.id);
                                setDraft({
                                  diagnosis_resume: row.diagnosis_resume,
                                  kode_tertulis: row.kode_tertulis,
                                });
                              }}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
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
    </div>
  );
}
