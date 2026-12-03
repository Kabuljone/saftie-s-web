"use client";

import { TimeAgo } from "@/components/shared/time-ago";
import { useAsync } from "@/hooks/use-async";
import { useAuth } from "@/hooks/use-auth";
import { fetchAuditLogs } from "@/services/client";
import { ErrorNote, Panel, Td, Th } from "./common";

export function AuditTab() {
  const { demo } = useAuth();
  const { data, error } = useAsync(() => fetchAuditLogs(demo), [demo]);
  return (
    <Panel title="Үйлдлийн бүртгэл (audit log)">
      <ErrorNote error={error} />
      <div data-lenis-prevent className="overflow-x-auto">
        <table className="w-full min-w-[36rem] text-sm">
          <thead className="border-b border-border">
            <tr>
              <Th>Үйлдэл</Th>
              <Th>Объект</Th>
              <Th>Хэн</Th>
              <Th>Хэзээ</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {data?.map((l) => (
              <tr key={l.id}>
                <Td><code className="rounded bg-white/5 px-1.5 py-0.5 text-xs text-accent">{l.action}</code></Td>
                <Td className="text-muted">{l.entity ?? "—"}</Td>
                <Td>{l.actor?.username ?? "system"}</Td>
                <Td className="text-muted"><TimeAgo iso={l.createdAt} /></Td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
