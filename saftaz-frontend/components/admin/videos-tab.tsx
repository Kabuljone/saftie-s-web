"use client";

import { Loader2, Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { useAsync } from "@/hooks/use-async";
import { useAuth } from "@/hooks/use-auth";
import { categoryLabels, compactNumber, formatShortDate } from "@/lib/utils";
import { createVideo, deleteVideo, fetchVideos, syncVideos, updateVideo, type VideoInput } from "@/services/client";
import type { Video, VideoCategory } from "@/types";
import { ErrorNote, Panel, Td, Th } from "./common";
import { ImageUpload } from "./image-upload";

const empty: VideoInput = { title: "", videoUrl: "", category: "HIGHLIGHT", description: "", thumbnailUrl: "" };

export function VideosTab() {
  const { demo } = useAuth();
  const { data, error, setData, reload } = useAsync(() => fetchVideos({ page: 1, limit: 100 }, demo), [demo]);
  const [editing, setEditing] = useState<Video | "new" | null>(null);
  const [form, setForm] = useState<VideoInput>(empty);
  const [actionError, setActionError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncNote, setSyncNote] = useState<string | null>(null);

  async function sync() {
    setSyncing(true);
    setSyncNote(null);
    setActionError(null);
    try {
      if (demo) {
        setSyncNote("Demo горим: YouTube-ээс татах боломжгүй.");
      } else {
        const r = await syncVideos();
        await reload();
        setSyncNote(r.created + r.updated === 0 ? `Шинэ видео алга (${r.fetched} шалгасан).` : `${r.created} шинэ видео нэмэгдэж, ${r.updated} шинэчлэгдлээ.`);
      }
    } catch (err) {
      setActionError(err);
    } finally {
      setSyncing(false);
    }
  }

  function open(v: Video | "new") {
    setEditing(v);
    setForm(v === "new" ? empty : { title: v.title, videoUrl: v.videoUrl, category: v.category, description: v.description ?? "", thumbnailUrl: v.thumbnailUrl ?? "" });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setActionError(null);
    const body: VideoInput = { ...form, description: form.description || null, thumbnailUrl: form.thumbnailUrl || null };
    try {
      if (demo) {
        setData((d) => {
          if (!d) return d;
          if (editing === "new") {
            const v: Video = { id: `local-${d.items.length + 1}`, streamerId: "", platform: "youtube", durationSec: null, viewCount: 0, publishedAt: new Date().toISOString(), description: null, thumbnailUrl: null, ...body };
            return { ...d, items: [v, ...d.items] };
          }
          return { ...d, items: d.items.map((x) => (editing && x.id === editing.id ? { ...x, ...body } : x)) };
        });
      } else if (editing === "new") {
        await createVideo(body);
        await reload();
      } else if (editing) {
        await updateVideo(editing.id, body);
        await reload();
      }
      setEditing(null);
    } catch (err) {
      setActionError(err);
    } finally {
      setSaving(false);
    }
  }

  async function remove(v: Video) {
    if (!window.confirm(`"${v.title}" видеог устгах уу?`)) return;
    setActionError(null);
    try {
      if (!demo) await deleteVideo(v.id);
      setData((d) => (d ? { ...d, items: d.items.filter((x) => x.id !== v.id) } : d));
    } catch (err) {
      setActionError(err);
    }
  }

  return (
    <>
      <Panel
        title="Видео удирдах"
        actions={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => void sync()} disabled={syncing}>
              {syncing ? <Loader2 className="animate-spin" /> : <RefreshCw />} Видео синк
            </Button>
            <Button size="sm" onClick={() => open("new")}><Plus /> Видео нэмэх</Button>
          </div>
        }
      >
        <p className="border-b border-border px-5 py-3 text-xs text-muted">
          YouTube сувгийн шинэ видео 30 минут тутам автоматаар орж ирнэ. «Видео синк» нь одоо шууд татна. Таны засварласан гарчиг, ангилал хадгалагдана.
        </p>
        {syncNote && <p className="mx-5 mt-4 rounded-[var(--radius-control)] bg-accent/10 px-4 py-3 text-sm text-accent" role="status">{syncNote}</p>}
        <ErrorNote error={error ?? (!editing ? actionError : null)} />
        <div data-lenis-prevent className="overflow-x-auto">
          <table className="w-full min-w-[40rem] text-sm">
            <thead className="border-b border-border">
              <tr>
                <Th>Гарчиг</Th>
                <Th>Ангилал</Th>
                <Th>Үзэлт</Th>
                <Th>Огноо</Th>
                <Th className="text-right">Үйлдэл</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data?.items.map((v) => (
                <tr key={v.id}>
                  <Td className="max-w-xs"><p className="truncate font-medium">{v.title}</p></Td>
                  <Td><Badge variant="muted">{categoryLabels[v.category]}</Badge></Td>
                  <Td className="tabular-nums text-muted">{compactNumber(v.viewCount)}</Td>
                  <Td className="text-muted">{formatShortDate(v.publishedAt)}</Td>
                  <Td className="text-right">
                    <div className="inline-flex gap-1">
                      <Button size="icon" variant="ghost" className="size-8" onClick={() => open(v)} aria-label="Засах"><Pencil /></Button>
                      <Button size="icon" variant="ghost" className="size-8 hover:text-live" onClick={() => void remove(v)} aria-label="Устгах"><Trash2 /></Button>
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Dialog open={!!editing} onClose={() => setEditing(null)} title={editing === "new" ? "Видео нэмэх" : "Видео засах"} className="max-w-lg">
        <form onSubmit={save} className="space-y-4 p-5">
          <ErrorNote error={actionError} />
          <div>
            <Label htmlFor="v-title">Гарчиг</Label>
            <Input id="v-title" required maxLength={200} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
          <div>
            <Label htmlFor="v-url">Видео холбоос (YouTube / Kick)</Label>
            <Input id="v-url" type="url" required value={form.videoUrl} onChange={(e) => setForm({ ...form, videoUrl: e.target.value })} placeholder="https://www.youtube.com/watch?v=..." />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="v-cat">Ангилал</Label>
              <Select id="v-cat" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as VideoCategory })}>
                {(Object.keys(categoryLabels) as VideoCategory[]).map((c) => (
                  <option key={c} value={c}>{categoryLabels[c]}</option>
                ))}
              </Select>
            </div>
          </div>
          <ImageUpload label="Thumbnail" folder="thumbnails" value={form.thumbnailUrl ?? ""} onChange={(url) => setForm((f) => ({ ...f, thumbnailUrl: url }))} />
          <div>
            <Label htmlFor="v-desc">Тайлбар</Label>
            <Textarea id="v-desc" value={form.description ?? ""} onChange={(e) => setForm({ ...form, description: e.target.value })} />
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
