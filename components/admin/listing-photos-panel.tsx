"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";

import {
  isAcceptedPhotoType,
  preparePhotoForUpload,
  readPhotoDimensions
} from "@/lib/media/client-photo";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

import styles from "./listing-photos-panel.module.css";

type EntityType = "place" | "event";

type RightsBasis =
  | "venture_owned"
  | "business_permission"
  | "organizer_permission"
  | "submitter_owned"
  | "licensed"
  | "public_domain";

type Media = {
  id: string;
  publicUrl: string;
  altText: string;
  rightsBasis: RightsBasis;
  isPrimary: boolean;
};

type Pending = {
  id: string;
  file: File;
  previewUrl: string;
  altText: string;
  rightsBasis: RightsBasis;
  rightsNotes: string;
  width: number | null;
  height: number | null;
};

const ORIGINALS_BUCKET = "listing-originals";
const MAX_ORIGINAL_BYTES = 30 * 1024 * 1024;

const RIGHTS_OPTIONS: { value: RightsBasis; label: string }[] = [
  { value: "venture_owned", label: "Venture took it" },
  { value: "business_permission", label: "The business gave permission" },
  { value: "organizer_permission", label: "The organizer gave permission" },
  { value: "submitter_owned", label: "The person who sent it owns it" },
  { value: "licensed", label: "Licensed for Venture" },
  { value: "public_domain", label: "Public domain" }
];

function formatBytes(bytes: number): string {
  return bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

async function readJson<T>(response: Response): Promise<T & { error?: string }> {
  try {
    return (await response.json()) as T & { error?: string };
  } catch {
    return {} as T & { error?: string };
  }
}

async function fetchMedia(entityType: EntityType, entityId: string): Promise<Media[]> {
  const params = new URLSearchParams({ entityType, entityId });
  const response = await fetch(`/api/admin/listing-photos?${params}`, { cache: "no-store" });
  const result = await readJson<{ ok?: boolean; media?: Media[] }>(response);
  if (!response.ok || !result.media) {
    throw new Error(result.error || "Could not load the photos.");
  }
  return result.media;
}

// Uploads the untouched original to private storage. Returns null (and the
// reason) when full-size storage is not set up, so the upload can go on.
async function uploadOriginal(
  entityType: EntityType,
  entityId: string,
  file: File
): Promise<{ path: string } | { skipped: string }> {
  const response = await fetch("/api/admin/listing-photos/original", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      entityType,
      entityId,
      mimeType: file.type,
      size: file.size
    })
  });
  const result = await readJson<{ ok?: boolean; path?: string; token?: string }>(response);

  if (!response.ok || !result.path || !result.token) {
    return { skipped: result.error || "Full-size storage is not ready." };
  }

  const upload = await getSupabaseBrowserClient()
    .storage.from(ORIGINALS_BUCKET)
    .uploadToSignedUrl(result.path, result.token, file, {
      contentType: file.type,
      cacheControl: "31536000"
    });

  if (upload.error) {
    return { skipped: upload.error.message };
  }

  return { path: result.path };
}

