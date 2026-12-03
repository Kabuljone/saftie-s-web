"use client";

import { ImagePlus, Loader2, Trash2, Upload } from "lucide-react";
import { useId, useRef, useState } from "react";
import { Input, Label } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { ApiError, ApiUnavailableError } from "@/services/api";
import { presignUpload, putToPresignedUrl } from "@/services/client";
import type { UploadFolder } from "@/types";

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

/**
 * Admin image picker: drag & drop or browse → POST /uploads/presign → PUT to R2,
 * then `onChange(publicUrl)`. A manual URL field is always available, and is the
 * fallback when R2 is not configured (503) or the API is unreachable.
 */
export function ImageUpload({
  label,
  value,
  onChange,
  folder,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (url: string) => void;
  folder: UploadFolder;
  disabled?: boolean;
}) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [r2Off, setR2Off] = useState(false);

  async function upload(file: File) {
    setError(null);
    if (!TYPES.includes(file.type)) {
      setError("Зөвхөн JPG, PNG, WebP эсвэл GIF зураг оруулна.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError(`Зураг 5 MB-аас ихгүй байх ёстой (энэ нь ${(file.size / 1024 / 1024).toFixed(1)} MB).`);
      return;
    }
    setProgress(0);
    try {
      const p = await presignUpload({ filename: file.name, contentType: file.type, size: file.size, folder });
      await putToPresignedUrl(p.uploadUrl, file, setProgress);
      onChange(p.publicUrl);
    } catch (e) {
      if (e instanceof ApiError && e.status === 503) {
        setR2Off(true);
        setError("R2 тохируулаагүй — URL гараар оруулна уу.");
      } else if (e instanceof ApiUnavailableError) {
        setError("API холбогдоогүй (demo горим) — URL гараар оруулна уу.");
      } else if (e instanceof ApiError && e.status === 403) {
        setError("Зураг оруулах эрхгүй байна.");
      } else {
        setError(e instanceof Error ? e.message : "Upload амжилтгүй боллоо.");
      }
    } finally {
      setProgress(null);
    }
  }

  const busy = progress !== null;

  return (
    <div>
      <Label htmlFor={`${id}-url`}>{label}</Label>
      {!r2Off && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!busy && !disabled) setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            const f = e.dataTransfer.files?.[0];
            if (f && !busy && !disabled) void upload(f);
          }}
          className={cn(
            "flex items-center gap-3 rounded-[var(--radius-control)] border border-dashed p-3 transition-colors",
            drag ? "border-primary bg-primary/10" : "border-border bg-white/[0.02]",
          )}
        >
          <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white/5">
            {value ? (
              // eslint-disable-next-line @next/next/no-img-element -- arbitrary R2/remote URL preview
              <img src={value} alt="" className="size-full object-cover" />
            ) : (
              <ImagePlus className="size-6 text-muted" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            {busy ? (
              <div>
                <p className="flex items-center gap-2 text-sm"><Loader2 className="size-4 animate-spin" /> Хуулж байна… {progress}%</p>
                <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
                  <span className="block h-full bg-gradient-to-r from-primary to-accent transition-[width]" style={{ width: `${progress}%` }} />
                </span>
              </div>
            ) : (
              <>
                <p className="text-sm text-muted">Зургаа энд чирж оруулах эсвэл</p>
                <div className="mt-1 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => inputRef.current?.click()}
                    disabled={disabled}
                    className="inline-flex h-11 items-center gap-2 rounded-[var(--radius-control)] bg-surface-2 px-3 text-sm font-semibold ring-1 ring-border hover:ring-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <Upload className="size-4" /> Файл сонгох
                  </button>
                  {value && (
                    <button
                      type="button"
                      onClick={() => onChange("")}
                      className="inline-flex h-11 items-center gap-2 rounded-[var(--radius-control)] px-3 text-sm text-muted hover:text-live focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <Trash2 className="size-4" /> Хасах
                    </button>
                  )}
                </div>
                <p className="mt-1 text-xs text-muted">JPG, PNG, WebP, GIF · 5 MB хүртэл</p>
              </>
            )}
          </div>
          <input
            ref={inputRef}
            type="file"
            accept={TYPES.join(",")}
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) void upload(f);
            }}
          />
        </div>
      )}
      {error && <p className="mt-2 text-xs text-warning" role="alert">{error}</p>}
      <div className="mt-2">
        <Input
          id={`${id}-url`}
          type="url"
          inputMode="url"
          placeholder="эсвэл зургийн URL: https://…"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled || busy}
        />
      </div>
    </div>
  );
}
