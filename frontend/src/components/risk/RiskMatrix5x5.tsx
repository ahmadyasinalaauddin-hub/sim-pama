import { cn } from "@/lib/utils";
import type { RiskRecord, RiskScaleRef } from "@/types/simpama";

interface RiskMatrix5x5Props {
  risks: RiskRecord[];
  scale?: Partial<RiskScaleRef>;
  selectedCell: { likelihood: number; dampak: number } | null;
  onSelectCell: (cell: { likelihood: number; dampak: number } | null) => void;
  compact?: boolean;
}

const LIKELIHOOD_LABELS: Record<number, string> = {
  5: "5 · Sangat Sering (>50%)",
  4: "4 · Sering (>30%)",
  3: "3 · Sedang (>20%)",
  2: "2 · Jarang (>10%)",
  1: "1 · Sangat Jarang (≤10%)",
};

const DAMPAK_LABELS: Record<number, string> = {
  1: "1 · Ringan",
  2: "2 · Sedang",
  3: "3 · Signifikan",
  4: "4 · Berat",
  5: "5 · Kritis",
};

function getCellTone(
  score: number,
  batasTinggi = 15,
  batasSedang = 8,
): { bg: string; border: string; text: string; label: string } {
  if (score >= 20) {
    return {
      bg: "bg-[#C0392B]/20 hover:bg-[#C0392B]/30 dark:bg-[#C0392B]/30",
      border: "border-[#C0392B]/40",
      text: "text-[#96281B] dark:text-[#FCA5A5]",
      label: "Tinggi (Kritis)",
    };
  }
  if (score >= batasTinggi) {
    return {
      bg: "bg-[#E4572E]/18 hover:bg-[#E4572E]/28 dark:bg-[#E4572E]/28",
      border: "border-[#E4572E]/40",
      text: "text-[#B53A15] dark:text-[#FDBA74]",
      label: "Tinggi",
    };
  }
  if (score >= batasSedang) {
    return {
      bg: "bg-[#E9B44C]/20 hover:bg-[#E9B44C]/30 dark:bg-[#E9B44C]/25",
      border: "border-[#E9B44C]/45",
      text: "text-[#8A6112] dark:text-[#FDE68A]",
      label: "Sedang",
    };
  }
  if (score >= 4) {
    return {
      bg: "bg-[#82B74B]/18 hover:bg-[#82B74B]/28 dark:bg-[#82B74B]/25",
      border: "border-[#82B74B]/40",
      text: "text-[#3D6A1A] dark:text-[#BEF264]",
      label: "Rendah",
    };
  }
  return {
    bg: "bg-[#3E9B6B]/15 hover:bg-[#3E9B6B]/25 dark:bg-[#3E9B6B]/22",
    border: "border-[#3E9B6B]/35",
    text: "text-[#1E6B43] dark:text-[#86EFAC]",
    label: "Rendah",
  };
}

export default function RiskMatrix5x5({
  risks,
  scale,
  selectedCell,
  onSelectCell,
  compact = false,
}: RiskMatrix5x5Props) {
  const batasTinggi = scale?.batas_tinggi ?? 15;
  const batasSedang = scale?.batas_sedang ?? 8;

  const grouped = new Map<string, RiskRecord[]>();
  for (const r of risks) {
    const key = `${r.likelihood}-${r.dampak}`;
    const list = grouped.get(key) ?? [];
    list.push(r);
    grouped.set(key, list);
  }

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto">
        <div className={cn("min-w-[540px]", compact && "min-w-[400px]")}>
          <div className="mb-1.5 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <span>Likelihood (Probabilitas) ↑</span>
            <span>Dampak Klinis & Akreditasi →</span>
          </div>

          <div className="grid grid-cols-[130px_repeat(5,minmax(0,1fr))] gap-1.5">
            {[5, 4, 3, 2, 1].map((likelihood) => (
              <div key={likelihood} className="contents">
                <div className="flex items-center rounded-md bg-muted/50 px-2.5 py-2 text-xs font-medium text-foreground">
                  {compact ? `L${likelihood}` : LIKELIHOOD_LABELS[likelihood]}
                </div>
                {[1, 2, 3, 4, 5].map((dampak) => {
                  const score = likelihood * dampak;
                  const tone = getCellTone(score, batasTinggi, batasSedang);
                  const cellRisks = grouped.get(`${likelihood}-${dampak}`) ?? [];
                  const isSelected =
                    selectedCell?.likelihood === likelihood &&
                    selectedCell?.dampak === dampak;

                  return (
                    <button
                      key={`${likelihood}-${dampak}`}
                      type="button"
                      data-testid={`risk-cell-${likelihood}-${dampak}`}
                      onClick={() =>
                        onSelectCell(
                          isSelected ? null : { likelihood, dampak },
                        )
                      }
                      title={`L${likelihood} × D${dampak} = ${score} (${tone.label})`}
                      className={cn(
                        "group relative flex min-h-[68px] flex-col items-start justify-between rounded-md border p-1.5 text-left transition-all",
                        compact && "min-h-[48px] p-1",
                        tone.bg,
                        tone.border,
                        isSelected &&
                          "ring-2 ring-primary ring-offset-2 ring-offset-background",
                      )}
                    >
                      <span
                        className={cn(
                          "font-mono text-[11px] font-semibold tabular-nums",
                          tone.text,
                        )}
                      >
                        {score}
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {cellRisks.map((risk) => (
                          <span
                            key={risk.kode}
                            title={`${risk.kode}: ${risk.risiko} (${risk.pic || "Belum ada PIC"})`}
                            className="inline-flex items-center rounded bg-background/90 px-1.5 py-0.5 font-mono text-[10px] font-bold text-foreground shadow-xs ring-1 ring-border"
                          >
                            {risk.kode}
                          </span>
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
            ))}

            <div />
            {[1, 2, 3, 4, 5].map((dampak) => (
              <div
                key={`col-${dampak}`}
                className="rounded-md bg-muted/50 px-2 py-1.5 text-center text-xs font-medium text-foreground"
              >
                {compact ? `D${dampak}` : DAMPAK_LABELS[dampak]}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-xs bg-[#3E9B6B]/60" />
            Rendah (&lt;{batasSedang})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-xs bg-[#E9B44C]/70" />
            Sedang ({batasSedang}–{batasTinggi - 1})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-xs bg-[#E4572E]/75" />
            Tinggi (≥{batasTinggi})
          </span>
        </div>
        <span>Klik sel matriks untuk memfilter daftar risiko di bawah.</span>
      </div>
    </div>
  );
}
