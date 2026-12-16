import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  BarChart3,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Command,
  Database,
  FileCode2,
  HelpCircle,
  Home,
  LogOut,
  MapPin,
  Menu,
  Moon,
  Plus,
  RotateCcw,
  Search,
  Shield,
  ShieldAlert,
  Sun,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import AccessManagementDialog from "@/components/auth/AccessManagementDialog";
import { useAuth } from "@/contexts/AuthContext";
import { Badge } from "@/components/ui/badge";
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
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { apiGet, apiPost } from "@/lib/api";
import { formatDecimal } from "@/lib/calculations";
import { cn } from "@/lib/utils";
import type { SystemActionResult, SystemCounts } from "@/types/simpama";

interface NavItem {
  key: string;
  path: string;
  label: string;
  category: "NAV" | "ACUAN" | "INPUT" | "PROSES" | "OUTPUT";
  icon: typeof Home;
  badgeText?: (counts: SystemCounts | undefined) => string | null;
}

const NAV_ITEMS: NavItem[] = [
  {
    key: "beranda",
    path: "/",
    label: "Beranda",
    category: "NAV",
    icon: Home,
  },
  {
    key: "data-acuan",
    path: "/data-acuan",
    label: "Data Acuan",
    category: "ACUAN",
    icon: BookOpen,
    badgeText: (c) => (c ? `${c.audit_items_count} item` : "Master"),
  },
  {
    key: "audit-rm",
    path: "/audit-rm",
    label: "Audit Berkas RM",
    category: "INPUT",
    icon: ClipboardCheck,
    badgeText: (c) => (c ? `${c.audits_count} berkas` : "Audit"),
  },
  {
    key: "kodifikasi",
    path: "/kodifikasi",
    label: "Kodifikasi ICD-10",
    category: "INPUT",
    icon: FileCode2,
    badgeText: (c) =>
      c
        ? c.codings_tidak_sesuai > 0
          ? `${c.codings_tidak_sesuai} koreksi`
          : `${c.audits_count} kode`
        : "Koding",
  },
  {
    key: "rekap-statistik",
    path: "/rekap-statistik",
    label: "Rekap & Statistik",
    category: "PROSES",
    icon: BarChart3,
    badgeText: (c) => (c ? `${formatDecimal(c.pct_lengkap)}%` : "Analitik"),
  },
  {
    key: "risiko-akreditasi",
    path: "/risiko-akreditasi",
    label: "Risiko & Akreditasi",
    category: "PROSES",
    icon: ShieldAlert,
    badgeText: (c) => (c ? `${c.risks_count} risiko` : "5x5"),
  },
  {
    key: "peta-zonasi",
    path: "/peta-zonasi",
    label: "Peta Zonasi",
    category: "OUTPUT",
    icon: MapPin,
    badgeText: (c) => (c ? `${c.districts_count} kec` : "8 Kec"),
  },
  {
    key: "dashboard",
    path: "/dashboard",
    label: "Dashboard",
    category: "OUTPUT",
    icon: Activity,
    badgeText: () => "PDCA",
  },
];

const TOUR_STEPS = [
  {
    title: "1. Siapkan Data Acuan & Data Contoh",
    description:
      "Cek parameter RS, 12 item audit (I1–I12), 10 diagnosis ICD-10, dan 8 kecamatan di menu Data Acuan. Gunakan tombol 'Muat data contoh' jika ingin mencoba dengan 26 berkas awal.",
  },
  {
    title: "2. Input Audit Berkas RM & Validasi ICD-10",
    description:
      "Masukkan atau edit kelengkapan 12 item pada Audit Berkas RM. Setiap berkas otomatis terhubung ke modul Kodifikasi ICD-10 untuk membandingkan kode tertulis dengan kode acuan.",
  },
  {
    title: "3. Pantau Rekap Statistik & Register Risiko 5×5",
    description:
      "Semua skor kelengkapan, perbandingan kasus SC vs Asfiksia, hingga Likelihood dan Skor Risiko pada matriks 5×5 dihitung otomatis tanpa input ulang.",
  },
  {
    title: "4. Tinjau Peta Zonasi & Siklus PDCA",
    description:
      "Lihat sebaran mutu per kecamatan pada Peta Zonasi (siap ekspor CSV untuk QGIS) dan tindak lanjuti rekomendasi Plan–Do–Check–Act di Dashboard.",
  },
];