export function ListingPhotosPanel({
  entityType,
  entityId,
  listingName,
  onChanged
}: {
  entityType: EntityType;
  entityId: string;
  listingName: string;
  onChanged?: (message: string) => void;
}) {
  const router = useRouter();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [media, setMedia] = useState<Media[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewId, setViewId] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending[]>([]);
  const [sameOwner, setSameOwner] = useState(true);
  const [makeCover, setMakeCover] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  const applyMedia = useCallback((next: Media[]) => {
    setMedia(next);
    setMakeCover((current) => current || !next.some((item) => item.isPrimary));
  }, []);

  const showLoadError = useCallback((error: unknown) => {
    setIsError(true);
    setMessage(error instanceof Error ? error.message : "Could not load the photos.");
  }, []);

  const load = useCallback(async () => {
    try {
      applyMedia(await fetchMedia(entityType, entityId));
    } catch (error) {
      showLoadError(error);
    }
  }, [applyMedia, showLoadError, entityId, entityType]);

  useEffect(() => {
    let active = true;
    fetchMedia(entityType, entityId)
      .then((next) => {
        if (active) applyMedia(next);
      })
      .catch((error: unknown) => {
        if (active) showLoadError(error);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [applyMedia, showLoadError, entityId, entityType]);

  // Free the local previews when the panel closes.
  const pendingRef = useRef(pending);
  useEffect(() => {
    pendingRef.current = pending;
  }, [pending]);
  useEffect(
    () => () => pendingRef.current.forEach((item) => URL.revokeObjectURL(item.previewUrl)),
    []
  );

  async function addFiles(files: FileList | File[] | null) {
    if (!files || files.length === 0) {
      return;
    }
    const list = Array.from(files);
    const rejected: string[] = [];
    const added: Pending[] = [];

    for (const file of list) {
      if (!isAcceptedPhotoType(file.type)) {
        rejected.push(`${file.name} (not a JPEG, PNG, WebP or HEIC photo)`);
        continue;
      }
      if (file.size > MAX_ORIGINAL_BYTES) {
        rejected.push(`${file.name} (over 30 MB)`);
        continue;
      }
      const size = await readPhotoDimensions(file);
      if (!size) {
        rejected.push(`${file.name} (this browser can't open it; export it as JPEG)`);
        continue;
      }
      added.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file,
        previewUrl: URL.createObjectURL(file),
        altText: `${listingName}`,
        rightsBasis: "venture_owned",
        rightsNotes: "",
        width: size.width,
        height: size.height
      });
    }

    setPending((current) => {
      const owner = sameOwner ? current[0] : undefined;
      return [
        ...current,
        ...added.map((item) =>
          owner
            ? { ...item, rightsBasis: owner.rightsBasis, rightsNotes: owner.rightsNotes }
            : item
        )
      ];
    });
    setIsError(rejected.length > 0);
    setMessage(
      rejected.length
        ? `Skipped ${rejected.join("; ")}.`
        : `${added.length} photo${added.length === 1 ? "" : "s"} ready. Check the descriptions, then save.`
    );
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  }

  function updatePending(id: string, patch: Partial<Pending>) {
    setPending((current) =>
      current.map((item) => {
        if (sameOwner && ("rightsBasis" in patch || "rightsNotes" in patch)) {
          return { ...item, ...pickOwner(patch), ...(item.id === id ? patch : {}) };
        }
        return item.id === id ? { ...item, ...patch } : item;
      })
    );
  }

  function pickOwner(patch: Partial<Pending>): Partial<Pending> {
    const owner: Partial<Pending> = {};
    if (patch.rightsBasis) owner.rightsBasis = patch.rightsBasis;
    if (patch.rightsNotes !== undefined) owner.rightsNotes = patch.rightsNotes;
    return owner;
  }

  function removePending(id: string) {
    setPending((current) => {
      const item = current.find((entry) => entry.id === id);
      if (item) URL.revokeObjectURL(item.previewUrl);
      return current.filter((entry) => entry.id !== id);
    });
  }

  async function saveAll() {
    const missing = pending.find(
      (item) =>
        !item.altText.trim() ||
        (item.rightsBasis !== "venture_owned" && item.rightsNotes.trim().length < 8)
    );
    if (missing) {
      setIsError(true);
      setMessage(
        !missing.altText.trim()
          ? "Every photo needs a short description."
          : "Add who gave permission (or the licence) for photos Venture didn't take."
      );
      return;
    }

    let saved = 0;
    const notes: string[] = [];
    const queue = [...pending];

    for (const [index, item] of queue.entries()) {
      setBusy(`Uploading ${index + 1} of ${queue.length}…`);
      try {
        const original = await uploadOriginal(entityType, entityId, item.file);
        if ("skipped" in original && !notes.length) {
          notes.push(`Full-size original not kept: ${original.skipped}`);
        }
        const display = await preparePhotoForUpload(item.file, { maximumSide: 2560 });
        const body = new FormData();
        body.set("entityType", entityType);
        body.set("entityId", entityId);
        body.set("photo", display);
        body.set("altText", item.altText.trim());
        body.set("caption", "");
        body.set("rightsBasis", item.rightsBasis);
        body.set("rightsNotes", item.rightsNotes.trim());
        body.set("makePrimary", makeCover && index === 0 ? "true" : "false");
        if ("path" in original) {
          body.set("originalPath", original.path);
          body.set("originalWidth", String(item.width ?? ""));
          body.set("originalHeight", String(item.height ?? ""));
          body.set("originalBytes", String(item.file.size));
        }
        const response = await fetch("/api/admin/listing-photos", { method: "POST", body });
        const result = await readJson<{ ok?: boolean }>(response);
        if (!response.ok || !result.ok) {
          throw new Error(result.error || "The upload failed.");
        }
        saved += 1;
        URL.revokeObjectURL(item.previewUrl);
        setPending((current) => current.filter((entry) => entry.id !== item.id));
      } catch (error) {
        notes.push(`${item.file.name}: ${error instanceof Error ? error.message : "failed"}`);
      }
    }

    setBusy("");
    setIsError(saved < queue.length);
    const text =
      `Saved ${saved} of ${queue.length} photo${queue.length === 1 ? "" : "s"}.` +
      (notes.length ? ` ${notes.join(" ")}` : "");
    setMessage(text);
    if (saved > 0) {
      setMakeCover(false);
      await load();
      onChanged?.(text);
      router.refresh();
    }
  }

  async function changePhoto(mediaId: string, action: "cover" | "remove") {
    if (action === "remove" && !window.confirm("Remove this photo from the listing?")) {
      return;
    }
    setBusy(action === "cover" ? "Setting the cover…" : "Removing…");
    try {
      const response = await fetch("/api/admin/listing-photos", {
        method: action === "cover" ? "PATCH" : "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          action === "cover" ? { mediaId } : { mediaId, entityType, entityId }
        )
      });
      const result = await readJson<{ ok?: boolean; message?: string }>(response);
      if (!response.ok || !result.ok) {
        throw new Error(result.error || "That change did not save.");
      }
      setIsError(false);
      const text = action === "cover" ? "Cover photo changed." : "Photo removed.";
      setMessage(text);
      setViewId(null);
      await load();
      onChanged?.(text);
      router.refresh();
    } catch (error) {
      setIsError(true);
      setMessage(error instanceof Error ? error.message : "That change did not save.");
    } finally {
      setBusy("");
    }
  }

  const cover = media.find((item) => item.isPrimary) ?? null;
  const viewed = media.find((item) => item.id === viewId) ?? cover ?? media[0] ?? null;

  return (
    <div
      className={styles.panel}
      onKeyDown={(event) => {
        // The full editor wraps this in its form: Enter must not save the listing.
        if (event.key === "Enter" && event.target instanceof HTMLInputElement) {
          event.preventDefault();
        }
      }}
    >
      <label
        htmlFor={inputId}
        className={dragging ? styles.dropActive : styles.drop}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          void addFiles(event.dataTransfer.files);
        }}
      >
        <strong>Drop photos here or choose files</strong>
        <span>JPEG, PNG, WebP, iPhone HEIC · up to 30 MB each · originals kept</span>
        <input
          id={inputId}
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
          multiple
          onChange={(event) => void addFiles(event.currentTarget.files)}
        />
      </label>

      {pending.length > 0 ? (
        <section className={styles.pending} aria-label="Photos to upload">
          <h4>New photos ({pending.length})</h4>
          <label className={styles.check}>
            <input
              type="checkbox"
              checked={sameOwner}
              onChange={(event) => setSameOwner(event.currentTarget.checked)}
            />
            Use the same owner for every photo in this upload
          </label>
          <label className={styles.check}>
            <input
              type="checkbox"
              checked={makeCover}
              onChange={(event) => setMakeCover(event.currentTarget.checked)}
            />
            Make the first new photo the cover
          </label>
          {pending.map((item, index) => (
            <div key={item.id} className={styles.pendingItem}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.previewUrl} alt="" />
              <div className={styles.pendingFields}>
                <p className={styles.fileMeta}>
                  {index === 0 && makeCover ? <b>Cover · </b> : null}
                  {item.width && item.height ? `${item.width} × ${item.height} · ` : ""}
                  {formatBytes(item.file.size)}
                  <button type="button" onClick={() => removePending(item.id)}>
                    Remove
                  </button>
                </p>
                <label>
                  What is in the photo?
                  <input
                    value={item.altText}
                    maxLength={300}
                    onChange={(event) =>
                      updatePending(item.id, { altText: event.currentTarget.value })
                    }
                  />
                </label>
                {!sameOwner || index === 0 ? (
                  <div className={styles.ownerRow}>
                    <label>
                      Who owns it
                      <select
                        value={item.rightsBasis}
                        onChange={(event) =>
                          updatePending(item.id, {
                            rightsBasis: event.currentTarget.value as RightsBasis
                          })
                        }
                      >
                        {RIGHTS_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      {item.rightsBasis === "venture_owned"
                        ? "Credit (optional)"
                        : "Who gave permission"}
                      <input
                        value={item.rightsNotes}
                        maxLength={1000}
                        onChange={(event) =>
                          updatePending(item.id, { rightsNotes: event.currentTarget.value })
                        }
                      />
                    </label>
                  </div>
                ) : null}
              </div>
            </div>
          ))}
          <p className={styles.note}>
            Visitors get a sized copy (up to 2560 px) so pages stay fast. The full
            original is stored privately.
          </p>
          <button
            type="button"
            className={styles.saveButton}
            disabled={Boolean(busy)}
            onClick={() => void saveAll()}
          >
            {busy || `Save ${pending.length} photo${pending.length === 1 ? "" : "s"}`}
          </button>
        </section>
      ) : null}

      {message ? (
        <p className={isError ? styles.messageError : styles.message} role="status">
          {message}
        </p>
      ) : null}

      {loading ? <p className={styles.note}>Loading photos…</p> : null}

      {viewed ? (
        <section aria-label="Listing photos">
          <div className={styles.preview}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={viewed.publicUrl} alt={viewed.altText} />
            {viewed.isPrimary ? <span className={styles.coverBadge}>Cover</span> : null}
          </div>
          <div className={styles.previewActions}>
            {!viewed.isPrimary ? (
              <button
                type="button"
                disabled={Boolean(busy)}
                onClick={() => void changePhoto(viewed.id, "cover")}
              >
                Make cover
              </button>
            ) : null}
            <button
              type="button"
              disabled={Boolean(busy)}
              onClick={() => void changePhoto(viewed.id, "remove")}
            >
              Remove
            </button>
            <a href={viewed.publicUrl} target="_blank" rel="noreferrer">
              Open
            </a>
          </div>
          <div className={styles.strip}>
            {media.map((item) => (
              <button
                key={item.id}
                type="button"
                className={item.id === viewed.id ? styles.thumbActive : styles.thumb}
                onClick={() => setViewId(item.id)}
                aria-label={`Show ${item.altText}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.publicUrl} alt="" loading="lazy" />
              </button>
            ))}
            <label htmlFor={inputId} className={styles.addTile} aria-label="Add photos">
              +
            </label>
          </div>
        </section>
      ) : !loading && pending.length === 0 ? (
        <p className={styles.note}>No photos yet.</p>
      ) : null}
    </div>
  );
}
