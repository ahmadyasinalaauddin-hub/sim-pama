import { useState } from "react";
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
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { StatusTindakLanjut } from "@/types/simpama";

export interface CustomRiskPayload {
  kode: string;
  risiko: string;
  standar: string;
  likelihood: number;
  dampak: number;
  mitigasi: string;
  pic: string;
  tenggat: string;
  status: StatusTindakLanjut;
}

interface CustomRiskDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (payload: CustomRiskPayload) => Promise<void>;
  isSubmitting: boolean;
  suggestedCode: string;
}

export default function CustomRiskDialog({
  open,
  onOpenChange,
  onSubmit,
  isSubmitting,
  suggestedCode,
}: CustomRiskDialogProps) {
  const [kode, setKode] = useState(suggestedCode);
  const [risiko, setRisiko] = useState("");
  const [standar, setStandar] = useState("PMKP – Manajemen Risiko");
  const [likelihood, setLikelihood] = useState("3");
  const [dampak, setDampak] = useState("4");
  const [mitigasi, setMitigasi] = useState("");
  const [pic, setPic] = useState("");
  const [tenggat, setTenggat] = useState("");
  const [status, setStatus] = useState<StatusTindakLanjut>("Belum");

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      setKode(suggestedCode);
      setRisiko("");
      setStandar("PMKP – Manajemen Risiko");
      setLikelihood("3");
      setDampak("4");
      setMitigasi("");
      setPic("");
      setTenggat("");
      setStatus("Belum");
    }
    onOpenChange(nextOpen);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!kode.trim() || !risiko.trim()) return;
    await onSubmit({
      kode: kode.trim().toUpperCase(),
      risiko: risiko.trim(),
      standar: standar.trim(),
      likelihood: Number(likelihood),
      dampak: Number(dampak),
      mitigasi: mitigasi.trim(),
      pic: pic.trim(),
      tenggat: tenggat.trim(),
      status,
    });
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg" data-testid="dialog-custom-risk">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl text-primary dark:text-[#D6EEEF]">
            Tambah Risiko Manual
          </DialogTitle>
          <DialogDescription>
            Tambahkan risiko klinis atau akreditasi kustom di luar 12 item audit standar.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="custom-risk-kode">Kode Risiko</Label>
              <Input
                id="custom-risk-kode"
                data-testid="input-custom-risk-kode"
                value={kode}
                onChange={(e) => setKode(e.target.value.toUpperCase())}
                placeholder="R-01"
                required
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="custom-risk-standar">Standar Akreditasi</Label>
              <Input
                id="custom-risk-standar"
                data-testid="input-custom-risk-standar"
                value={standar}
                onChange={(e) => setStandar(e.target.value)}
                placeholder="PMKP / MIRM / PAB"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="custom-risk-desc">Deskripsi Risiko</Label>
            <Textarea
              id="custom-risk-desc"
              data-testid="input-custom-risk-risiko"
              value={risiko}
              onChange={(e) => setRisiko(e.target.value)}
              placeholder="Contoh: Keterlambatan aktivasi tim code blue maternal"
              rows={2}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label>Likelihood (1–5)</Label>
              <Select value={likelihood} onValueChange={setLikelihood}>
                <SelectTrigger className="w-full" data-testid="select-custom-likelihood">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {["1", "2", "3", "4", "5"].map((n) => (
                    <SelectItem key={n} value={n}>
                      {n}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Dampak (1–5)</Label>
              <Select value={dampak} onValueChange={setDampak}>
                <SelectTrigger className="w-full" data-testid="select-custom-dampak">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {["1", "2", "3", "4", "5"].map((n) => (
                    <SelectItem key={n} value={n}>
                      {n}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="col-span-2 space-y-1.5 sm:col-span-1">
              <Label>Status</Label>
              <Select
                value={status}
                onValueChange={(v) => setStatus(v as StatusTindakLanjut)}
              >
                <SelectTrigger className="w-full" data-testid="select-custom-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Belum">Belum</SelectItem>
                  <SelectItem value="Proses">Proses</SelectItem>
                  <SelectItem value="Selesai">Selesai</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="custom-risk-mitigasi">Rencana Mitigasi</Label>
            <Textarea
              id="custom-risk-mitigasi"
              data-testid="input-custom-risk-mitigasi"
              value={mitigasi}
              onChange={(e) => setMitigasi(e.target.value)}
              placeholder="Langkah pencegahan dan pengendalian risiko"
              rows={2}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="custom-risk-pic">PIC</Label>
              <Input
                id="custom-risk-pic"
                data-testid="input-custom-risk-pic"
                value={pic}
                onChange={(e) => setPic(e.target.value)}
                placeholder="Kepala Ruang VK / Komite Mutu"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="custom-risk-tenggat">Tenggat</Label>
              <Input
                id="custom-risk-tenggat"
                type="date"
                data-testid="input-custom-risk-tenggat"
                value={tenggat}
                onChange={(e) => setTenggat(e.target.value)}
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Batal
            </Button>
            <Button
              type="submit"
              data-testid="btn-submit-custom-risk"
              disabled={isSubmitting || !kode.trim() || !risiko.trim()}
            >
              {isSubmitting ? "Menyimpan..." : "Simpan Risiko"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
