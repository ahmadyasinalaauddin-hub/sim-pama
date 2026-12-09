import { useQuery } from "@tanstack/react-query";
import { apiGet } from "@/lib/api";

interface StatusCheck {
  id: string;
  client_name: string;
  timestamp: string;
}

export default function Home() {
  // Non-blocking connectivity probe; splash renders identically even without a backend.
  useQuery({
    queryKey: ["status-probe"],
    queryFn: () => apiGet<StatusCheck[]>("/status"),
  });

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6 text-foreground">
      <div className="max-w-md space-y-3 text-center">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          farm-ts
        </h1>
        <p className="text-sm text-muted-foreground">
          FastAPI + MongoDB &amp; Vite + React 19 + TypeScript starter ready.
        </p>
      </div>
    </main>
  );
}
