"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label, Textarea } from "@/components/ui/input";
import { ImageUpload } from "./image-upload";
import { useAsync } from "@/hooks/use-async";
import { useAuth } from "@/hooks/use-auth";
import { formatDateTime } from "@/lib/utils";
import { createEvent, deleteEvent, fetchAdminEvents, updateEvent, type EventInput } from "@/services/client";
import type { SaftazEvent } from "@/types";
import { ErrorNote, Panel, Td, Th, fromLocalInput, toLocalInput } from "./common";

const empty: EventInput = { title: "", startAt: "", endAt: null, description: "", location: "", imageUrl: "" };

export function EventsTab() {
  const { demo } = useAuth();
  const { data, error, setData, reload } = useAsync(() => fetchAdminEvents(demo), [demo]);
  const [editing, setEditing] = useState<SaftazEvent | "new" | null>(null);
  const [form, setForm] = useState<EventInput>(empty);
  const [actionError, setActionError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);

  function open(ev: SaftazEvent | "new") {
    setEditing(ev);
    setForm(ev === "new" ? empty : { title: ev.title, startAt: ev.startAt, endAt: ev.endAt, description: ev.description ?? "", location: ev.location ?? "", imageUrl: ev.imageUrl ?? "" });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setActionError(null);
    const body: EventInput = { ...form, description: form.description || null, location: form.location || null, imageUrl: form.imageUrl || null };
    try {
      if (demo) {
        setData((list) => {
          if (!list) return list;
          if (editing === "new") return [{ id: `local-${list.length + 1}`, streamerId: "", imageUrl: null, description: null, endAt: null, location: null, ...body }, ...list];
          return list.map((x) => (editing && x.id === editing.id ? { ...x, ...body } : x));
        });
      } else if (editing === "new") {
        await createEvent(body);
        await reload();
      } else if (editing) {
        await updateEvent(editing.id, body);
        await reload();
      }
      setEditing(null);
    } catch (err) {
      setActionError(err);
    } finally {
      setSaving(false);
    }
  }

  async function remove(ev: SaftazEvent) {
    if (!window.confirm(`"${ev.title}" эвентийг устгах уу?`)) return;
    try {
      if (!demo) await deleteEvent(ev.id);
      setData((list) => list?.filter((x) => x.id !== ev.id) ?? null);
    } catch (err) {
      setActionError(err);
    }
  }

  return (
    <>
      <Panel title="Эвент удирдах" actions={<Button size="sm" onClick={() => open("new")}><Plus /> Эвент нэмэх</Button>}>
        <ErrorNote error={error ?? (!editing ? actionError : null)} />
        <div data-lenis-prevent className="overflow-x-auto">
          <table className="w-full min-w-[40rem] text-sm">
            <thead className="border-b border-border">
              <tr>
                <Th>Эвент</Th>
                <Th>Эхлэх</Th>
                <Th>Байршил</Th>
                <Th className="text-right">Үйлдэл</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data?.map((ev) => (
                <tr key={ev.id}>
                  <Td className="max-w-xs"><p className="truncate font-medium">{ev.title}</p></Td>
                  <Td className="text-muted">{formatDateTime(ev.startAt)}</Td>
                  <Td className="text-muted">{ev.location ?? "—"}</Td>
                  <Td className="text-right">
                    <div className="inline-flex gap-1">
                      <Button size="icon" variant="ghost" className="size-8" onClick={() => open(ev)} aria-label="Засах"><Pencil /></Button>
                      <Button size="icon" variant="ghost" className="size-8 hover:text-live" onClick={() => void remove(ev)} aria-label="Устгах"><Trash2 /></Button>
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Dialog open={!!editing} onClose={() => setEditing(null)} title={editing === "new" ? "Эвент нэмэх" : "Эвент засах"} className="max-w-lg">
        <form onSubmit={save} className="space-y-4 p-5">
          <ErrorNote error={actionError} />
          <div>
            <Label htmlFor="e-title">Нэр</Label>
            <Input id="e-title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="e-start">Эхлэх</Label>
              <Input id="e-start" type="datetime-local" required value={toLocalInput(form.startAt)} onChange={(e) => setForm({ ...form, startAt: fromLocalInput(e.target.value) ?? "" })} />
            </div>
            <div>
              <Label htmlFor="e-end">Дуусах</Label>
              <Input id="e-end" type="datetime-local" value={toLocalInput(form.endAt)} onChange={(e) => setForm({ ...form, endAt: fromLocalInput(e.target.value) })} />
            </div>
          </div>
          <div>
            <Label htmlFor="e-loc">Байршил</Label>
            <Input id="e-loc" value={form.location ?? ""} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Online · Discord" />
          </div>
          <div>
            <ImageUpload label="Зураг" folder="events" value={form.imageUrl ?? ""} onChange={(url) => setForm((f) => ({ ...f, imageUrl: url }))} />
          </div>
          <div>
            <Label htmlFor="e-desc">Тайлбар</Label>
            <Textarea id="e-desc" value={form.description ?? ""} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setEditing(null)}>Болих</Button>
            <Button type="submit" disabled={saving}>{saving ? "Хадгалж байна…" : "Хадгалах"}</Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
