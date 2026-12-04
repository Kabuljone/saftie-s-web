"use client";

import { ChevronDown, ChevronLeft, ChevronRight, RefreshCw, Search } from "lucide-react";
import { Fragment, useState } from "react";
import { TimeAgo } from "@/components/shared/time-ago";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { useAsync } from "@/hooks/use-async";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";
import { fetchMainLogs } from "@/services/client";
import type { MainLog } from "@/types";
import { ErrorNote, Panel, Td, Th } from "./common";

const LIMIT = 25;
const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"];
const STATUSES = ["2xx", "3xx", "4xx", "5xx", "400", "401", "403", "404", "409", "429", "500", "503"];

function statusClass(code: number) {
  if (code >= 500) return "bg-live/15 text-live";
  if (code >= 400) return "bg-warning/15 text-warning";
  if (code >= 300) return "bg-primary/15 text-primary";
  return "bg-accent/15 text-accent";
}

function methodClass(m: string) {
  if (m === "GET") return "text-muted";
  if (m === "DELETE") return "text-live";
  return "text-primary";
}

function Json({ label, value }: { label: string; value: unknown }) {
  const empty = value === null || value === undefined || (typeof value === "object" && Object.keys(value as object).length === 0);
  return (
    <div className="min-w-0">
      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
      {empty ? (
        <p className="text-xs text-muted">—</p>
      ) : (
        <pre data-lenis-prevent className="max-h-72 overflow-auto rounded-lg bg-bg/80 p-3 text-xs leading-relaxed text-fg/90 ring-1 ring-border">
          {typeof value === "string" ? value : JSON.stringify(value, null, 2)}
        </pre>
      )}
    </div>
  );
}

function Details({ log }: { log: MainLog }) {
  const facts: [string, string | null][] = [
    ["Request ID", log.requestId],
    ["Цаг", new Date(log.createdAt).toLocaleString("mn-MN", { timeZone: "Asia/Ulaanbaatar" })],
    ["Хэрэглэгч", log.username ? `${log.username} (${log.userId})` : log.userId],
    ["Session", log.sessionId],
    ["IP", log.ip],
    ["Error code", log.errorCode],
    ["User agent", log.userAgent],
  ];
  return (
    <div className="space-y-4 bg-white/[0.02] px-5 py-4">
      <dl className="grid gap-x-6 gap-y-2 text-xs sm:grid-cols-2">
        {facts.map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="text-muted">{k}</dt>
            <dd className="break-all font-mono">{v || "—"}</dd>
          </div>
        ))}
      </dl>
      <div className="grid gap-4 lg:grid-cols-2">
        <Json label="Query" value={log.query} />
        <Json label="Request headers" value={log.requestHeaders} />
        <Json label="Request body" value={log.requestBody} />
        <Json label="Response body" value={log.responseBody} />
      </div>
    </div>
  );
}

