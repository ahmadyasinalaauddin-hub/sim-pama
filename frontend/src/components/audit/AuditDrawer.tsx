import { AlertCircle, CheckSquare, RotateCcw, Square } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  calculateAuditScore,
  formatDecimal,
  getAuditStatus,
} from "@/lib/calculations";
import { cn } from "@/lib/utils";
import type {
  AuditItemRef,
  AuditRecord,
  DistrictRef,
  KasusType,
  KomponenAudit,
} from "@/types/simpama";

export interface AuditFormPayload {
  kode_rm: string;
  tgl_pulang: string;
  kasus: KasusType;
  kecamatan: string;
  risiko_tinggi: boolean;
  items: Record<string, number>;
}

interface AuditDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: AuditRecord | null;
  initialDuplicate?: AuditRecord | null;
  auditItems: AuditItemRef[];
  districts: DistrictRef[];
  batasLengkap: number;
  existingKodeRms: string[];
  onSave: (payload: AuditFormPayload, addAnother: boolean) => Promise<void>;
  isSaving: boolean;
}

const KOMPONEN_ORDER: KomponenAudit[] = [
  "Kelengkapan",
  "Keakuratan",
  "Ketepatan Waktu",
  "Aspek Legal",
];

function buildInitialState(
  editing: AuditRecord | null,
  duplicate: AuditRecord | null,
  auditItems: AuditItemRef[],
  districts: DistrictRef[],
): AuditFormPayload {
  const src = editing ?? duplicate;
  const defaultItems: Record<string, number> = {};
  for (const item of auditItems) {
    defaultItems[item.kode] = src ? (src.items[item.kode] === 1 ? 1 : 0) : 0;
  }
  return {
    kode_rm: editing ? editing.kode_rm : "",
    tgl_pulang: src?.tgl_pulang || new Date().toISOString().slice(0, 10),
    kasus: src?.kasus || "Hipoglikemia neonatal",
    kecamatan: src?.kecamatan || districts[0]?.nama || "",
    risiko_tinggi: src?.risiko_tinggi ?? false,
    items: defaultItems,
  };
}

