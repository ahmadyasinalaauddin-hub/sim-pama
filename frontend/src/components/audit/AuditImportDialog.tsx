import { Download, FileUp } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

interface ImportRowError {
  row: number;
  kode_rm: string;
  message: string;
}

interface AuditImportResult {
  imported: number;
  total_rows: number;
  errors: ImportRowError[];
}

interface AuditImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImported: () => void;
}

export default function AuditImportDialog({
  open,
  onOpenChange,
  onImported,
}: AuditImportDialogProps) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<AuditImportResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const runUpload = async (dryRun: boolean) => {
    if (!file) return;
    setIsLoading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`/api/audits/import?dry_run=${dryRun}`, {
        method: "POST",
        body: fd,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: "Gagal impor." }));
        throw new Error(err.detail || "Gagal memproses file.");
      }
      const data = (await res.json()) as AuditImportResult;
      if (dryRun) {
        setPreview(data);
      } else {
        toast.success(`${data.imported} berkas audit berhasil diimpor.`);
        onImported();
        onOpenChange(false);
        setFile(null);
        setPreview(null);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengimpor file.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setFile(null);
          setPreview(null);
        }
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-lg" data-testid="dialog-import-audit">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl text-primary dark:text-[#D6EEEF]">
            Impor Data Audit (CSV / XLSX)
          </DialogTitle>
          <DialogDescription>
            Unduh template terlebih dahulu, lalu unggah file untuk pratinjau
            validasi sebelum disimpan.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              window.open("/api/audits/template", "_blank", "noopener,noreferrer")
            }
            className="gap-2"
          >
            <Download className="h-4 w-4" />
            Unduh Template .xlsx
          </Button>

          <div className="space-y-2">
            <Input
              type="file"
              accept=".csv,.xlsx"
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                setPreview(null);
              }}
            />
          </div>

          {preview && (
            <div className="space-y-2 rounded-lg border border-border bg-muted/30 p-3 text-xs">
              <p className="font-semibold">
                Pratinjau: {preview.imported} baris valid dari {preview.total_rows}{" "}
                baris.
              </p>
              {preview.errors.length > 0 && (
                <div className="max-h-36 space-y-1 overflow-y-auto text-destructive">
                  {preview.errors.map((err, idx) => (
                    <p key={idx}>
                      Baris {err.row} ({err.kode_rm}): {err.message}
                    </p>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Batal
          </Button>
          {file && !preview && (
            <Button
              type="button"
              variant="secondary"
              disabled={isLoading}
              onClick={() => void runUpload(true)}
              className="gap-1.5"
            >
              <FileUp className="h-4 w-4" />
              {isLoading ? "Memeriksa..." : "Pratinjau Validasi"}
            </Button>
          )}
          {file && preview && (
            <Button
              type="button"
              disabled={isLoading || preview.imported === 0}
              onClick={() => void runUpload(false)}
            >
              {isLoading
                ? "Mengimpor..."
                : `Impor ${preview.imported} Baris Valid`}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
