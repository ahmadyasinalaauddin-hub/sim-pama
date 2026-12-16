import { AlertCircle, Clock, KeyRound, Lock, Mail, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";

export default function LoginPage() {
  const { login, idleExpired } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);
    try {
      await login(email.trim(), password);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Email atau password tidak valid.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md space-y-5">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary font-heading text-2xl font-bold text-primary-foreground shadow-md">
            SP
          </div>
          <h1 className="mt-4 font-heading text-2xl font-bold tracking-tight text-primary dark:text-[#D6EEEF]">
            SIM-PAMA RS · Kamar Bersalin (VK)
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Sistem Monitoring Mutu, Pendataan Persalinan & Akreditasi Maternal-Neonatal
          </p>
        </div>

        <Card className="border-t-4 border-t-primary shadow-lg">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="font-heading text-lg text-primary dark:text-[#D6EEEF]">
                Masuk ke Sistem
              </CardTitle>
              <Badge variant="outline" className="gap-1 text-[11px]">
                <Clock className="h-3 w-3" />
                Auto-logout 3 menit
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {idleExpired && (
              <div className="flex items-start gap-2 rounded-lg border border-[#E9B44C]/50 bg-[#E9B44C]/15 px-3 py-2.5 text-xs text-[#8A6112] dark:text-[#FDE68A]">
                <Clock className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Sesi Anda berakhir karena tidak ada aktivitas selama{" "}
                  <strong>3 menit</strong>. Silakan login kembali.
                </span>
              </div>
            )}

            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-xs text-destructive">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="login-email">Email</Label>
                <div className="relative">
                  <Mail className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="login-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@rs.go.id"
                    className="pl-9"
                    data-testid="input-login-email"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="login-password">Password</Label>
                <div className="relative">
                  <Lock className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="login-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="pl-9"
                    data-testid="input-login-password"
                    required
                  />
                </div>
              </div>

              <Button
                type="submit"
                className="w-full gap-2"
                disabled={isLoading}
                data-testid="btn-login-submit"
              >
                <KeyRound className="h-4 w-4" />
                {isLoading ? "Memverifikasi..." : "Masuk"}
              </Button>
            </form>

            <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-semibold text-foreground">
                  <ShieldCheck className="h-4 w-4 text-primary" />
                  Akun Developer (Akses Penuh)
                </div>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => {
                    setEmail("developer@simpama.rs");
                    setPassword("SimpamaDev2026!");
                  }}
                  data-testid="btn-fill-dev"
                >
                  Isi Otomatis
                </Button>
              </div>
              <p className="mt-1.5 font-mono text-[11px] text-muted-foreground">
                Email: developer@simpama.rs · Pass: SimpamaDev2026!
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