export default function AuditDrawer({
  open,
  onOpenChange,
  editing,
  initialDuplicate,
  auditItems,
  districts,
  batasLengkap,
  existingKodeRms,
  onSave,
  isSaving,
}: AuditDrawerProps) {
  const [form, setForm] = useState<AuditFormPayload>(() =>
    buildInitialState(editing, initialDuplicate ?? null, auditItems, districts),
  );
  const [dirty, setDirty] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  useEffect(() => {
    if (open) {
      setForm(
        buildInitialState(
          editing,
          initialDuplicate ?? null,
          auditItems,
          districts,
        ),
      );
      setDirty(false);
      setConfirmDiscard(false);
    }
  }, [open, editing, initialDuplicate, auditItems, districts]);

  const liveCalc = useMemo(
    () => calculateAuditScore(form.items, auditItems),
    [form.items, auditItems],
  );
  const liveStatus = getAuditStatus(liveCalc.skor, batasLengkap);

  const kodeRmClean = form.kode_rm.trim().toUpperCase();
  const isDuplicateKodeRm = useMemo(() => {
    if (!kodeRmClean) return false;
    if (editing && editing.kode_rm.toUpperCase() === kodeRmClean) return false;
    return existingKodeRms.some((k) => k.toUpperCase() === kodeRmClean);
  }, [kodeRmClean, editing, existingKodeRms]);

  const errors = useMemo(() => {
    const errs: Record<string, string> = {};
    if (!kodeRmClean) errs.kode_rm = "Kode RM wajib diisi.";
    else if (isDuplicateKodeRm) errs.kode_rm = "Kode RM sudah terdaftar.";
    if (!form.tgl_pulang) errs.tgl_pulang = "Tanggal pulang wajib diisi.";
    if (!form.kecamatan) errs.kecamatan = "Kecamatan wajib dipilih.";
    return errs;
  }, [kodeRmClean, isDuplicateKodeRm, form.tgl_pulang, form.kecamatan]);

  const isValid = Object.keys(errors).length === 0;

  const groupedItems = useMemo(() => {
    const map = new Map<KomponenAudit, AuditItemRef[]>();
    for (const k of KOMPONEN_ORDER) map.set(k, []);
    for (const item of auditItems) {
      const list = map.get(item.komponen) ?? [];
      list.push(item);
      map.set(item.komponen, list);
    }
    return map;
  }, [auditItems]);

  const requestClose = useCallback(() => {
    if (dirty && !isSaving) {
      setConfirmDiscard(true);
    } else {
      onOpenChange(false);
    }
  }, [dirty, isSaving, onOpenChange]);

  const handleSubmit = useCallback(
    async (addAnother: boolean) => {
      if (!isValid || isSaving) return;
      await onSave({ ...form, kode_rm: kodeRmClean }, addAnother);
      if (addAnother) {
        setForm(buildInitialState(null, null, auditItems, districts));
        setDirty(false);
      }
    },
    [isValid, isSaving, onSave, form, kodeRmClean, auditItems, districts],
  );

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        requestClose();
      } else if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        void handleSubmit(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, requestClose, handleSubmit]);

  const setAllItems = (val: number) => {
    const next: Record<string, number> = {};
    for (const item of auditItems) next[item.kode] = val;
    setForm((prev) => ({ ...prev, items: next }));
    setDirty(true);
  };

  return (
    <>
      <Sheet
        open={open}
        onOpenChange={(next) => {
          if (!next) requestClose();
          else onOpenChange(true);
        }}
      >
        <SheetContent
          side="right"
          className="flex w-full flex-col overflow-hidden p-0 sm:max-w-xl"
          data-testid="drawer-audit-rm"
        >
          <SheetHeader className="border-b border-border px-6 py-4">
            <SheetTitle className="font-heading text-xl text-primary dark:text-[#D6EEEF]">
              {editing ? `Edit Berkas ${editing.kode_rm}` : "Tambah Berkas Audit RM"}
            </SheetTitle>
            <SheetDescription>
              Lengkapi identitas berkas & checklist 12 item. Tekan{" "}
              <kbd className="rounded border px-1 font-mono text-[10px]">
                Ctrl+Enter
              </kbd>{" "}
              untuk simpan atau{" "}
              <kbd className="rounded border px-1 font-mono text-[10px]">
                Esc
              </kbd>{" "}
              untuk batal.
            </SheetDescription>
          </SheetHeader>

          {/* Live Score Bar */}
          <div className="border-b border-border bg-muted/35 px-6 py-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Skor Live
                </span>
                <span
                  className="font-mono text-xl font-bold tabular-nums text-primary dark:text-[#D6EEEF]"
                  data-testid="live-audit-score"
                >
                  {formatDecimal(liveCalc.skor)}%
                </span>
              </div>
              <Badge
                variant="outline"
                data-testid="live-audit-status"
                className={cn(
                  "font-semibold",
                  liveStatus === "Lengkap"
                    ? "border-[#3E9B6B]/40 bg-[#3E9B6B]/15 text-[#1E6B43] dark:text-[#86EFAC]"
                    : "border-[#E4572E]/40 bg-[#E4572E]/15 text-[#B53A15] dark:text-[#FDBA74]",
                )}
              >
                {liveStatus} (target ≥{batasLengkap}%)
              </Badge>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className={cn(
                  "h-full transition-all duration-200",
                  liveStatus === "Lengkap"
                    ? "bg-[#3E9B6B]"
                    : liveCalc.skor >= 65
                      ? "bg-[#E9B44C]"
                      : "bg-[#E4572E]",
                )}
                style={{ width: `${Math.min(100, liveCalc.skor)}%` }}
              />
            </div>
          </div>

          {/* Scrollable Form Body */}
          <div className="flex-1 space-y-5 overflow-y-auto px-6 py-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="audit-kode-rm">Kode RM (Anonim) *</Label>
                <Input
                  id="audit-kode-rm"
                  data-testid="input-audit-kode-rm"
                  value={form.kode_rm}
                  onChange={(e) => {
                    setForm({ ...form, kode_rm: e.target.value.toUpperCase() });
                    setDirty(true);
                  }}
                  placeholder="P-0027"
                />
                {errors.kode_rm && (
                  <p className="text-xs text-destructive">{errors.kode_rm}</p>
                )}
              </div>

              <div className="space-y-1">
                <Label htmlFor="audit-tgl-pulang">Tanggal Pulang *</Label>
                <Input
                  id="audit-tgl-pulang"
                  type="date"
                  data-testid="input-audit-tgl"
                  value={form.tgl_pulang}
                  onChange={(e) => {
                    setForm({ ...form, tgl_pulang: e.target.value });
                    setDirty(true);
                  }}
                />
                {errors.tgl_pulang && (
                  <p className="text-xs text-destructive">{errors.tgl_pulang}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Kasus *</Label>
                <div className="flex flex-wrap gap-1.5 rounded-md border border-border bg-muted/30 p-1">
                  {(
                    [
                      "Hipoglikemia neonatal",
                      "Ikterus neonatorum",
                      "Asfiksia",
                    ] as KasusType[]
                  ).map((k) => (
                    <Button
                      key={k}
                      type="button"
                      size="sm"
                      variant={form.kasus === k ? "default" : "ghost"}
                      data-testid={`btn-kasus-${k}`}
                      onClick={() => {
                        setForm({ ...form, kasus: k });
                        setDirty(true);
                      }}
                    >
                      {k}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <Label>Kecamatan Asal *</Label>
                <Select
                  value={form.kecamatan}
                  onValueChange={(v) => {
                    setForm({ ...form, kecamatan: v });
                    setDirty(true);
                  }}
                >
                  <SelectTrigger className="w-full" data-testid="select-audit-kecamatan">
                    <SelectValue placeholder="Pilih kecamatan" />
                  </SelectTrigger>
                  <SelectContent>
                    {districts.map((d) => (
                      <SelectItem key={d.id} value={d.nama}>
                        {d.nama} ({d.kode_wilayah})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.kecamatan && (
                  <p className="text-xs text-destructive">{errors.kecamatan}</p>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-border bg-muted/25 px-3.5 py-2.5">
              <div>
                <p className="text-sm font-medium">Kasus Risiko Tinggi?</p>
                <p className="text-xs text-muted-foreground">
                  Tandai jika pasien mengalami komplikasi maternal/neonatal berat.
                </p>
              </div>
              <Checkbox
                checked={form.risiko_tinggi}
                onCheckedChange={(checked) => {
                  setForm({ ...form, risiko_tinggi: Boolean(checked) });
                  setDirty(true);
                }}
                data-testid="checkbox-risiko-tinggi"
              />
            </div>

            {/* Checklist Actions */}
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Checklist Kelengkapan ({auditItems.length} Item)
              </span>
              <div className="flex gap-1.5">
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => setAllItems(1)}
                  data-testid="btn-check-all"
                  className="gap-1"
                >
                  <CheckSquare className="h-3.5 w-3.5" />
                  Centang semua
                </Button>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => setAllItems(0)}
                  data-testid="btn-uncheck-all"
                  className="gap-1"
                >
                  <Square className="h-3.5 w-3.5" />
                  Kosongkan
                </Button>
              </div>
            </div>

            {/* Grouped Checklist */}
            <div className="space-y-4">
              {KOMPONEN_ORDER.map((komp) => {
                const items = groupedItems.get(komp) ?? [];
                if (items.length === 0) return null;
                return (
                  <div key={komp} className="space-y-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-primary dark:text-[#D6EEEF]">
                      {komp}
                    </p>
                    <div className="space-y-1.5">
                      {items.map((item) => {
                        const checked = form.items[item.kode] === 1;
                        return (
                          <label
                            key={item.kode}
                            title={`Standar: ${item.standar} | Risiko: ${item.risiko}`}
                            className={cn(
                              "flex cursor-pointer items-center justify-between gap-3 rounded-lg border px-3 py-2 transition-colors",
                              checked
                                ? "border-[#3E9B6B]/40 bg-[#3E9B6B]/8"
                                : "border-border bg-card hover:bg-muted/30",
                            )}
                          >
                            <div className="flex items-center gap-2.5">
                              <Checkbox
                                checked={checked}
                                onCheckedChange={(val) => {
                                  setForm((prev) => ({
                                    ...prev,
                                    items: {
                                      ...prev.items,
                                      [item.kode]: val ? 1 : 0,
                                    },
                                  }));
                                  setDirty(true);
                                }}
                                data-testid={`check-item-${item.kode}`}
                              />
                              <div>
                                <span className="font-mono text-xs font-bold text-primary dark:text-[#D6EEEF]">
                                  {item.kode}
                                </span>{" "}
                                <span className="text-sm">{item.item}</span>
                              </div>
                            </div>
                            <Badge variant="outline" className="shrink-0 font-mono text-[11px]">
                              Bobot {item.bobot}
                            </Badge>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Unfulfilled items list */}
            {liveCalc.belumTerpenuhi.length > 0 && (
              <div className="rounded-lg border border-[#E4572E]/30 bg-[#E4572E]/8 p-3 text-xs">
                <p className="flex items-center gap-1.5 font-semibold text-[#B53A15] dark:text-[#FDBA74]">
                  <AlertCircle className="h-3.5 w-3.5" />
                  Item yang belum terpenuhi ({liveCalc.belumTerpenuhi.length}):
                </p>
                <p className="mt-1 leading-relaxed text-muted-foreground">
                  {liveCalc.belumTerpenuhi
                    .map((i) => `${i.kode} (${i.item})`)
                    .join(" · ")}
                </p>
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-background px-6 py-3">
            <div className="flex gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={requestClose}
                disabled={isSaving}
              >
                Batal
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setForm(
                    buildInitialState(
                      editing,
                      initialDuplicate ?? null,
                      auditItems,
                      districts,
                    ),
                  );
                  setDirty(false);
                }}
                disabled={isSaving}
                className="gap-1"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </Button>
            </div>

            <div className="flex gap-2">
              {!editing && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!isValid || isSaving}
                  onClick={() => void handleSubmit(true)}
                  data-testid="btn-save-add-another"
                >
                  Simpan & tambah lagi
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                disabled={!isValid || isSaving}
                onClick={() => void handleSubmit(false)}
                data-testid="btn-save-audit"
              >
                {isSaving ? "Menyimpan..." : "Simpan"}
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      <Dialog open={confirmDiscard} onOpenChange={setConfirmDiscard}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Buang Perubahan?</DialogTitle>
            <DialogDescription>
              Ada perubahan yang belum disimpan pada formulir audit ini.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDiscard(false)}>
              Lanjut Edit
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                setConfirmDiscard(false);
                onOpenChange(false);
              }}
            >
              Buang Perubahan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
