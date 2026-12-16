import { Route, Routes } from "react-router-dom";
import AppShell from "@/components/layout/AppShell";
import { Toaster } from "@/components/ui/sonner";
import AuditRm from "@/pages/AuditRm";
import Dashboard from "@/pages/Dashboard";
import DataAcuan from "@/pages/DataAcuan";
import Home from "@/pages/Home";
import Kodifikasi from "@/pages/Kodifikasi";
import PetaZonasi from "@/pages/PetaZonasi";
import RekapStatistik from "@/pages/RekapStatistik";
import RisikoAkreditasi from "@/pages/RisikoAkreditasi";

export default function App() {
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/data-acuan" element={<DataAcuan />} />
        <Route path="/audit-rm" element={<AuditRm />} />
        <Route path="/kodifikasi" element={<Kodifikasi />} />
        <Route path="/rekap-statistik" element={<RekapStatistik />} />
        <Route path="/risiko-akreditasi" element={<RisikoAkreditasi />} />
        <Route path="/peta-zonasi" element={<PetaZonasi />} />
        <Route path="/dashboard" element={<Dashboard />} />
      </Routes>
      <Toaster />
    </AppShell>
  );
}
