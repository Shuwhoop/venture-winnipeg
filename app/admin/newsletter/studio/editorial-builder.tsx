"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  checkNewsletterIssue,
  emptyNewsletterEditorialItem,
  groupStoriesBySection,
  newsletterEditorialSectionLabels,
  newsletterEditorialSections,
  newsletterEditorialSectionTips,
  storyFromListing,
  wordCount,
  type NewsletterEditorialIssue,
  type NewsletterEditorialItem,
  type NewsletterListingOption
} from "@/lib/newsletter/editorial-draft";
import { NewsletterDraftVault } from "./draft-vault";
import styles from "./editorial-builder.module.css";

type ApiResult = {
  ok?: boolean;
  error?: string;
  message?: string;
  issue?: NewsletterEditorialIssue | null;
  issueId?: string;
  url?: string;
  listings?: NewsletterListingOption[];
};

type Notice = { tone: "success" | "error"; text: string };

async function readJson(response: Response): Promise<ApiResult> {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.error || "Venture could not complete that action.");
  return data as ApiResult;
}

function newKey(): string {
  return `new-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function winnipegToday(): string {
  return new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function niceDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return value;
  return new Intl.DateTimeFormat("en-CA", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" })
    .format(new Date(Date.UTC(year, month - 1, day)));
}

function niceTime(value: string): string {
  const [hour, minute] = value.split(":").map(Number);
  if (!Number.isFinite(hour)) return value;
  return `${hour % 12 || 12}${minute ? `:${String(minute).padStart(2, "0")}` : ""} ${hour >= 12 ? "PM" : "AM"}`;
}

function summary(item: NewsletterEditorialItem): string {
  const bits: string[] = [];
  if (item.eventDate) bits.push(niceDate(item.eventDate));
  if (item.startTime) bits.push(item.endTime ? `${niceTime(item.startTime)}–${niceTime(item.endTime)}` : niceTime(item.startTime));
  if (item.venueName) bits.push(item.venueName);
  return bits.join(" · ");
}

function listingWhen(listing: NewsletterListingOption): string {
  if (listing.kind === "place") return listing.neighbourhood || "Place";
  if (!listing.startAt) return "Event";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Winnipeg",
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(listing.startAt));
}

const blankIssue: NewsletterEditorialIssue = {
  title: "The Weekend Drop",
  subject: "Winnipeg this weekend",
  preheader: "",
  intro: "",
  closingNote: "",
  items: []
};

export function NewsletterEditorialBuilder() {
  const [issue, setIssue] = useState<NewsletterEditorialIssue | null>(null);
  const [savedSnapshot, setSavedSnapshot] = useState("");
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [busy, setBusy] = useState<"load" | "save" | `upload-${number}` | "">("load");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [loadError, setLoadError] = useState("");
  const [view, setView] = useState<"write" | "preview">("write");
  const [previewSize, setPreviewSize] = useState<"desktop" | "phone">("desktop");
  const checkRef = useRef<HTMLDivElement | null>(null);

  const [previewHtml, setPreviewHtml] = useState("");
  const [previewState, setPreviewState] = useState<"idle" | "updating" | "error">("idle");

  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQuery, setPickerQuery] = useState("");
  const [pickerResults, setPickerResults] = useState<NewsletterListingOption[]>([]);
  const [pickerState, setPickerState] = useState<"idle" | "loading" | "error">("idle");

  const storyRefs = useRef(new Map<string, HTMLElement>());

  const load = useCallback(async () => {
    setBusy("load");
    setLoadError("");
    try {
      const result = await readJson(await fetch("/api/admin/newsletter/editorial", { cache: "no-store" }));
      const loaded = result.issue || blankIssue;
      const withKeys = { ...loaded, items: loaded.items.map((item) => ({ ...item, id: item.id || newKey() })) };
      setIssue(withKeys);
      setSavedSnapshot(result.issue ? JSON.stringify(withKeys) : "");
      setOpenKey(null);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Could not load the issue.");
    } finally {
      setBusy("");
    }
  }, []);

  useEffect(() => {
    // Loading the saved draft on first view is the point of this effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const snapshot = useMemo(() => (issue ? JSON.stringify(issue) : ""), [issue]);
  const dirty = Boolean(issue) && snapshot !== savedSnapshot;
  const storyCount = issue?.items.filter((item) => item.title.trim()).length || 0;
  const checks = useMemo(() => (issue ? checkNewsletterIssue(issue, winnipegToday()) : []), [issue]);
  const fixes = checks.filter((check) => check.level === "fix");
  const tips = checks.filter((check) => check.level === "tip");

  // Warn before leaving with unsaved work.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // Live preview: re-render the real email a moment after typing stops.
  useEffect(() => {
    if (!snapshot) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setPreviewState("updating");
      try {
        const response = await fetch("/api/admin/newsletter/issues/preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ issue: JSON.parse(snapshot) }),
          signal: controller.signal
        });
        const html = await response.text();
        if (!response.ok) throw new Error("preview failed");
        setPreviewHtml(html);
        setPreviewState("idle");
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error("Newsletter live preview failed", error);
          setPreviewState("error");
        }
      }
    }, 700);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [snapshot]);

  function updateIssue<K extends keyof NewsletterEditorialIssue>(key: K, value: NewsletterEditorialIssue[K]) {
    setIssue((current) => current ? { ...current, [key]: value } : current);
  }

  function updateItem(index: number, patch: Partial<NewsletterEditorialItem>) {
    setIssue((current) => current ? {
      ...current,
      items: current.items.map((item, i) => i === index ? { ...item, ...patch } : item)
    } : current);
  }

  function insertStory(item: NewsletterEditorialItem, open = true) {
    const key = newKey();
    setIssue((current) => current ? { ...current, items: [...current.items, { ...item, id: key }] } : current);
    if (open) setOpenKey(key);
    window.setTimeout(() => storyRefs.current.get(key)?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
  }

  function addStory() {
    insertStory(emptyNewsletterEditorialItem((issue?.items.length || 0) * 10 + 10));
  }

  // Adds a blank story at the end of one section, so it lands under that heading.
  function addToSection(section: NewsletterEditorialItem["section"]) {
    if (!issue) return;
    const key = newKey();
    const last = issue.items.map((item) => item.section).lastIndexOf(section);
    const item = { ...emptyNewsletterEditorialItem(), section, id: key };
    setIssue((current) => {
      if (!current) return current;
      const items = [...current.items];
      items.splice(last < 0 ? items.length : last + 1, 0, item);
      return { ...current, items };
    });
    setOpenKey(key);
    window.setTimeout(() => storyRefs.current.get(key)?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
  }

  function duplicateStory(index: number) {
    const item = issue?.items[index];
    if (!item) return;
    const key = newKey();
    setIssue((current) => {
      if (!current) return current;
      const items = [...current.items];
      items.splice(index + 1, 0, { ...item, id: key, title: `${item.title} (copy)` });
      return { ...current, items };
    });
    setOpenKey(key);
  }

  function removeStory(index: number) {
    const item = issue?.items[index];
    if (!item) return;
    const hasWork = item.title.trim() || item.description.trim();
    if (hasWork && !window.confirm(`Remove “${item.title.trim() || "this story"}” from the issue?`)) return;
    setIssue((current) => current ? { ...current, items: current.items.filter((_, i) => i !== index) } : current);
  }

  function moveStory(index: number, direction: -1 | 1) {
    setIssue((current) => {
      if (!current) return current;
      const target = index + direction;
      if (target < 0 || target >= current.items.length) return current;
      const items = [...current.items];
      [items[index], items[target]] = [items[target], items[index]];
      return { ...current, items };
    });
  }

  function groupSections() {
    setIssue((current) => current ? { ...current, items: groupStoriesBySection(current.items) } : current);
  }

  function openStory(index: number) {
    const key = issue?.items[index]?.id;
    if (!key) return;
    setView("write");
    setOpenKey(key);
    window.setTimeout(() => storyRefs.current.get(key)?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
  }

  const saveIssue = useCallback(async () => {
    if (!issue || busy) return;
    setBusy("save"); setNotice(null);
    try {
      const result = await readJson(await fetch("/api/admin/newsletter/editorial", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ issue })
      }));
      const saved = { ...issue, id: result.issueId || issue.id };
      setIssue(saved);
      setSavedSnapshot(JSON.stringify(saved));
      setNotice({ tone: "success", text: result.message || "Issue saved." });
    } catch (error) {
      setNotice({ tone: "error", text: error instanceof Error ? error.message : "Could not save the issue." });
    } finally { setBusy(""); }
  }, [issue, busy]);

  // Ctrl+S / Cmd+S saves.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void saveIssue();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [saveIssue]);

  async function uploadImage(index: number, file: File | null) {
    if (!file) return;
    setBusy(`upload-${index}`); setNotice(null);
    try {
      const body = new FormData(); body.append("file", file);
      const result = await readJson(await fetch("/api/admin/newsletter/images", { method: "POST", body }));
      if (result.url) updateItem(index, { imageUrl: result.url });
      setNotice({ tone: "success", text: "Photo added to the story." });
    } catch (error) {
      setNotice({ tone: "error", text: error instanceof Error ? error.message : "Could not upload the photo." });
    } finally { setBusy(""); }
  }

  const searchListings = useCallback(async (query: string) => {
    setPickerState("loading");
    try {
      const result = await readJson(await fetch(`/api/admin/newsletter/listings?q=${encodeURIComponent(query)}`, { cache: "no-store" }));
      setPickerResults(result.listings || []);
      setPickerState("idle");
    } catch {
      setPickerState("error");
    }
  }, []);

  useEffect(() => {
    if (!pickerOpen) return;
    const timer = window.setTimeout(() => { void searchListings(pickerQuery.trim()); }, 300);
    return () => window.clearTimeout(timer);
  }, [pickerOpen, pickerQuery, searchListings]);

  function addFromListing(listing: NewsletterListingOption) {
    insertStory(storyFromListing(listing, (issue?.items.length || 0) * 10 + 10), false);
    setNotice({ tone: "success", text: `Added “${listing.title}”. Rewrite the blurb in Venture's voice before sending.` });
  }

  if (!issue) {
    return <section className={styles.builder}>
      {loadError ? <div className={`${styles.notice} ${styles.error}`} role="alert">
        {loadError} <button className={styles.smallBtn} onClick={() => void load()} type="button">Try again</button>
      </div> : <p className={styles.muted}>Loading the current issue…</p>}
    </section>;
  }

  const addedSlugs = new Set(issue.items.map((item) => item.url));

  return <section className={styles.builder} aria-label="Thursday Venture editor">
    <div className={styles.toolbar}>
      <div className={styles.status}>
        <span className={dirty ? styles.dotDirty : styles.dotSaved} aria-hidden="true" />
        <strong>{busy === "save" ? "Saving…" : dirty ? "Unsaved changes" : "All changes saved"}</strong>
        <button className={fixes.length ? styles.statusFix : styles.statusOk} onClick={() => checkRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })} type="button">
          {storyCount} {storyCount === 1 ? "story" : "stories"} · {fixes.length ? `${fixes.length} to fix` : `${tips.length} tip${tips.length === 1 ? "" : "s"}`}
        </button>
      </div>
      <div className={styles.viewSwitch} role="tablist" aria-label="Editor view">
        <button aria-selected={view === "write"} className={view === "write" ? styles.viewOn : ""} onClick={() => setView("write")} role="tab" type="button">Write</button>
        <button aria-selected={view === "preview"} className={view === "preview" ? styles.viewOn : ""} onClick={() => setView("preview")} role="tab" type="button">Preview</button>
      </div>
      <div className={styles.toolbarActions}>
        <button className={styles.save} disabled={busy !== "" || !dirty} onClick={() => void saveIssue()} title="Ctrl+S" type="button">{busy === "save" ? "Saving…" : dirty ? "Save" : "Saved ✓"}</button>
        <NewsletterDraftVault unsaved={dirty} />
      </div>
    </div>

    {notice ? <div className={`${styles.notice} ${styles[notice.tone]}`} role="status">{notice.text}</div> : null}

    <div className={styles.workspace} data-view={view}>
      <div className={styles.editorColumn}>
        <div className={styles.card}>
          <div className={styles.cardIntro}><span className={styles.eyebrow}>Page 1 · the cover</span><h3>Open strong</h3></div>
          <div className={styles.two}>
            <label className={styles.field}><span>Issue title</span><input placeholder="The Weekend Drop" value={issue.title} onChange={(e) => updateIssue("title", e.target.value)} /><small>Shown at the top of the email and on the public archive.</small></label>
            <label className={styles.field}><span>Email subject</span><input maxLength={140} placeholder="Winnipeg this weekend: …" value={issue.subject} onChange={(e) => updateIssue("subject", e.target.value)} /><small className={issue.subject.length > 60 ? styles.warnText : ""}>{issue.subject.length}/60 shows on most phones</small></label>
          </div>
          <label className={styles.field}><span>Inbox preview line</span><input maxLength={500} placeholder="Three free things, one big show and where to eat after." value={issue.preheader} onChange={(e) => updateIssue("preheader", e.target.value)} /><small>The grey text next to the subject in the inbox.</small></label>
          <label className={styles.field}><span>Opening</span><textarea rows={4} placeholder="What does this week in Winnipeg feel like? Weather, mood, the big thing everyone's talking about. Two or three sentences." value={issue.intro} onChange={(e) => updateIssue("intro", e.target.value)} /><small>{wordCount(issue.intro)} words · leave a blank line to start a new paragraph</small></label>
        </div>

        <div className={styles.card}>
          <div className={styles.storyTop}>
            <div className={styles.cardIntro}><span className={styles.eyebrow}>Page 2 · the picks</span><h3>{storyCount} {storyCount === 1 ? "story" : "stories"} in this issue</h3></div>
            <div className={styles.storyButtons}>
              <button className={styles.add} onClick={() => setPickerOpen((open) => !open)} type="button">{pickerOpen ? "Close search" : "+ Pull from Venture"}</button>
              <button className={styles.add} onClick={addStory} type="button">+ Write one</button>
            </div>
          </div>

          {pickerOpen ? <div className={styles.picker}>
            <label className={styles.field}><span>Find an event or place on Venture</span><input autoFocus placeholder="Search by name, or leave empty for the next two weeks of events" value={pickerQuery} onChange={(e) => setPickerQuery(e.target.value)} /></label>
            <small className={styles.muted}>Real dates, times, venue, link and photo are filled in for you. Then write why it’s worth going.</small>
            {pickerState === "loading" ? <p className={styles.muted}>Searching…</p> : null}
            {pickerState === "error" ? <p className={styles.warnText}>Search didn’t work. Try again in a moment.</p> : null}
            {pickerState === "idle" && !pickerResults.length ? <p className={styles.muted}>Nothing found.</p> : null}
            <ul className={styles.results}>
              {pickerResults.map((listing) => {
                const added = addedSlugs.has(`/listings/${listing.slug}`);
                return <li key={`${listing.kind}-${listing.slug}`}>
                  <div><strong>{listing.title}</strong><small>{listing.kind === "event" ? "Event" : "Place"} · {listingWhen(listing)}{listing.venueName ? ` · ${listing.venueName}` : ""}</small></div>
                  <button className={styles.smallBtn} disabled={added} onClick={() => addFromListing(listing)} type="button">{added ? "Added" : "Add"}</button>
                </li>;
              })}
            </ul>
          </div> : null}

          <div className={styles.stories}>
            {issue.items.map((item, index) => {
              const key = item.id || `story-${index}`;
              const open = openKey === key;
              const storyChecks = checks.filter((check) => check.story === index);
              const words = wordCount(item.description);
              const startsSection = index === 0 || issue.items[index - 1].section !== item.section;
              const story = <article className={styles.story} key={key} ref={(node) => { if (node) storyRefs.current.set(key, node); else storyRefs.current.delete(key); }}>
                <div className={styles.storyHead}>
                  <button className={styles.storyOpen} onClick={() => setOpenKey(open ? null : key)} type="button" aria-expanded={open}>
                    {item.imageUrl ? <img className={styles.thumb} src={item.imageUrl} alt="" /> : <span className={`${styles.thumb} ${styles.placeholder}`}>{String(index + 1).padStart(2, "0")}</span>}
                    <span className={styles.storyTitle}>
                      <strong>{item.title || "Untitled story"}</strong>
                      <small>{summary(item) || "No date or place"} · {words} words{storyChecks.some((check) => check.level === "fix") ? " · needs a fix" : ""}</small>
                      {!open && item.description.trim() ? <span className={styles.snippet}>{item.description.trim()}</span> : null}
                    </span>
                  </button>
                  <div className={styles.storyActions}>
                    <button aria-label="Move up" className={styles.smallBtn} disabled={index === 0} onClick={() => moveStory(index, -1)} type="button">↑</button>
                    <button aria-label="Move down" className={styles.smallBtn} disabled={index === issue.items.length - 1} onClick={() => moveStory(index, 1)} type="button">↓</button>
                  </div>
                </div>
                {open ? <div className={styles.details}>
                  <label className={styles.field}><span>Section</span><select value={item.section} onChange={(e) => updateItem(index, { section: e.target.value as NewsletterEditorialItem["section"] })}>{newsletterEditorialSections.map((value) => <option key={value} value={value}>{newsletterEditorialSectionLabels[value]}</option>)}</select><small>{newsletterEditorialSectionTips[item.section]}</small></label>
                  <label className={styles.field}><span>Headline</span><input placeholder="Make it specific: “Free skating and bannock at The Forks”" value={item.title} onChange={(e) => updateItem(index, { title: e.target.value })} /></label>
                  <label className={styles.field}><span>Write-up</span><textarea rows={6} placeholder={"What is it, in one line.\n\nWhy it's worth going: the detail only someone who's been would know.\n\nGood to know: cost, tickets, parking, bring mitts."} value={item.description} onChange={(e) => updateItem(index, { description: e.target.value })} /><small className={words > 130 ? styles.warnText : ""}>{words} words · 40–90 reads best · blank line = new paragraph</small></label>
                  <fieldset className={styles.group}>
                    <legend>When and where · optional</legend>
                    <div className={styles.triples}>
                      <label className={styles.field}><span>Date</span><input type="date" value={item.eventDate} onChange={(e) => updateItem(index, { eventDate: e.target.value })} /></label>
                      <label className={styles.field}><span>Starts</span><input type="time" value={item.startTime} onChange={(e) => updateItem(index, { startTime: e.target.value })} /></label>
                      <label className={styles.field}><span>Ends</span><input type="time" value={item.endTime} onChange={(e) => updateItem(index, { endTime: e.target.value })} /></label>
                    </div>
                    <label className={styles.field}><span>Venue or area</span><input placeholder="The Forks, Club Regent, Exchange District…" value={item.venueName} onChange={(e) => updateItem(index, { venueName: e.target.value })} /></label>
                  </fieldset>
                  <fieldset className={styles.group}>
                    <legend>Link and photo · optional</legend>
                    <label className={styles.field}><span>Link</span><input placeholder="https://… or /listings/…" value={item.url} onChange={(e) => updateItem(index, { url: e.target.value })} /><small>Tickets or the official page. Venture listings start with /listings/.</small></label>
                    <div className={styles.photoRow}>
                      <label className={styles.field}><span>Photo link</span><input placeholder="https://… or upload" value={item.imageUrl} onChange={(e) => updateItem(index, { imageUrl: e.target.value })} /></label>
                      <label className={styles.upload}>{busy === `upload-${index}` ? "Uploading…" : "Upload photo"}<input accept="image/jpeg,image/png,image/gif,image/webp" disabled={busy !== ""} onChange={(e) => uploadImage(index, e.target.files?.[0] || null)} type="file" /></label>
                      {item.imageUrl ? <button className={styles.smallBtn} onClick={() => updateItem(index, { imageUrl: "" })} type="button">Remove photo</button> : null}
                    </div>
                    <small className={styles.muted}>Only use photos you’re allowed to: your own, the venue’s press photos, or ones with permission.</small>
                  </fieldset>
                  <label className={styles.field}><span>Private note · never sent</span><textarea rows={2} placeholder="Checked on the venue site Dec 12. Weather risk." value={item.editorNote} onChange={(e) => updateItem(index, { editorNote: e.target.value })} /></label>
                  {storyChecks.length ? <ul className={styles.storyChecks}>{storyChecks.map((check) => <li className={check.level === "fix" ? styles.fix : styles.tip} key={check.text}>{check.text}</li>)}</ul> : null}
                  <div className={styles.storyFooter}>
                    <button className={styles.smallBtn} onClick={() => duplicateStory(index)} type="button">Duplicate</button>
                    <button className={`${styles.smallBtn} ${styles.danger}`} onClick={() => removeStory(index)} type="button">Remove story</button>
                    <button className={styles.smallBtn} onClick={() => setOpenKey(null)} type="button">Done</button>
                  </div>
                </div> : null}
              </article>;
              if (!startsSection) return story;
              return <div className={styles.sectionBlock} key={`section-${key}`}>
                <div className={styles.sectionHead}>
                  <div><strong>{newsletterEditorialSectionLabels[item.section]}</strong><small>{newsletterEditorialSectionTips[item.section]}</small></div>
                  <button className={styles.smallBtn} onClick={() => addToSection(item.section)} type="button">+ Add here</button>
                </div>
                {story}
              </div>;
            })}
          </div>

          {!issue.items.length ? <p className={styles.muted}>No stories yet. Add one from Venture to start with real details, or write your own. A headline is all you need to begin.</p> : null}
        </div>

        <div className={styles.card}>
          <div className={styles.cardIntro}><span className={styles.eyebrow}>Page 3 · sign-off</span><h3>Say goodbye</h3></div>
          <label className={styles.field}><span>A note from Venture</span><textarea rows={3} placeholder="A thank-you, a question for readers, or what's coming next week." value={issue.closingNote} onChange={(e) => updateIssue("closingNote", e.target.value)} /></label>
        </div>

        <div className={styles.card} ref={checkRef}>
          <div className={styles.storyTop}>
            <div className={styles.cardIntro}><span className={styles.eyebrow}>Last look · proofread</span><h3>{fixes.length ? `${fixes.length} thing${fixes.length === 1 ? "" : "s"} to fix` : "Clean copy"}</h3></div>
            <button className={styles.add} onClick={groupSections} type="button">Group by section</button>
          </div>
          {checks.length ? <ul className={styles.checklist}>
            {[...fixes, ...tips].map((check) => <li className={check.level === "fix" ? styles.fix : styles.tip} key={check.text}>
              <span>{check.level === "fix" ? "Fix" : "Tip"}</span>
              {check.story !== undefined ? <button onClick={() => openStory(check.story as number)} type="button">{check.text}</button> : <p>{check.text}</p>}
            </li>)}
          </ul> : <p className={styles.muted}>Looks good. Read the preview top to bottom once, then send yourself a test.</p>}
          <p className={styles.muted}>When it’s ready: <strong>Save</strong>, <strong>Send me a test</strong> and read it on your phone, then <strong>Create Resend draft</strong> (top bar). Nothing reaches subscribers until you send it from Resend.</p>
        </div>
      </div>

      <aside className={styles.previewColumn} aria-label="Live email preview">
        <div className={styles.previewHead}>
          <div><strong>The proof</strong><small>{previewState === "updating" ? "Updating…" : previewState === "error" ? "Preview didn’t update" : "Exactly what readers get"}</small></div>
          <div className={styles.sizeSwitch} role="group" aria-label="Preview size">
            <button aria-pressed={previewSize === "desktop"} className={previewSize === "desktop" ? styles.viewOn : ""} onClick={() => setPreviewSize("desktop")} type="button">Desktop</button>
            <button aria-pressed={previewSize === "phone"} className={previewSize === "phone" ? styles.viewOn : ""} onClick={() => setPreviewSize("phone")} type="button">Phone</button>
          </div>
        </div>
        <div className={styles.inboxLine}>
          <strong>{issue.subject || "No subject yet"}</strong>
          <span>{issue.preheader || issue.intro || "Add an inbox preview line"}</span>
        </div>
        {previewHtml
          ? <iframe className={`${styles.previewFrame} ${previewSize === "phone" ? styles.phoneFrame : ""}`} sandbox="allow-popups allow-popups-to-escape-sandbox" srcDoc={previewHtml} title="Email preview" />
          : <p className={styles.muted}>The preview appears here as you write.</p>}
      </aside>
    </div>
  </section>;
}