/** ADMIN: every API request and response from the `main_logs` table (secrets already redacted by the API). */
export function MainLogTab() {
  const { demo } = useAuth();
  const [page, setPage] = useState(1);
  const [method, setMethod] = useState("");
  const [status, setStatus] = useState("");
  const [pathInput, setPathInput] = useState("");
  const [path, setPath] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  const { data, error, loading, reload } = useAsync(
    () => fetchMainLogs({ page, limit: LIMIT, method: method || undefined, status: status || undefined, path: path || undefined }, demo),
    [page, method, status, path, demo],
  );
  const meta = data?.meta;

  return (
    <Panel
      title="Main log (API хүсэлт / хариу)"
      actions={
        <Button variant="ghost" size="sm" onClick={() => void reload()} disabled={loading}>
          <RefreshCw className={cn(loading && "animate-spin")} /> Шинэчлэх
        </Button>
      }
    >
      <form
        className="grid grid-cols-2 gap-2 border-b border-border px-5 py-4 sm:grid-cols-[10rem_10rem_1fr_auto]"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setPath(pathInput.trim());
        }}
      >
        <Select
          aria-label="Method"
          value={method}
          onChange={(e) => {
            setPage(1);
            setMethod(e.target.value);
          }}
        >
          <option value="">Бүх method</option>
          {METHODS.map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </Select>
        <Select
          aria-label="Status"
          value={status}
          onChange={(e) => {
            setPage(1);
            setStatus(e.target.value);
          }}
        >
          <option value="">Бүх status</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </Select>
        <Input
          aria-label="Path"
          placeholder="Path агуулсан, ж: /auth/login"
          value={pathInput}
          onChange={(e) => setPathInput(e.target.value)}
          className="col-span-2 text-base sm:col-span-1 sm:text-sm"
        />
        <Button type="submit" variant="secondary" className="col-span-2 sm:col-span-1">
          <Search /> Хайх
        </Button>
      </form>

      <ErrorNote error={error} />

      <div data-lenis-prevent className="overflow-x-auto">
        <table className="w-full min-w-[44rem] text-sm">
          <thead className="border-b border-border">
            <tr>
              <Th>Хэзээ</Th>
              <Th>Method</Th>
              <Th>Path</Th>
              <Th>Status</Th>
              <Th className="text-right">ms</Th>
              <Th>Хэрэглэгч</Th>
              <Th className="w-8"><span className="sr-only">Дэлгэрэнгүй</span></Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {data?.items.map((l) => {
              const open = openId === l.id;
              return (
                <Fragment key={l.id}>
                  <tr
                    className={cn("cursor-pointer hover:bg-white/[0.03]", open && "bg-white/[0.03]")}
                    onClick={() => setOpenId(open ? null : l.id)}
                  >
                    <Td className="whitespace-nowrap text-muted"><TimeAgo iso={l.createdAt} /></Td>
                    <Td><span className={cn("font-mono text-xs font-bold", methodClass(l.method))}>{l.method}</span></Td>
                    <Td className="max-w-[18rem]">
                      <button
                        type="button"
                        className="block max-w-full truncate text-left font-mono text-xs hover:text-accent"
                        aria-expanded={open}
                        title={l.path}
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenId(open ? null : l.id);
                        }}
                      >
                        {l.path}
                      </button>
                    </Td>
                    <Td>
                      <span className={cn("rounded px-1.5 py-0.5 font-mono text-xs font-bold", statusClass(l.statusCode))}>{l.statusCode}</span>
                      {l.errorCode && <span className="ml-1.5 font-mono text-[11px] text-muted">{l.errorCode}</span>}
                    </Td>
                    <Td className="text-right font-mono text-xs text-muted">{l.durationMs}</Td>
                    <Td className="max-w-[10rem] truncate">{l.username ?? (l.userId ? l.userId.slice(0, 8) : <span className="text-muted">guest</span>)}</Td>
                    <Td><ChevronDown className={cn("size-4 text-muted transition-transform", open && "rotate-180")} /></Td>
                  </tr>
                  {open && (
                    <tr>
                      <td colSpan={7} className="p-0">
                        <Details log={l} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
            {data && data.items.length === 0 && (
              <tr>
                <td colSpan={7} className="px-5 py-10 text-center text-sm text-muted">{demo ? "Demo горимд main log байхгүй." : "Бичлэг олдсонгүй."}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {meta && meta.totalPages > 1 && (
        <div className="flex items-center justify-between gap-3 border-t border-border px-5 py-3 text-sm">
          <span className="text-muted">
            {meta.page} / {meta.totalPages} · нийт {meta.total.toLocaleString("en-US")}
          </span>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)} aria-label="Өмнөх хуудас">
              <ChevronLeft />
            </Button>
            <Button variant="secondary" size="sm" disabled={page >= meta.totalPages || loading} onClick={() => setPage((p) => p + 1)} aria-label="Дараагийн хуудас">
              <ChevronRight />
            </Button>
          </div>
        </div>
      )}
    </Panel>
  );
}
