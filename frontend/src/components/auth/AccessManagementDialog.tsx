import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Shield, Trash2, UserPlus, Users } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { type AuthUser, useAuth } from "@/contexts/AuthContext";
import { apiDelete, apiGet, apiPost } from "@/lib/api";

interface AccessManagementDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function AccessManagementDialog({
  open,
  onOpenChange,
}: AccessManagementDialogProps) {
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();

  const [adminEmails, setAdminEmails] = useState("");
  const [adminDefaultPass, setAdminDefaultPass] = useState("SimpamaVK2026!");

  const [newEmail, setNewEmail] = useState("");
  const [newName, setNewName] = useState("");
  const [newPass, setNewPass] = useState("");
  const [newRole, setNewRole] = useState("petugas_vk");

  const { data: users = [] } = useQuery({
    queryKey: ["auth-users"],
    queryFn: () => apiGet<AuthUser[]>("/auth/users"),
    enabled:
      open &&
      (currentUser?.role === "developer" || currentUser?.role === "admin"),
  });

  const bulkAdminMut = useMutation({
    mutationFn: () =>
      apiPost<AuthUser[]>("/auth/admins-bulk", {
        emails: adminEmails,
        default_password: adminDefaultPass,
      }),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ["auth-users"] });
      setAdminEmails("");
      toast.success(
        `${created.length} akun Admin berhasil ditambahkan/diperbarui.`,
      );
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const createUserMut = useMutation({
    mutationFn: () =>
      apiPost<AuthUser>("/auth/users", {
        email: newEmail,
        name: newName,
        password: newPass,
        role: newRole,
      }),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ["auth-users"] });
      setNewEmail("");
      setNewName("");
      setNewPass("");
      toast.success(`Akun ${created.email} (${created.role}) berhasil dibuat.`);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteUserMut = useMutation({
    mutationFn: (id: string) => apiDelete(`/auth/users/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["auth-users"] });
      toast.success("Akun berhasil dihapus.");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-heading flex items-center gap-2 text-xl text-primary dark:text-[#D6EEEF]">
            <Shield className="h-5 w-5" />
            Manajemen Hak Akses & Admin VK
          </DialogTitle>
          <DialogDescription>
            Kelola akun Developer, Admin pertama, dan Petugas Kamar Bersalin (VK).
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          {/* Bulk Admin Setup */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              bulkAdminMut.mutate();
            }}
            className="space-y-2.5 rounded-lg border border-primary/20 bg-primary/5 p-3.5"
          >
            <Label className="text-xs font-semibold">
              Email siapa yang jadi admin pertama? (Kalau lebih dari satu,
              pisahkan dengan koma.)
            </Label>
            <Input
              value={adminEmails}
              onChange={(e) => setAdminEmails(e.target.value)}
              placeholder="admin1@rs.go.id, admin2@rs.go.id"
              required
            />
            <div className="flex flex-wrap items-center gap-2">
              <Input
                value={adminDefaultPass}
                onChange={(e) => setAdminDefaultPass(e.target.value)}
                placeholder="Password default"
                className="max-w-[200px] text-xs"
              />
              <Button
                type="submit"
                size="sm"
                disabled={bulkAdminMut.isPending || !adminEmails.trim()}
              >
                {bulkAdminMut.isPending ? "Menyimpan..." : "Tetapkan Admin"}
              </Button>
            </div>
          </form>

          {/* Add Individual User */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createUserMut.mutate();
            }}
            className="space-y-2.5 rounded-lg border border-border p-3.5"
          >
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <UserPlus className="h-3.5 w-3.5" />
              Tambah Akun Petugas / Admin
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="Email petugas"
                required
              />
              <Input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Nama lengkap"
                required
              />
              <Input
                type="password"
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                placeholder="Password"
                required
              />
              <Select value={newRole} onValueChange={setNewRole}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="petugas_vk">Petugas VK</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="developer">Developer</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button
              type="submit"
              size="sm"
              variant="outline"
              disabled={createUserMut.isPending}
            >
              Tambah Akun
            </Button>
          </form>

          {/* Existing Users List */}
          <div className="space-y-2">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <Users className="h-3.5 w-3.5" />
              Daftar Akun Terdaftar ({users.length})
            </p>
            <div className="divide-y divide-border rounded-lg border border-border">
              {users.map((u) => (
                <div
                  key={u.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-medium text-foreground">{u.name}</p>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {u.email}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="uppercase">
                      {u.role}
                    </Badge>
                    {u.id !== "user-developer" && u.id !== currentUser?.id && (
                      <Button
                        size="icon-xs"
                        variant="ghost"
                        className="text-destructive"
                        onClick={() => deleteUserMut.mutate(u.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
