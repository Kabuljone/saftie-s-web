"use client";

import { Search } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/shared/avatar";
import { Input, Select } from "@/components/ui/input";
import { useAsync } from "@/hooks/use-async";
import { useAuth } from "@/hooks/use-auth";
import { useDebounce } from "@/hooks/use-debounce";
import { formatShortDate } from "@/lib/utils";
import { fetchAdminUsers, updateUserRole } from "@/services/client";
import type { Role } from "@/types";
import { ErrorNote, Panel, Td, Th } from "./common";

const roles: Role[] = ["VIEWER", "STREAMER", "ADMIN"];

export function UsersTab() {
  const { demo, user: me } = useAuth();
  const [q, setQ] = useState("");
  const dq = useDebounce(q);
  const { data, error, setData } = useAsync(() => fetchAdminUsers(dq, demo), [dq, demo]);
  const [actionError, setActionError] = useState<unknown>(null);

  async function changeRole(id: string, role: Role) {
    setActionError(null);
    const prev = data;
    setData((list) => list?.map((u) => (u.id === id ? { ...u, role } : u)) ?? null);
    try {
      if (!demo) await updateUserRole(id, role);
    } catch (e) {
      setData(prev);
      setActionError(e);
    }
  }

  return (
    <Panel
      title="Хэрэглэгчид"
      actions={
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Хэрэглэгч хайх" className="h-9 pl-9" />
        </div>
      }
    >
      <ErrorNote error={error ?? actionError} />
      <div data-lenis-prevent className="overflow-x-auto">
        <table className="w-full min-w-[36rem] text-sm">
          <thead className="border-b border-border">
            <tr>
              <Th>Хэрэглэгч</Th>
              <Th>Бүртгүүлсэн</Th>
              <Th className="w-40">Role</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {data?.map((u) => (
              <tr key={u.id}>
                <Td>
                  <div className="flex items-center gap-3">
                    <Avatar name={u.username} src={u.avatarUrl} />
                    <div className="min-w-0">
                      <p className="truncate font-medium">{u.username}</p>
                      <p className="truncate text-xs text-muted">{u.email}</p>
                    </div>
                  </div>
                </Td>
                <Td className="text-muted">{formatShortDate(u.createdAt)}</Td>
                <Td>
                  <Select
                    value={u.role}
                    onChange={(e) => void changeRole(u.id, e.target.value as Role)}
                    className="h-9"
                    disabled={u.id === me?.id}
                    aria-label={`${u.username}-ийн role`}
                  >
                    {roles.map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </Select>
                </Td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
