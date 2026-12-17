import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Download,
  FileSpreadsheet,
  Info,
  Pencil,
  Plus,
  Save,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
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
import { Label } from "@/components/ui/label";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { apiDelete, apiGet, apiPost, apiPut } from "@/lib/api";
import { calculateAngkaSC, formatDecimal } from "@/lib/calculations";
import type {
  AuditItemRef,
  DiagnosisRef,
  DistrictRef,
  KomponenAudit,
  ParameterRef,
  RiskScaleRef,
} from "@/types/simpama";

const KOMPONEN_OPTIONS: KomponenAudit[] = [
  "Kelengkapan",
  "Keakuratan",
  "Ketepatan Waktu",
  "Aspek Legal",
];

export default function DataAcuan() {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [activeTab, setActiveTab] = useState("parameter");

  // Queries
  const { data: paramsData } = useQuery({
    queryKey: ["reference", "params"],
    queryFn: () => apiGet<ParameterRef>("/reference/params"),
  });
  const { data: auditItems = [] } = useQuery({
    queryKey: ["reference", "audit-items"],
    queryFn: () => apiGet<AuditItemRef[]>("/reference/audit-items"),
  });
  const { data: diagnoses = [] } = useQuery({
    queryKey: ["reference", "diagnoses"],
    queryFn: () => apiGet<DiagnosisRef[]>("/reference/diagnoses"),
  });
  const { data: districts = [] } = useQuery({
    queryKey: ["reference", "districts"],
    queryFn: () => apiGet<DistrictRef[]>("/reference/districts"),
  });
  const { data: riskScaleData } = useQuery({
    queryKey: ["reference", "risk-scale"],
    queryFn: () => apiGet<RiskScaleRef>("/reference/risk-scale"),
  });

  // Invalidate all dependent queries after any reference change
  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ["reference"] });
    queryClient.invalidateQueries({ queryKey: ["system-counts"] });
    queryClient.invalidateQueries({ queryKey: ["audits"] });
    queryClient.invalidateQueries({ queryKey: ["codings"] });
    queryClient.invalidateQueries({ queryKey: ["stats-summary"] });
    queryClient.invalidateQueries({ queryKey: ["risks"] });
    queryClient.invalidateQueries({ queryKey: ["geo-districts"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
  };

  // Parameter Form State
  const [paramForm, setParamForm] = useState({
    nama_rs: "",
    unit: "",
    periode: "",
    batas_lengkap: 80,
    total_persalinan: 120,
    jumlah_sc: 38,
    batas_kuning: 70,
  });

  useEffect(() => {
    if (paramsData) {
      setParamForm({
        nama_rs: paramsData.nama_rs,
        unit: paramsData.unit,
        periode: paramsData.periode,
        batas_lengkap: paramsData.batas_lengkap,
        total_persalinan: paramsData.total_persalinan,
        jumlah_sc: paramsData.jumlah_sc,
        batas_kuning: paramsData.batas_kuning,
      });
    }
  }, [paramsData]);

  const saveParamsMut = useMutation({
    mutationFn: (body: typeof paramForm) =>
      apiPut<ParameterRef>("/reference/params", body),
    onSuccess: () => {
      invalidateAll();
      toast.success("Parameter RS & ambang mutu berhasil disimpan.");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // Risk Scale Form State
  const [scaleForm, setScaleForm] = useState({
    batas_tinggi: 15,
    batas_sedang: 8,
    likelihood_gt_50: 5,
    likelihood_gt_30: 4,
    likelihood_gt_20: 3,
    likelihood_gt_10: 2,
    likelihood_default: 1,
  });

  useEffect(() => {
    if (riskScaleData) {
      setScaleForm({
        batas_tinggi: riskScaleData.batas_tinggi,
        batas_sedang: riskScaleData.batas_sedang,
        likelihood_gt_50: riskScaleData.likelihood_gt_50,
        likelihood_gt_30: riskScaleData.likelihood_gt_30,
        likelihood_gt_20: riskScaleData.likelihood_gt_20,
        likelihood_gt_10: riskScaleData.likelihood_gt_10,
        likelihood_default: riskScaleData.likelihood_default,
      });
    }
  }, [riskScaleData]);

  const saveScaleMut = useMutation({
    mutationFn: (body: typeof scaleForm) =>
      apiPut<RiskScaleRef>("/reference/risk-scale", body),
    onSuccess: () => {
      invalidateAll();
      toast.success("Skala risiko & aturan likelihood berhasil disimpan.");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // Audit Item Dialog
  const [itemDialog, setItemDialog] = useState<{
    open: boolean;
    editing: AuditItemRef | null;
  }>({ open: false, editing: null });
  const [itemForm, setItemForm] = useState({
    kode: "",
    item: "",
    komponen: "Kelengkapan" as KomponenAudit,
    bobot: 2,
    dampak: 3,
    standar: "",
    risiko: "",
  });

  const openItemModal = (row: AuditItemRef | null) => {
    if (row) {
      setItemForm({
        kode: row.kode,
        item: row.item,
        komponen: row.komponen,
        bobot: row.bobot,
        dampak: row.dampak,
        standar: row.standar,
        risiko: row.risiko,
      });
    } else {
      setItemForm({
        kode: `I${auditItems.length + 1}`,
        item: "",
        komponen: "Kelengkapan",
        bobot: 2,
        dampak: 3,
        standar: "MIRM – kelengkapan RM",
        risiko: "",
      });
    }
    setItemDialog({ open: true, editing: row });
  };

  const saveItemMut = useMutation({
    mutationFn: async () => {
      if (itemDialog.editing) {
        return apiPut<AuditItemRef>(
          `/reference/audit-items/${itemDialog.editing.id}`,
          itemForm,
        );
      }
      return apiPost<AuditItemRef>("/reference/audit-items", itemForm);
    },
    onSuccess: () => {
      invalidateAll();
      setItemDialog({ open: false, editing: null });
      toast.success("Item audit berhasil disimpan.");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // Diagnosis Dialog
  const [diagDialog, setDiagDialog] = useState<{
    open: boolean;
    editing: DiagnosisRef | null;
  }>({ open: false, editing: null });
  const [diagForm, setDiagForm] = useState({ nama: "", kode_icd10: "" });
  const [diagSearch, setDiagSearch] = useState("");

  const filteredDiagnoses = useMemo(() => {
    const q = diagSearch.trim().toLowerCase();
    const sorted = [...diagnoses].sort((a, b) =>
      a.kode_icd10.localeCompare(b.kode_icd10),
    );
    if (!q) return sorted;
    return sorted.filter(
      (d) =>
        d.nama.toLowerCase().includes(q) ||
        d.kode_icd10.toLowerCase().includes(q),
    );
  }, [diagnoses, diagSearch]);

  const openDiagModal = (row: DiagnosisRef | null) => {
    setDiagForm(
      row
        ? { nama: row.nama, kode_icd10: row.kode_icd10 }
        : { nama: "", kode_icd10: "" },
    );
    setDiagDialog({ open: true, editing: row });
  };

  const saveDiagMut = useMutation({
    mutationFn: async () => {
      if (diagDialog.editing) {
        return apiPut<DiagnosisRef>(
          `/reference/diagnoses/${diagDialog.editing.id}`,
          diagForm,
        );
      }
      return apiPost<DiagnosisRef>("/reference/diagnoses", diagForm);
    },
    onSuccess: () => {
      invalidateAll();
      setDiagDialog({ open: false, editing: null });
      toast.success("Diagnosis & kode ICD-10 berhasil disimpan.");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // District Dialog
  const [distDialog, setDistDialog] = useState<{
    open: boolean;
    editing: DistrictRef | null;
  }>({ open: false, editing: null });
  const [distForm, setDistForm] = useState({ kode_wilayah: "", nama: "" });

  const openDistModal = (row: DistrictRef | null) => {
    setDistForm(
      row
        ? { kode_wilayah: row.kode_wilayah, nama: row.nama }
        : {
            kode_wilayah: `KEC${String(districts.length + 1).padStart(2, "0")}`,
            nama: "",
          },
    );
    setDistDialog({ open: true, editing: row });
  };

  const saveDistMut = useMutation({
    mutationFn: async () => {
      if (distDialog.editing) {
        return apiPut<DistrictRef>(
          `/reference/districts/${distDialog.editing.id}`,
          distForm,
        );
      }
      return apiPost<DistrictRef>("/reference/districts", distForm);
    },
    onSuccess: () => {
      invalidateAll();
      setDistDialog({ open: false, editing: null });
      toast.success("Data kecamatan berhasil disimpan.");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<{
    type: "audit-items" | "diagnoses" | "districts";
    id: string;
    label: string;
  } | null>(null);

  const deleteMut = useMutation({
    mutationFn: async () => {
      if (!deleteTarget) return;
      return apiDelete(`/reference/${deleteTarget.type}/${deleteTarget.id}`);
    },
    onSuccess: () => {
      invalidateAll();
      toast.success(`"${deleteTarget?.label}" berhasil dihapus.`);
      setDeleteTarget(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // Workbook Export / Import
  const [isImporting, setIsImporting] = useState(false);

  const handleImportWorkbook = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsImporting(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/workbook/import", {
        method: "POST",
        body: fd,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: "Gagal impor." }));
        throw new Error(err.detail || "Gagal mengimpor workbook .xlsx");
      }
      invalidateAll();
      toast.success("Workbook .xlsx berhasil diimpor.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal impor workbook.");
    } finally {
      setIsImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const angkaScPreview = calculateAngkaSC(
    paramForm.jumlah_sc,
    paramForm.total_persalinan,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-primary dark:text-[#D6EEEF] sm:text-3xl">
            Data Acuan & Workbook .xlsx
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Pengelolaan parameter RS, item audit berbobot, diagnosis ICD-10,
            kecamatan Sleman, dan skala risiko.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx"
            className="hidden"
            onChange={handleImportWorkbook}
          />
          <Button
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            disabled={isImporting}
            data-testid="btn-import-workbook"
            className="gap-2"
          >
            <Upload className="h-4 w-4" />
            {isImporting ? "Mengimpor..." : "Impor .xlsx"}
          </Button>
          <Button
            onClick={() =>
              window.open("/api/workbook/export", "_blank", "noopener,noreferrer")
            }
            data-testid="btn-export-workbook"
            className="gap-2"
          >
            <Download className="h-4 w-4" />
            Ekspor Workbook .xlsx
          </Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="flex w-full flex-wrap justify-start gap-1">
          <TabsTrigger value="parameter" data-testid="tab-parameter">
            Parameter RS
          </TabsTrigger>
          <TabsTrigger value="items" data-testid="tab-audit-items">
            Item Audit ({auditItems.length})
          </TabsTrigger>
          <TabsTrigger value="diagnoses" data-testid="tab-diagnoses">
            Diagnosis & ICD-10 ({diagnoses.length})
          </TabsTrigger>
          <TabsTrigger value="districts" data-testid="tab-districts">
            Kecamatan ({districts.length})
          </TabsTrigger>
          <TabsTrigger value="scale" data-testid="tab-risk-scale">
            Skala Risiko
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: PARAMETER */}
        <TabsContent value="parameter" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="font-heading flex items-center gap-2 text-lg text-primary dark:text-[#D6EEEF]">
                <FileSpreadsheet className="h-5 w-5 text-primary" />
                Parameter Rumah Sakit & Ambang Mutu
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  saveParamsMut.mutate(paramForm);
                }}
                className="grid grid-cols-1 gap-4 md:grid-cols-2"
              >
                <div className="space-y-1.5">
                  <Label htmlFor="param-nama-rs">Nama Rumah Sakit</Label>
                  <Input
                    id="param-nama-rs"
                    value={paramForm.nama_rs}
                    onChange={(e) =>
                      setParamForm({ ...paramForm, nama_rs: e.target.value })
                    }
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="param-unit">Unit Diaudit</Label>
                  <Input
                    id="param-unit"
                    value={paramForm.unit}
                    onChange={(e) =>
                      setParamForm({ ...paramForm, unit: e.target.value })
                    }
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="param-periode">Periode</Label>
                  <Input
                    id="param-periode"
                    value={paramForm.periode}
                    onChange={(e) =>
                      setParamForm({ ...paramForm, periode: e.target.value })
                    }
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="param-batas-lengkap">
                    Batas Skor Berkas Lengkap (%)
                  </Label>
                  <Input
                    id="param-batas-lengkap"
                    type="number"
                    min={0}
                    max={100}
                    step={0.5}
                    value={paramForm.batas_lengkap}
                    onChange={(e) =>
                      setParamForm({
                        ...paramForm,
                        batas_lengkap: Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="param-total-persalinan">
                    Total Persalinan Periode
                  </Label>
                  <Input
                    id="param-total-persalinan"
                    type="number"
                    min={0}
                    value={paramForm.total_persalinan}
                    onChange={(e) =>
                      setParamForm({
                        ...paramForm,
                        total_persalinan: Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="param-jumlah-sc">
                    Jumlah Kasus Prioritas VK (Proporsi: {formatDecimal(angkaScPreview)}%)
                  </Label>
                  <Input
                    id="param-jumlah-sc"
                    type="number"
                    min={0}
                    value={paramForm.jumlah_sc}
                    onChange={(e) =>
                      setParamForm({
                        ...paramForm,
                        jumlah_sc: Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="param-batas-kuning">
                    Batas Zona Kuning Peta (Skor Rata-rata)
                  </Label>
                  <Input
                    id="param-batas-kuning"
                    type="number"
                    min={0}
                    max={100}
                    step={0.5}
                    value={paramForm.batas_kuning}
                    onChange={(e) =>
                      setParamForm({
                        ...paramForm,
                        batas_kuning: Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div className="flex items-end justify-end md:col-span-2">
                  <Button
                    type="submit"
                    disabled={saveParamsMut.isPending}
                    data-testid="btn-save-params"
                    className="gap-2"
                  >
                    <Save className="h-4 w-4" />
                    {saveParamsMut.isPending ? "Menyimpan..." : "Simpan Parameter"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 2: AUDIT ITEMS */}
        <TabsContent value="items" className="mt-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle className="font-heading text-lg text-primary dark:text-[#D6EEEF]">
                Daftar Item Audit Berbobot
              </CardTitle>
              <Button
                size="sm"
                onClick={() => openItemModal(null)}
                data-testid="btn-add-audit-item"
                className="gap-1.5"
              >
                <Plus className="h-4 w-4" />
                Tambah Item
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40">
                      <TableHead className="w-[70px]">Kode</TableHead>
                      <TableHead>Item Audit</TableHead>
                      <TableHead>Komponen</TableHead>
                      <TableHead className="text-center">Bobot</TableHead>
                      <TableHead className="text-center">Dampak</TableHead>
                      <TableHead>Standar Akreditasi</TableHead>
                      <TableHead className="w-[90px] text-right">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {auditItems.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell className="font-mono font-bold text-primary dark:text-[#D6EEEF]">
                          {row.kode}
                        </TableCell>
                        <TableCell>
                          <p className="font-medium">{row.item}</p>
                          <p className="text-xs text-muted-foreground">
                            Risiko: {row.risiko}
                          </p>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{row.komponen}</Badge>
                        </TableCell>
                        <TableCell className="text-center font-mono tabular-nums">
                          {row.bobot}
                        </TableCell>
                        <TableCell className="text-center font-mono tabular-nums">
                          {row.dampak}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {row.standar}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              size="icon-xs"
                              variant="ghost"
                              onClick={() => openItemModal(row)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="icon-xs"
                              variant="ghost"
                              className="text-destructive"
                              onClick={() =>
                                setDeleteTarget({
                                  type: "audit-items",
                                  id: row.id,
                                  label: `${row.kode} – ${row.item}`,
                                })
                              }
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 3: DIAGNOSES */}
        <TabsContent value="diagnoses" className="mt-4 space-y-4">
          <div className="flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/5 px-4 py-2.5 text-xs text-foreground">
            <Info className="h-4 w-4 shrink-0 text-primary" />
            <span>
              <strong>Catatan:</strong> Verifikasi dengan ICD-10 resmi sebelum
              dipakai untuk pelaporan klaim INA-CBG.
            </span>
          </div>
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle className="font-heading text-lg text-primary dark:text-[#D6EEEF]">
                Katalog ICD-10 (2019) & Diagnosis Prioritas ({filteredDiagnoses.length})
              </CardTitle>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-[220px]">
                  <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    value={diagSearch}
                    onChange={(e) => setDiagSearch(e.target.value)}
                    placeholder="Cari kode / diagnosis..."
                    className="h-8 pl-8 text-xs"
                    data-testid="input-search-diagnoses"
                  />
                </div>
                <Button
                  size="sm"
                  onClick={() => openDiagModal(null)}
                  data-testid="btn-add-diagnosis"
                  className="gap-1.5"
                >
                  <Plus className="h-4 w-4" />
                  Tambah Diagnosis
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead>Diagnosis di Resume</TableHead>
                    <TableHead className="w-[160px]">Kode ICD-10 Acuan</TableHead>
                    <TableHead className="w-[90px] text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredDiagnoses.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell className="font-medium">{row.nama}</TableCell>
                      <TableCell className="font-mono font-bold text-primary dark:text-[#D6EEEF]">
                        {row.kode_icd10}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            onClick={() => openDiagModal(row)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            className="text-destructive"
                            onClick={() =>
                              setDeleteTarget({
                                type: "diagnoses",
                                id: row.id,
                                label: `${row.nama} (${row.kode_icd10})`,
                              })
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 4: DISTRICTS */}
        <TabsContent value="districts" className="mt-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle className="font-heading text-lg text-primary dark:text-[#D6EEEF]">
                Kecamatan Wilayah Rujukan (Kunci Join QGIS)
              </CardTitle>
              <Button
                size="sm"
                onClick={() => openDistModal(null)}
                data-testid="btn-add-district"
                className="gap-1.5"
              >
                <Plus className="h-4 w-4" />
                Tambah Kecamatan
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead className="w-[150px]">KODE_WILAYAH</TableHead>
                    <TableHead>Nama Kecamatan</TableHead>
                    <TableHead className="w-[90px] text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {districts.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell className="font-mono font-bold text-primary dark:text-[#D6EEEF]">
                        {row.kode_wilayah}
                      </TableCell>
                      <TableCell className="font-medium">{row.nama}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            onClick={() => openDistModal(row)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            className="text-destructive"
                            onClick={() =>
                              setDeleteTarget({
                                type: "districts",
                                id: row.id,
                                label: `${row.kode_wilayah} – ${row.nama}`,
                              })
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 5: RISK SCALE */}
        <TabsContent value="scale" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="font-heading text-lg text-primary dark:text-[#D6EEEF]">
                Skala Risiko & Aturan Likelihood Otomatis
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  saveScaleMut.mutate(scaleForm);
                }}
                className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
              >
                <div className="space-y-1.5">
                  <Label>Batas Skor Tinggi (≥)</Label>
                  <Input
                    type="number"
                    min={1}
                    max={25}
                    value={scaleForm.batas_tinggi}
                    onChange={(e) =>
                      setScaleForm({
                        ...scaleForm,
                        batas_tinggi: Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Batas Skor Sedang (≥)</Label>
                  <Input
                    type="number"
                    min={1}
                    max={25}
                    value={scaleForm.batas_sedang}
                    onChange={(e) =>
                      setScaleForm({
                        ...scaleForm,
                        batas_sedang: Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Likelihood jika &gt;50% Tdk Lkp</Label>
                  <Input
                    type="number"
                    min={1}
                    max={5}
                    value={scaleForm.likelihood_gt_50}
                    onChange={(e) =>
                      setScaleForm({
                        ...scaleForm,
                        likelihood_gt_50: Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Likelihood jika &gt;30%</Label>
                  <Input
                    type="number"
                    min={1}
                    max={5}
                    value={scaleForm.likelihood_gt_30}
                    onChange={(e) =>
                      setScaleForm({
                        ...scaleForm,
                        likelihood_gt_30: Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Likelihood jika &gt;20%</Label>
                  <Input
                    type="number"
                    min={1}
                    max={5}
                    value={scaleForm.likelihood_gt_20}
                    onChange={(e) =>
                      setScaleForm({
                        ...scaleForm,
                        likelihood_gt_20: Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Likelihood jika &gt;10%</Label>
                  <Input
                    type="number"
                    min={1}
                    max={5}
                    value={scaleForm.likelihood_gt_10}
                    onChange={(e) =>
                      setScaleForm({
                        ...scaleForm,
                        likelihood_gt_10: Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Likelihood Default (≤10% / Kosong)</Label>
                  <Input
                    type="number"
                    min={1}
                    max={5}
                    value={scaleForm.likelihood_default}
                    onChange={(e) =>
                      setScaleForm({
                        ...scaleForm,
                        likelihood_default: Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div className="flex items-end justify-end sm:col-span-2 lg:col-span-4">
                  <Button
                    type="submit"
                    disabled={saveScaleMut.isPending}
                    data-testid="btn-save-scale"
                    className="gap-2"
                  >
                    <Save className="h-4 w-4" />
                    Simpan Skala Risiko
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Audit Item Modal */}
      <Dialog
        open={itemDialog.open}
        onOpenChange={(open) => setItemDialog({ ...itemDialog, open })}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {itemDialog.editing ? "Edit Item Audit" : "Tambah Item Audit"}
            </DialogTitle>
            <DialogDescription>
              Perubahan bobot atau item akan menghitung ulang skor audit secara otomatis.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveItemMut.mutate();
            }}
            className="space-y-3"
          >
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label>Kode</Label>
                <Input
                  value={itemForm.kode}
                  onChange={(e) =>
                    setItemForm({ ...itemForm, kode: e.target.value.toUpperCase() })
                  }
                  required
                />
              </div>
              <div className="col-span-2 space-y-1">
                <Label>Komponen</Label>
                <Select
                  value={itemForm.komponen}
                  onValueChange={(v) =>
                    setItemForm({ ...itemForm, komponen: v as KomponenAudit })
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {KOMPONEN_OPTIONS.map((k) => (
                      <SelectItem key={k} value={k}>
                        {k}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1">
              <Label>Nama Item Audit</Label>
              <Input
                value={itemForm.item}
                onChange={(e) => setItemForm({ ...itemForm, item: e.target.value })}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Bobot (1–10)</Label>
                <Input
                  type="number"
                  min={1}
                  max={10}
                  value={itemForm.bobot}
                  onChange={(e) =>
                    setItemForm({ ...itemForm, bobot: Number(e.target.value) })
                  }
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Dampak (1–5)</Label>
                <Input
                  type="number"
                  min={1}
                  max={5}
                  value={itemForm.dampak}
                  onChange={(e) =>
                    setItemForm({ ...itemForm, dampak: Number(e.target.value) })
                  }
                  required
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Standar Akreditasi</Label>
              <Input
                value={itemForm.standar}
                onChange={(e) =>
                  setItemForm({ ...itemForm, standar: e.target.value })
                }
                required
              />
            </div>
            <div className="space-y-1">
              <Label>Risiko jika Tidak Terpenuhi</Label>
              <Textarea
                rows={2}
                value={itemForm.risiko}
                onChange={(e) =>
                  setItemForm({ ...itemForm, risiko: e.target.value })
                }
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setItemDialog({ open: false, editing: null })}
              >
                Batal
              </Button>
              <Button type="submit" disabled={saveItemMut.isPending}>
                Simpan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Diagnosis Modal */}
      <Dialog
        open={diagDialog.open}
        onOpenChange={(open) => setDiagDialog({ ...diagDialog, open })}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {diagDialog.editing ? "Edit Diagnosis" : "Tambah Diagnosis"}
            </DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveDiagMut.mutate();
            }}
            className="space-y-3"
          >
            <div className="space-y-1">
              <Label>Nama Diagnosis Resume</Label>
              <Input
                value={diagForm.nama}
                onChange={(e) =>
                  setDiagForm({ ...diagForm, nama: e.target.value })
                }
                required
              />
            </div>
            <div className="space-y-1">
              <Label>Kode ICD-10 Acuan</Label>
              <Input
                value={diagForm.kode_icd10}
                onChange={(e) =>
                  setDiagForm({
                    ...diagForm,
                    kode_icd10: e.target.value.toUpperCase(),
                  })
                }
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDiagDialog({ open: false, editing: null })}
              >
                Batal
              </Button>
              <Button type="submit" disabled={saveDiagMut.isPending}>
                Simpan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* District Modal */}
      <Dialog
        open={distDialog.open}
        onOpenChange={(open) => setDistDialog({ ...distDialog, open })}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {distDialog.editing ? "Edit Kecamatan" : "Tambah Kecamatan"}
            </DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveDistMut.mutate();
            }}
            className="space-y-3"
          >
            <div className="space-y-1">
              <Label>Kode Wilayah (QGIS)</Label>
              <Input
                value={distForm.kode_wilayah}
                onChange={(e) =>
                  setDistForm({
                    ...distForm,
                    kode_wilayah: e.target.value.toUpperCase(),
                  })
                }
                required
              />
            </div>
            <div className="space-y-1">
              <Label>Nama Kecamatan</Label>
              <Input
                value={distForm.nama}
                onChange={(e) =>
                  setDistForm({ ...distForm, nama: e.target.value })
                }
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDistDialog({ open: false, editing: null })}
              >
                Batal
              </Button>
              <Button type="submit" disabled={saveDistMut.isPending}>
                Simpan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Konfirmasi Hapus Data Acuan</DialogTitle>
            <DialogDescription>
              Yakin ingin menghapus <strong>{deleteTarget?.label}</strong>?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={() => deleteMut.mutate()}
              disabled={deleteMut.isPending}
            >
              Hapus
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
