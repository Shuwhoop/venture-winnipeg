"use client";

import {
  FormEvent,
  useId,
  useState
} from "react";
import {
  useRouter
} from "next/navigation";

import type {
  FeaturedListingOption,
  FeaturedOutingView
} from "@/lib/admin/featured-outings";
import {
  MAX_FEATURED_STOPS
} from "@/lib/admin/featured-outing-form";

import styles from "./featured-outing-editor.module.css";

type EditorStop = {
  type: "event" | "place";
  id: string;
  name: string;
  note: string;
};

export function FeaturedOutingEditor({
  outing,
  options
}: {
  outing?: FeaturedOutingView;
  options: FeaturedListingOption[];
}) {
  const router = useRouter();
  const listId = useId();
  const [stops, setStops] = useState<EditorStop[]>(
    () =>
      outing?.stops.map((stop) => ({
        type: stop.type,
        id: stop.id,
        name: stop.name,
        note: stop.note ?? ""
      })) ?? []
  );
  const [pick, setPick] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);

  function addStop() {
    const option = options.find((item) => item.label === pick);

    if (!option) {
      setError(true);
      setMessage("Pick a listing from the suggestions.");
      return;
    }

    if (stops.some((stop) => stop.type === option.type && stop.id === option.id)) {
      setError(true);
      setMessage("That listing is already in this outing.");
      return;
    }

    setStops([...stops, { type: option.type, id: option.id, name: option.label, note: "" }]);
    setPick("");
    setMessage("");
  }

  function move(index: number, offset: number) {
    const next = [...stops];
    const [stop] = next.splice(index, 1);
    next.splice(index + offset, 0, stop);
    setStops(next);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    setError(false);

    const formElement = event.currentTarget;
    const form = new FormData(formElement);

    try {
      const response = await fetch("/api/admin/featured-outings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: outing?.id ?? null,
          title: form.get("title"),
          description: form.get("description"),
          sponsorName: form.get("sponsorName"),
          startsOn: form.get("startsOn"),
          endsOn: form.get("endsOn"),
          status: form.get("status"),
          stops: stops.map((stop) => ({ type: stop.type, id: stop.id, note: stop.note }))
        })
      });
      const result = (await response.json()) as { error?: string; message?: string };

      if (!response.ok) {
        throw new Error(result.error || "The featured outing could not be saved.");
      }

      setMessage(result.message || "Featured outing saved.");

      if (!outing) {
        formElement.reset();
        setStops([]);
      }

      router.refresh();
    } catch (caught) {
      setError(true);
      setMessage(caught instanceof Error ? caught.message : "The featured outing could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <label>
        Title
        <input name="title" required minLength={3} maxLength={120} defaultValue={outing?.title ?? ""} placeholder="Exchange District date night" />
      </label>
      <label>
        Short description
        <textarea name="description" maxLength={600} defaultValue={outing?.description ?? ""} placeholder="Why this outing is worth doing this week." />
      </label>
      <label>
        Sponsor (leave empty if not paid)
        <input name="sponsorName" maxLength={120} defaultValue={outing?.sponsorName ?? ""} placeholder="Company name" />
      </label>
      <div className={styles.row}>
        <label>
          Starts
          <input type="date" name="startsOn" required defaultValue={outing?.startsOn ?? ""} />
        </label>
        <label>
          Ends
          <input type="date" name="endsOn" required defaultValue={outing?.endsOn ?? ""} />
        </label>
        <label>
          Status
          <select name="status" defaultValue={outing?.status ?? "draft"}>
            <option value="draft">Draft (hidden)</option>
            <option value="published">Published</option>
            <option value="archived">Archived (hidden)</option>
          </select>
        </label>
      </div>

      <fieldset className={styles.stops}>
        <legend>Stops, in order</legend>
        {stops.length === 0 ? <p className={styles.hint}>No stops yet.</p> : null}
        <ol>
          {stops.map((stop, index) => (
            <li key={`${stop.type}:${stop.id}`}>
              <div className={styles.stopHead}>
                <strong>{stop.name}</strong>
                <span>
                  <button type="button" onClick={() => move(index, -1)} disabled={index === 0} aria-label="Move up">↑</button>
                  <button type="button" onClick={() => move(index, 1)} disabled={index === stops.length - 1} aria-label="Move down">↓</button>
                  <button type="button" onClick={() => setStops(stops.filter((_, i) => i !== index))}>Remove</button>
                </span>
              </div>
              <input
                value={stop.note}
                maxLength={300}
                placeholder="Optional note (e.g. ask for the patio)"
                onChange={(event) =>
                  setStops(stops.map((item, i) => (i === index ? { ...item, note: event.target.value } : item)))
                }
              />
            </li>
          ))}
        </ol>
        {stops.length < MAX_FEATURED_STOPS ? (
          <div className={styles.add}>
            <input
              list={listId}
              value={pick}
              onChange={(event) => setPick(event.target.value)}
              placeholder="Search published places and upcoming events"
            />
            <datalist id={listId}>
              {options.map((option) => (
                <option key={`${option.type}:${option.id}`} value={option.label} />
              ))}
            </datalist>
            <button type="button" onClick={addStop}>Add stop</button>
          </div>
        ) : null}
      </fieldset>

      <button type="submit" disabled={saving}>
        {saving ? "Saving…" : outing ? "Save changes" : "Create featured outing"}
      </button>
      {message ? (
        <p className={`${styles.message} ${error ? styles.error : styles.success}`}>{message}</p>
      ) : null}
    </form>
  );
}
