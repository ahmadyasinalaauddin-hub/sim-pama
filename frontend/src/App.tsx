import { ArrowLeft, Construction } from "lucide-react";
import { Link, Route, Routes } from "react-router-dom";
import AppShell from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Toaster } from "@/components/ui/sonner";
import { cn } from "@/lib/utils";
import Dashboard from "@/pages/Dashboard";
import Home from "@/pages/Home";
import PetaZonasi from "@/pages/PetaZonasi";
import RisikoAkreditasi from "@/pages/RisikoAkreditasi";

function ModulePlaceholder({
  title,
  category,
  owner,
  description,
}: {
  title: string;
  category: string;
  owner: string;
  description: string;
}) {
  return (
    <div className="mx-auto max-w-3xl py-8">
      <Card className="border-t-4 border-t-primary">
        <CardHeader className="space-y-2">
          <div className="flex items-center gap-2">
            <Badge variant="secondary">{category}</Badge>
            <span className="text-xs text-muted-foreground">
              Penanggung jawab: {owner}
            </span>
          </div>
          <CardTitle className="font-heading flex items-center gap-2.5 text-2xl text-primary dark:text-[#D6EEEF]">
            <Construction className="h-6 w-6 text-accent" />
            {title}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm leading-relaxed text-muted-foreground">
            {description}
          </p>
          <div className="rounded-md border border-border bg-muted/50 p-3 text-xs text-muted-foreground">
            Rute ini sudah terdaftar di <code>App.tsx</code> (Fase 0). Komponen
            halaman lengkap akan diintegrasikan pada Fase 1 oleh{" "}
            <strong>{owner}</strong>.
          </div>
          <Link
            to="/"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-2")}
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali ke Beranda
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}

export default function App() {
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route
          path="/data-acuan"
          element={
            <ModulePlaceholder
              title="Data Acuan & Workbook .xlsx"
              category="ACUAN"
              owner="Ibnu"
              description="Pengelolaan Parameter RS, 12 Item Audit (I1–I12), 10 Diagnosis ICD-10, 8 Kecamatan Sleman, Skala Risiko, serta ekspor/impor workbook .xlsx."
            />
          }
        />
        <Route
          path="/audit-rm"
          element={
            <ModulePlaceholder
              title="Audit Berkas RM"
              category="INPUT"
              owner="Agan"
              description="Tabel audit rekam medis kasus SC & Asfiksia dengan toggle 1/0 inline, drawer checklist 12 item berbobot, undo, dan impor/ekspor CSV/XLSX."
            />
          }
        />
        <Route
          path="/kodifikasi"
          element={
            <ModulePlaceholder
              title="Kodifikasi ICD-10"
              category="INPUT"
              owner="Darien"
              description="Validasi kesesuaian kode ICD-10 tertulis terhadap kode acuan diagnosis resume dengan highlight koreksi dan gauge ketepatan kode."
            />
          }
        />
        <Route
          path="/rekap-statistik"
          element={
            <ModulePlaceholder
              title="Rekap & Statistik"
              category="PROSES"
              owner="Darien"
              description="Analitik otomatis kelengkapan per item, ringkasan skor (rata-rata, min, max, simpangan baku), perbandingan SC vs Asfiksia, dan komponen."
            />
          }
        />
        <Route path="/risiko-akreditasi" element={<RisikoAkreditasi />} />
        <Route path="/peta-zonasi" element={<PetaZonasi />} />
        <Route path="/dashboard" element={<Dashboard />} />
      </Routes>
      <Toaster />
    </AppShell>
  );
}