function MonogramSP() {
  return (
    <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0F5C63] text-white shadow-xs ring-1 ring-[#1A6B73]">
      <svg
        viewBox="0 0 36 36"
        className="h-7 w-7"
        aria-hidden="true"
      >
        <path
          d="M18 5v6M15 8h6"
          stroke="#D6EEEF"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <text
          x="18"
          y="26"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="13"
          fontWeight="700"
          fontFamily="Geist Variable, Georgia, serif"
          letterSpacing="-0.5"
        >
          SP
        </text>
      </svg>
      <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-[#E4572E] ring-2 ring-white dark:ring-[#081E21]" />
    </div>
  );
}

function getInitialDarkMode(): boolean {
  try {
    const saved = localStorage.getItem("simpama_theme");
    if (saved === "dark") return true;
    if (saved === "light") return false;
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
  } catch {
    return false;
  }
}

export default function AppShell({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, remainingSeconds, logout } = useAuth();
  const [accessOpen, setAccessOpen] = useState(false);

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isDark, setIsDark] = useState(getInitialDarkMode);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");
  const [tourOpen, setTourOpen] = useState(() => {
    try {
      return localStorage.getItem("simpama_tour_done") !== "1";
    } catch {
      return false;
    }
  });
  const [tourStep, setTourStep] = useState(0);

  // Non-blocking system counts fetch for sidebar badges & header info
  const { data: counts } = useQuery({
    queryKey: ["system-counts"],
    queryFn: () => apiGet<SystemCounts>("/system/counts"),
  });

  const resetSeedMutation = useMutation({
    mutationFn: () => apiPost<SystemActionResult>("/system/reset-seed"),
    onSuccess: (res) => {
      queryClient.invalidateQueries();
      toast.success(res.message);
      setCmdOpen(false);
    },
    onError: () => {
      toast.error("Gagal memuat data contoh. Pastikan backend aktif.");
    },
  });

  const clearDataMutation = useMutation({
    mutationFn: () => apiPost<SystemActionResult>("/system/clear"),
    onSuccess: (res) => {
      queryClient.invalidateQueries();
      toast.success(res.message);
      setCmdOpen(false);
    },
    onError: () => {
      toast.error("Gagal mengosongkan data. Pastikan backend aktif.");
    },
  });

  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
    try {
      localStorage.setItem("simpama_theme", isDark ? "dark" : "light");
    } catch {
      // Ignore storage errors
    }
  }, [isDark]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const filteredNavItems = useMemo(() => {
    const q = cmdQuery.trim().toLowerCase();
    if (!q) return NAV_ITEMS;
    return NAV_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q),
    );
  }, [cmdQuery]);

  const closeTour = () => {
    setTourOpen(false);
    setTourStep(0);
    try {
      localStorage.setItem("simpama_tour_done", "1");
    } catch {
      // Ignore storage errors
    }
  };

  const renderSidebarLinks = (isMobile = false) => (
    <nav className="flex-1 space-y-1 px-2.5 py-3" aria-label="Navigasi Utama">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active =
          item.path === "/"
            ? location.pathname === "/"
            : location.pathname.startsWith(item.path);
        const badgeLabel = item.badgeText ? item.badgeText(counts) : null;

        return (
          <Link
            key={item.key}
            to={item.path}
            data-testid={`nav-${item.key}`}
            onClick={() => {
              if (isMobile) setMobileOpen(false);
            }}
            className={cn(
              "group flex items-center gap-3 rounded-md px-2.5 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-[var(--sidebar-primary)] text-white shadow-xs"
                : "text-white/85 hover:bg-[var(--sidebar-accent)] hover:text-white",
              collapsed && !isMobile && "justify-center px-2",
            )}
            title={collapsed && !isMobile ? item.label : undefined}
          >
            <Icon className="h-4 w-4 shrink-0" />
            {(!collapsed || isMobile) && (
              <>
                <div className="min-w-0 flex-1">
                  <div className="truncate leading-tight">{item.label}</div>
                  <div className="text-[10px] font-semibold tracking-wider text-[#D6EEEF]/75 uppercase">
                    {item.category}
                  </div>
                </div>
                {badgeLabel && (
                  <span className="tabular-nums rounded bg-[#D6EEEF]/15 px-1.5 py-0.5 text-[11px] font-medium text-[#D6EEEF]">
                    {badgeLabel}
                  </span>
                )}
              </>
            )}
          </Link>
        );
      })}
    </nav>
  );

  const rsName = counts?.params.nama_rs ?? "RS [Isi Nama RS]";
  const rsUnit = counts?.params.unit ?? "Kamar Bersalin (VK) & Kamar Operasi";
  const rsPeriode = counts?.params.periode ?? "Triwulan III 2026";

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside
        data-testid="app-sidebar"
        className={cn(
          "hidden shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-all duration-200 md:flex",
          collapsed ? "w-[72px]" : "w-64",
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-sidebar-border px-3">
          <Link
            to="/"
            className={cn(
              "flex items-center gap-2.5 overflow-hidden",
              collapsed && "mx-auto",
            )}
          >
            <MonogramSP />
            {!collapsed && (
              <div className="min-w-0">
                <div className="font-heading truncate text-base font-bold tracking-tight text-white">
                  SIM-PAMA RS
                </div>
                <div className="truncate text-[11px] text-[#D6EEEF]/80">
                  Mutu Maternal-Neonatal
                </div>
              </div>
            )}
          </Link>
          {!collapsed && (
            <Button
              variant="ghost"
              size="icon-sm"
              data-testid="btn-collapse-sidebar"
              onClick={() => setCollapsed(true)}
              className="text-white/80 hover:bg-sidebar-accent hover:text-white"
              aria-label="Ciutkan sidebar"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
          )}
        </div>

        {collapsed && (
          <div className="flex justify-center border-b border-sidebar-border py-2">
            <Button
              variant="ghost"
              size="icon-sm"
              data-testid="btn-expand-sidebar"
              onClick={() => setCollapsed(false)}
              className="text-white/80 hover:bg-sidebar-accent hover:text-white"
              aria-label="Lebarkan sidebar"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        )}

        {renderSidebarLinks(false)}

        {!collapsed && (
          <div className="border-t border-sidebar-border p-3 text-xs text-[#D6EEEF]/80">
            <div className="font-semibold text-white">Siklus Mutu PONEK</div>
            <div className="mt-0.5 leading-relaxed">
              Input RM &rarr; Rekap & Risiko &rarr; Zonasi & PDCA
            </div>
          </div>
        )}
      </aside>

      {/* Mobile Sidebar Drawer */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          side="left"
          className="w-72 border-sidebar-border bg-sidebar p-0 text-sidebar-foreground"
        >
          <SheetHeader className="border-b border-sidebar-border px-4 py-3 text-left">
            <SheetTitle className="flex items-center gap-2.5 text-white">
              <MonogramSP />
              <div>
                <div className="font-heading text-base font-bold">
                  SIM-PAMA RS
                </div>
                <div className="text-xs font-normal text-[#D6EEEF]/80">
                  Mutu Maternal-Neonatal
                </div>
              </div>
            </SheetTitle>
          </SheetHeader>
          {renderSidebarLinks(true)}
        </SheetContent>
      </Sheet>

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header
          data-testid="app-header"
          className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-card/95 px-4 backdrop-blur-xs sm:px-6"
        >
          <div className="flex min-w-0 items-center gap-3">
            <Button
              variant="outline"
              size="icon-sm"
              className="md:hidden"
              data-testid="btn-mobile-menu"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu"
            >
              <Menu className="h-4 w-4" />
            </Button>
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <span className="truncate text-sm font-semibold text-foreground">
                {rsName}
              </span>
              <span className="hidden text-muted-foreground sm:inline">·</span>
              <span className="hidden truncate text-xs text-muted-foreground lg:inline">
                {rsUnit}
              </span>
              <Badge
                variant="secondary"
                className="hidden sm:inline-flex font-medium"
              >
                {rsPeriode}
              </Badge>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              data-testid="btn-command-palette"
              onClick={() => setCmdOpen(true)}
              className="hidden gap-2 text-muted-foreground sm:inline-flex"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Cari / Aksi</span>
              <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-foreground">
                Ctrl+K
              </kbd>
            </Button>

            <Button
              variant="outline"
              size="icon-sm"
              data-testid="btn-command-palette-mobile"
              onClick={() => setCmdOpen(true)}
              className="sm:hidden"
              aria-label="Command Palette"
            >
              <Command className="h-4 w-4" />
            </Button>

            <Button
              variant="outline"
              size="sm"
              data-testid="btn-onboarding-tour"
              onClick={() => {
                setTourStep(0);
                setTourOpen(true);
              }}
              className="gap-1.5"
            >
              <HelpCircle className="h-3.5 w-3.5 text-primary" />
              <span className="hidden sm:inline">Tur</span>
            </Button>

            <Badge
              variant="outline"
              title="Sisa waktu sesi sebelum auto-logout (3 menit)"
              className="hidden gap-1 font-mono text-[11px] md:inline-flex"
            >
              <Clock className="h-3 w-3 text-primary" />
              {String(Math.floor(remainingSeconds / 60)).padStart(2, "0")}:
              {String(remainingSeconds % 60).padStart(2, "0")}
            </Badge>

            {(user?.role === "developer" || user?.role === "admin") && (
              <Button
                variant="outline"
                size="sm"
                data-testid="btn-manage-access"
                onClick={() => setAccessOpen(true)}
                className="gap-1.5"
              >
                <Shield className="h-3.5 w-3.5 text-primary" />
                <span className="hidden lg:inline">Akses</span>
              </Button>
            )}

            <Button
              variant="outline"
              size="sm"
              data-testid="btn-logout"
              onClick={() => logout("manual")}
              title={`Keluar (${user?.email ?? ""})`}
              className="gap-1.5"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Keluar</span>
            </Button>

            <Button
              variant="outline"
              size="icon-sm"
              data-testid="btn-theme-toggle"
              onClick={() => setIsDark((prev) => !prev)}
              aria-label={isDark ? "Aktifkan mode terang" : "Aktifkan mode gelap"}
              title={isDark ? "Mode terang" : "Mode gelap"}
            >
              {isDark ? (
                <Sun className="h-4 w-4 text-[#E9B44C]" />
              ) : (
                <Moon className="h-4 w-4 text-primary" />
              )}
            </Button>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>

      {/* Command Palette (Ctrl/Cmd + K) */}
      <Dialog open={cmdOpen} onOpenChange={setCmdOpen}>
        <DialogContent className="sm:max-w-lg" data-testid="command-palette-dialog">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg">
              Navigasi Cepat &amp; Aksi
            </DialogTitle>
            <DialogDescription>
              Ketik nama modul untuk berpindah halaman atau jalankan aksi cepat.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Input
              autoFocus
              value={cmdQuery}
              onChange={(e) => setCmdQuery(e.target.value)}
              placeholder="Cari modul (mis. Audit, Kodifikasi, Peta, Dashboard)..."
              data-testid="command-palette-input"
            />
            <div className="max-h-60 space-y-1 overflow-y-auto">
              <div className="px-2 py-1 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                Halaman Modul
              </div>
              {filteredNavItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      navigate(item.path);
                      setCmdOpen(false);
                      setCmdQuery("");
                    }}
                    className="flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm hover:bg-muted"
                  >
                    <span className="flex items-center gap-2.5 font-medium">
                      <Icon className="h-4 w-4 text-primary" />
                      {item.label}
                    </span>
                    <span className="text-[11px] font-semibold text-muted-foreground uppercase">
                      {item.category}
                    </span>
                  </button>
                );
              })}
              {filteredNavItems.length === 0 && (
                <div className="px-3 py-4 text-center text-sm text-muted-foreground">
                  Modul tidak ditemukan.
                </div>
              )}
            </div>

            <div className="border-t border-border pt-3">
              <div className="mb-2 px-2 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                Aksi Cepat
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="justify-start gap-2"
                  onClick={() => {
                    navigate("/audit-rm");
                    setCmdOpen(false);
                  }}
                >
                  <Plus className="h-3.5 w-3.5 text-accent" />
                  Buka Audit Berkas RM
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="justify-start gap-2"
                  onClick={() => {
                    navigate("/peta-zonasi");
                    setCmdOpen(false);
                  }}
                >
                  <Database className="h-3.5 w-3.5 text-primary" />
                  Buka Peta &amp; Ekspor QGIS
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="justify-start gap-2"
                  disabled={resetSeedMutation.isPending}
                  onClick={() => resetSeedMutation.mutate()}
                >
                  <RotateCcw className="h-3.5 w-3.5 text-primary" />
                  Muat data contoh (26 berkas)
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="justify-start gap-2 text-destructive hover:text-destructive"
                  disabled={clearDataMutation.isPending}
                  onClick={() => clearDataMutation.mutate()}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Mulai dari kosong
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Onboarding Tour 4 Langkah */}
      <Dialog open={tourOpen} onOpenChange={(open) => !open && closeTour()}>
        <DialogContent className="sm:max-w-md" data-testid="onboarding-tour-dialog">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <Badge variant="secondary">
                Mulai di sini · Langkah {tourStep + 1} / {TOUR_STEPS.length}
              </Badge>
            </div>
            <DialogTitle className="font-heading pt-2 text-xl text-primary">
              {TOUR_STEPS[tourStep].title}
            </DialogTitle>
            <DialogDescription className="pt-1 text-sm leading-relaxed text-foreground/80">
              {TOUR_STEPS[tourStep].description}
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-1.5 pt-2">
            {TOUR_STEPS.map((_, idx) => (
              <div
                key={idx}
                className={cn(
                  "h-1.5 flex-1 rounded-full transition-colors",
                  idx <= tourStep ? "bg-primary" : "bg-muted",
                )}
              />
            ))}
          </div>
          <DialogFooter className="mt-4 flex items-center justify-between sm:justify-between">
            <Button variant="ghost" size="sm" onClick={closeTour}>
              Lewati
            </Button>
            <div className="flex gap-2">
              {tourStep > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setTourStep((s) => s - 1)}
                >
                  Sebelumnya
                </Button>
              )}
              {tourStep < TOUR_STEPS.length - 1 ? (
                <Button
                  size="sm"
                  onClick={() => setTourStep((s) => s + 1)}
                  data-testid="btn-tour-next"
                >
                  Lanjut
                </Button>
              ) : (
                <Button
                  size="sm"
                  onClick={closeTour}
                  data-testid="btn-tour-finish"
                >
                  Mulai Bekerja
                </Button>
              )}
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AccessManagementDialog open={accessOpen} onOpenChange={setAccessOpen} />
    </div>
  );
}
