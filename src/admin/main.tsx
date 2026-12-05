import { prepareWebsiteDrafts, raysStory } from "../content/portfolio-drafts";
import { homepageFor, homepageFieldGroups, type HomepageContent } from "../content/homepage";
import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import {
  login,
  logout,
  getUser,
  handleAuthCallback,
  acceptInvite,
  updateUser,
  requestPasswordRecovery,
} from "@netlify/identity";
import type {
  Project,
  ProjectImage,
  SiteContent,
  Inquiry,
  MailSettings,
} from "../content/model";
import type {
  BackupManifest,
  BackupPayload,
  RestorePreview,
} from "../content/backup";
import type { AnalyticsSummary } from "../content/analytics";
import "./style.css";
import { invitationFragment } from "./invitation";
async function api(path: string, method = "GET", data?: unknown) {
  const response = await fetch("/api/admin/" + path, {
    method,
    credentials: "same-origin",
    headers: data instanceof File ? {} : { "Content-Type": "application/json" },
    body:
      data instanceof File
        ? data
        : data === undefined
          ? undefined
          : JSON.stringify(data),
  });
  const raw = await response.text();
  let result;
  try {
    result = JSON.parse(raw);
  } catch {
    result = { message: raw };
  }
  if (!response.ok) throw new Error(result.message || "The request failed.");
  return result;
}
async function rawApi(path: string, method = "GET", body?: BodyInit) {
  const response = await fetch("/api/admin/" + path, {
    method,
    credentials: "same-origin",
    body,
  });
  if (!response.ok) {
    const raw = await response.text();
    try {
      throw new Error(JSON.parse(raw).message || "The request failed.");
    } catch (error) {
      if (error instanceof SyntaxError)
        throw new Error(raw || "The request failed.");
      throw error;
    }
  }
  return response;
}
function jsonFile(value: unknown) {
  return strToU8(JSON.stringify(value, null, 2));
}
function archiveJson(files: Record<string, Uint8Array>, name: string) {
  const value = files[name];
  if (!value) throw new Error(`The backup is missing ${name}.`);
  try {
    return JSON.parse(strFromU8(value));
  } catch {
    throw new Error(`${name} is not valid JSON.`);
  }
}
const blankImage = (): ProjectImage => ({
  src: "",
  alt: "",
  caption: "",
  width: 1,
  height: 1,
});
const blankProject = (): Project => ({
  id: "project-" + crypto.randomUUID(),
  slug: "project-" + Date.now(),
  title: "New project",
  tagline: "",
  summary: "",
  business: "",
  location: "",
  category: "Custom business website",
  website: "",
  status: "draft",
  order: 10,
  cover: blankImage(),
  gallery: [],
  needTitle: "The need",
  need: "",
  buildTitle: "What we built",
  build: "",
  experienceTitle: "The experience",
  experience: "",
  delivered: [],
});
type MailForm = MailSettings & {
  passwordConfigured: boolean;
  etag: string;
  encryptionReady?: boolean;
};
function Field({
  label,
  value,
  onChange,
  multiline = false,
  type = "text",
  required = false,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  multiline?: boolean;
  type?: string;
  required?: boolean;
  disabled?: boolean;
}) {
  return (
    <label>
      {label}
      {multiline ? (
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={4}
          required={required}
        />
      ) : (
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required={required}
          disabled={disabled}
        />
      )}
    </label>
  );
}
function ImageEditor({
  value,
  onChange,
  run,
  showCaption = true,
}: {
  showCaption?: boolean;
  value: ProjectImage;
  onChange: (v: ProjectImage) => void;
  run: (fn: () => Promise<void>) => void;
}) {
  return (
    <div className="image-editor">
      {value.src && (
        <img src={value.src} alt={value.alt || "Project preview"} />
      )}
      <label>
        Upload image · JPG, PNG, WebP · up to 2 MB
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            run(async () => {
              if (file.size > 2000000)
                throw new Error("Choose an image smaller than 2 MB.");
              const bitmap = await createImageBitmap(file);
              const size = { width: bitmap.width, height: bitmap.height };
              bitmap.close();
              if (size.width > 16000 || size.height > 16000)
                throw new Error("Image dimensions are too large.");
              const result = await api("upload", "POST", file);
              onChange({ ...value, ...size, src: result.src });
            });
            e.target.value = "";
          }}
        />
      </label>
      <Field
        label="Image description (for accessibility)"
        value={value.alt}
        onChange={(alt) => onChange({ ...value, alt })}
      />
      {showCaption && <Field
        label="Caption (optional)"
        multiline
        value={value.caption}
        onChange={(caption) => onChange({ ...value, caption })}
      />}
    </div>
  );
}
function Admin() {
  const [signedIn, setSignedIn] = useState(false),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [invite, setInvite] = useState(""),
    [invitationLink, setInvitationLink] = useState(""),
    [recovery, setRecovery] = useState(false);
  const [content, setContent] = useState<SiteContent | null>(null),
    [etag, setEtag] = useState(""),
    [preview, setPreview] = useState(false),
    [dirty, setDirty] = useState(false),
    [mailDirty, setMailDirty] = useState(false),
    [mail, setMail] = useState<MailForm | null>(null),
    [inbox, setInbox] = useState<Inquiry[]>([]),
    [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null),
    [analyticsDays, setAnalyticsDays] = useState<7 | 30 | 90>(30),
    [restore, setRestore] = useState<{
      files: Record<string, Uint8Array>;
      payload: BackupPayload;
      preview: RestorePreview;
    } | null>(null),
    [restoreConfirmation, setRestoreConfirmation] = useState(""),
    [restoreInputKey, setRestoreInputKey] = useState(0),
    [tab, setTab] = useState("homepage"),
    [selected, setSelected] = useState(""),
    [savedIds, setSavedIds] = useState<string[]>([]);
  async function load() {
    const data = await api("content");
    setContent({ ...data.content, homepage: structuredClone(homepageFor(data.content)) });
    setEtag(data.etag);
    setPreview(data.preview);
    setSavedIds(data.content.projects.map((p: Project) => p.id));
    setDirty(false);
    setMail(await api("mail"));
    setMailDirty(false);
    setSignedIn(true);
  }
  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    try {
      await fn();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }
  async function loadAnalytics(days = analyticsDays) {
    setAnalytics(await api(`analytics?days=${days}`));
  }
  async function finishCallback() {
    const callback = await handleAuthCallback();
    if (callback?.type === "invite") {
      setSignedIn(false);
      setInvite(callback.token ?? "");
      setRecovery(false);
      return;
    }
    if (callback?.type === "recovery") {
      setSignedIn(false);
      setRecovery(true);
      setInvite("");
      return;
    }
    if (await getUser()) await load();
  }
  useEffect(() => {
    void run(async () => {
      try {
        await finishCallback();
      } finally {
        setLoading(false);
      }
    });
  }, []);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty || mailDirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, mailDirty]);
  function edit(next: SiteContent) {
    setContent(next);
    setDirty(true);
  }
  async function saveContent() {
    if (!content) return;
    const result = await api("content", "PUT", { content, etag });
    setContent(result.content);
    setEtag(result.etag);
    setSavedIds(result.content.projects.map((p: Project) => p.id));
    setDirty(false);
    const savedProject = result.content.projects.find(
      (p: Project) => p.id === selected,
    );
    setMessage(
      tab === "homepage"
        ? `Homepage saved. Open View website to see your changes on this ${preview ? "preview" : "live"} site.`
        : savedProject?.status === "draft"
        ? `Saved “${savedProject.title}” as a draft. Choose Published and save when it is ready to appear in Our work.`
        : `Saved. Published projects are visible on the ${preview ? "preview" : "live"} Our work page.`,
    );
  }
  async function downloadBackup() {
    if (dirty || mailDirty)
      throw new Error("Save or reload your changes before creating a backup.");
    const payload = (await api("backup")) as BackupPayload;
    const files: Record<string, Uint8Array> = {
      "manifest.json": jsonFile(payload.manifest),
      [payload.manifest.files.content]: jsonFile(payload.content),
      [payload.manifest.files.mail]: jsonFile(payload.mail),
      [payload.manifest.files.inquiries]: jsonFile(payload.inquiries),
    };
    for (const media of payload.manifest.media) {
      const response = await rawApi("backup-media/" + media.id);
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (bytes.length !== media.size)
        throw new Error("A backup image changed during download. Try again.");
      files[media.file] = bytes;
    }
    const archive = zipSync(files, { level: 1 });
    const blob = new Blob([new Uint8Array(archive).buffer], {
      type: "application/zip",
    });
    const link = document.createElement("a");
    const stamp = payload.manifest.createdAt
      .replace(/\.\d{3}Z$/, "Z")
      .replace(/:/g, "-");
    link.href = URL.createObjectURL(blob);
    link.download = `sixteen-oaks-backup-${stamp}.zip`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 0);
    setMessage(
      `Backup downloaded: ${payload.manifest.counts.projects} projects, ${payload.manifest.counts.inquiries} inquiries, and ${payload.manifest.counts.media} images.`,
    );
  }
  async function prepareRestore(file: File) {
    if (dirty || mailDirty)
      throw new Error("Save or reload your changes before reviewing a restore.");
    if (file.size > 250000000)
      throw new Error("Choose a backup smaller than 250 MB.");
    let files: Record<string, Uint8Array>;
    try {
      files = unzipSync(new Uint8Array(await file.arrayBuffer()));
    } catch {
      throw new Error("Choose a valid Sixteen Oaks ZIP backup.");
    }
    const manifest = archiveJson(files, "manifest.json") as BackupManifest;
    const payload: BackupPayload = {
      manifest,
      content: archiveJson(files, "content.json"),
      mail: archiveJson(files, "mail.json"),
      inquiries: archiveJson(files, "inquiries.json"),
    };
    if (Array.isArray(manifest.media)) {
      for (const media of manifest.media)
        if (!files[media.file])
          throw new Error(`The backup is missing ${media.file}.`);
    }
    const preview = (await api(
      "restore-preview",
      "POST",
      payload,
    )) as RestorePreview;
    setRestore({ files, payload, preview });
    setRestoreConfirmation("");
    setMessage(
      `Backup validated. Review the ${preview.environment} restore summary before continuing.`,
    );
  }
  async function restoreBackup() {
    if (!restore) return;
    for (const media of restore.payload.manifest.media) {
      const bytes = restore.files[media.file];
      if (!bytes) throw new Error(`The backup is missing ${media.file}.`);
      await rawApi(
        `restore-media/${media.id}?session=${encodeURIComponent(restore.preview.session)}`,
        "POST",
        new Uint8Array(bytes).buffer,
      );
    }
    const result = await api("restore-commit", "POST", {
      session: restore.preview.session,
      confirmation: restoreConfirmation,
    });
    setRestore(null);
    setRestoreConfirmation("");
    setRestoreInputKey((value) => value + 1);
    await load();
    setTab("backup");
    setMessage(
      `Restore complete: ${result.restored.projects} projects, ${result.restored.inquiries} inquiries, and ${result.restored.media} images.`,
    );
  }
  const project = content?.projects.find((p) => p.id === selected);
  function patchProject(patch: Partial<Project>) {
    if (!content || !project) return;
    const next = { ...project, ...patch };
    const settings = { ...content.settings };
    if (next.status === "draft" && settings.featuredProjectId === next.id)
      settings.featuredProjectId = "";
    edit({
      ...content,
      settings,
      projects: content.projects.map((p) => (p.id === next.id ? next : p)),
    });
  }
  const homepage = content ? homepageFor(content) : null;
  const analyticsMaxViews = Math.max(
    1,
    ...(analytics?.daily.map((day) => day.pageViews) ?? []),
  );
  function patchHomepage(patch: Partial<HomepageContent>) {
    if (content && homepage) edit({ ...content, homepage: { ...homepage, ...patch } });
  }
  function mailPatch(patch: Partial<MailForm>) {
    if (mail) {
      setMail({ ...mail, ...patch });
      setMailDirty(true);
    }
  }
  const saveControls = (
    <div className="save-bar">
      <span>
        {dirty
          ? "Unsaved website changes"
          : mailDirty
            ? "Unsaved email connection"
            : "All website changes saved"}
      </span>
      <button
        disabled={busy || !dirty}
        className="primary"
        onClick={() => void run(saveContent)}
      >
        Save website changes
      </button>
      <button
        disabled={busy}
        onClick={() => {
          if (
            (dirty || mailDirty) &&
            !confirm("Discard unsaved changes and reload?")
          )
            return;
          void run(async () => {
            await load();
            setMessage("Loaded the latest saved settings.");
          });
        }}
      >
        Reload saved settings
      </button>
    </div>
  );
  return (
    <>
      <header>
        <a href="/" className="brand">
          Sixteen Oaks <small>Website admin</small>
        </a>
        {signedIn && (
          <button
            disabled={busy}
            onClick={() => {
              if (
                (dirty || mailDirty) &&
                !confirm("Discard unsaved changes and sign out?")
              )
                return;
              void run(async () => {
                await logout();
                setSignedIn(false);
                setContent(null);
                setMail(null);
                setInbox([]);
                setDirty(false);
                setMailDirty(false);
              });
            }}
          >
            Sign out
          </button>
        )}
      </header>
      <main>
        <div className="notice" role="status" aria-live="polite">
          {busy ? "Working…" : message}
        </div>
        {loading ? (
          <p>Loading your admin…</p>
        ) : !signedIn ? (
          <section className="login panel">
            <p className="eyebrow">Private workspace</p>
            <h1>
              {invite
                ? "Set your password"
                : recovery
                  ? "Reset your password"
                  : "Welcome back."}
            </h1>
            <p>Manage your homepage, projects, contact details, and inquiries in one place.</p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void run(async () => {
                  if (invite) {
                    await acceptInvite(invite, password);
                    setInvite("");
                  } else if (recovery) {
                    await updateUser({ password });
                    setRecovery(false);
                  } else await login(email, password);
                  setPassword("");
                  await load();
                });
              }}
            >
              {!invite && !recovery && (
                <Field
                  label="Admin email"
                  value={email}
                  onChange={setEmail}
                  type="email"
                  required
                />
              )}
              <label>
                Password
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={
                    invite || recovery ? "new-password" : "current-password"
                  }
                  minLength={invite || recovery ? 12 : 1}
                  required
                />
              </label>
              <button className="primary" disabled={busy}>
                {invite || recovery ? "Save password" : "Sign in"}
              </button>
            </form>
            {!invite && !recovery && (
              <details className="invite-help">
                <summary>Invitation opened the regular website?</summary>
                <p>
                  Open your invitation or password reset here to finish setting
                  your password.
                </p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void run(async () => {
                      const fragment = invitationFragment(
                        invitationLink,
                        location.origin,
                      );
                      setInvitationLink("");
                      history.replaceState(
                        null,
                        "",
                        location.pathname + fragment,
                      );
                      await finishCallback();
                    });
                  }}
                >
                  <label>
                    Invitation or password reset link
                    <input
                      type="password"
                      autoComplete="off"
                      value={invitationLink}
                      onChange={(e) => setInvitationLink(e.target.value)}
                      required
                    />
                  </label>
                  <button disabled={busy}>Continue password setup</button>
                </form>
              </details>
            )}
            {!invite && !recovery && (
              <button
                className="link"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    if (!email)
                      throw new Error("Enter your admin email first.");
                    await requestPasswordRecovery(email);
                    setMessage(
                      "If this account exists, a password reset email will arrive shortly.",
                    );
                  })
                }
              >
                Forgot password?
              </button>
            )}
            <p className="muted">
              Access is limited to invited administrators. Your public contact
              email does not control admin access.
            </p>
          </section>
        ) : (
          content && (
            <>
              {preview && (
                <aside className="preview">
                  Preview workspace. Content and inquiries here are separate
                  from your live site. Saved preview work stays available across
                  updates.
                </aside>
              )}
              <div className="title-row">
                <div>
                  <p className="eyebrow">Your website, up to date</p>
                  <h1>Website setup</h1>
                </div>
                <a href="/" target="_blank" rel="noopener noreferrer">
                  View website ↗
                </a>
              </div>
              <nav aria-label="Admin sections">
                {[
                  ["homepage", "Homepage"],
                  ["projects", "Our work"],
                  ["contact", "Contact & email"],
                  ["inbox", "Inbox"],
                  ["analytics", "Analytics"],
                  ["backup", "Backup & recovery"],
                ].map(([key, label]) => (
                  <button
                    key={key}
                    aria-current={tab === key ? "page" : undefined}
                    disabled={busy}
                    onClick={() =>
                      void run(async () => {
                        setTab(key);
                        if (key === "inbox") setInbox(await api("inbox"));
                        if (key === "analytics") await loadAnalytics();
                      })
                    }
                  >
                    {label}
                  </button>
                ))}
              </nav>
              {saveControls}
              <fieldset disabled={busy} className="workspace">
                {tab === "homepage" && homepage && (
                  <div className="homepage-editor">
                    <section className="panel homepage-overview">
                      <p className="eyebrow">Your selected design</p>
                      <h2>Main Street · teal &amp; copper</h2>
                      <p>Edit the words and photos below. The layout, colors, and button destinations stay consistent. Save website changes, then open View website to review.</p>
                      <p className="muted">Line breaks in headings and captions are preserved. The featured project is selected in Our work; public email and phone are managed in Contact &amp; email.</p>
                    </section>
                    {homepageFieldGroups.map((group, index) => (
                      <section className="panel" key={group.title}>
                        <h2>{group.title}</h2>
                        <div className="two">
                          <div>{group.fields.map(([key, label, limit]) => (
                            <Field key={key} label={`${label} (up to ${limit} characters)`} value={homepage[key]}
                              multiline={!["primaryLabel", "secondaryLabel", "communityButton", "closingButton"].includes(key)}
                              onChange={(value) => patchHomepage({ [key]: value })} />
                          ))}</div>
                          <div>
                            <h3>{["Oak photo", "Main Street photo", "Countryside photo"][index]}</h3>
                            <ImageEditor showCaption={index === 1} value={homepage[(["heroImage", "communityImage", "closingImage"] as const)[index]]}
                              onChange={(value) => patchHomepage({ [(["heroImage", "communityImage", "closingImage"] as const)[index]]: value })} run={run} />
                            <p className="muted">{index === 1 ? "The caption appears over the Main Street photo." : "This photo does not display a caption."}</p>
                          </div>
                        </div>
                      </section>
                    ))}
                    <section className="panel">
                      <h2>Four service summaries</h2>
                      <div className="two">{homepage.services.map((service, index) => (
                        <div key={index}>
                          <Field label={`Service ${index + 1} title`} value={service.title} onChange={(title) => patchHomepage({ services: homepage.services.map((s, i) => i === index ? { ...s, title } : s) })} />
                          <Field label="Short description" value={service.description} multiline onChange={(description) => patchHomepage({ services: homepage.services.map((s, i) => i === index ? { ...s, description } : s) })} />
                        </div>
                      ))}</div>
                    </section>
                  </div>
                )}
                {tab === "projects" && (
                  <>
                    <div className="toolbar">
                      <p>Add multiple examples. Publish when ready.</p>
                      <button
                        onClick={() => {
                          const p = blankProject();
                          edit({
                            ...content,
                            projects: [...content.projects, p],
                          });
                          setSelected(p.id);
                        }}
                      >
                        + Add project
                      </button>
                    </div>
                    <section className="panel">
                      <h2>Prepared case study drafts</h2>
                      <p>Start with the Larson Home Team and Heidi Larson website stories. Review the copy, upload approved screenshots and confirm details before publishing. Existing projects will not be overwritten.</p>
                      <button type="button" disabled={!prepareWebsiteDrafts(content).length} onClick={() => {
                        const drafts = prepareWebsiteDrafts(content);
                        if (!drafts.length) return;
                        edit({...content, projects: [...content.projects, ...drafts]});
                        setSelected(drafts[0].id);
                      }}>+ Add prepared website drafts</button>
                    </section>
                    <label className="featured-select">
                      Homepage featured project
                      <select
                        value={content.settings.featuredProjectId}
                        onChange={(e) =>
                          edit({
                            ...content,
                            settings: {
                              ...content.settings,
                              featuredProjectId: e.target.value,
                            },
                          })
                        }
                      >
                        <option value="">None</option>
                        {content.projects
                          .filter((p) => p.status === "published")
                          .map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.title}
                            </option>
                          ))}
                      </select>
                    </label>
                    <div className="project-layout">
                      <aside className="project-list">
                        {content.projects.map((p) => (
                          <button
                            key={p.id}
                            className={selected === p.id ? "selected" : ""}
                            onClick={() => setSelected(p.id)}
                          >
                            <strong>{p.title}</strong>
                            <small>
                              {p.status} · order {p.order}
                            </small>
                          </button>
                        ))}
                        {!content.projects.length && (
                          <p>No projects yet. Add your first example.</p>
                        )}
                      </aside>
                      {project ? (
                        <section className="panel project-editor">
                          <h2>{project.title}</h2>
                          {project.slug === "rays-mobile-repair" && <div className="panel"><p>Optional: expand the existing Ray’s story with its service request and portal workflow. This replaces the story fields only; review before saving. Saving a published project updates the public page.</p><button type="button" onClick={() => { if (confirm("Replace the story fields with the expanded Ray’s case study? Review before saving.")) patchProject(raysStory); }}>Use expanded story</button></div>}
                          <Field
                            label="Project name"
                            value={project.title}
                            onChange={(title) => patchProject({ title })}
                          />
                          <Field
                            label="Project address (fixed after first save)"
                            value={project.slug}
                            disabled={savedIds.includes(project.id)}
                            onChange={(slug) => patchProject({ slug })}
                          />
                          <div className="two">
                            <label>
                              Visibility
                              <select
                                value={project.status}
                                onChange={(e) =>
                                  patchProject({
                                    status: e.target.value as Project["status"],
                                  })
                                }
                              >
                                <option value="draft">Draft — private</option>
                                <option value="published">
                                  Published — visible
                                </option>
                              </select>
                            </label>
                            <Field
                              label="Display order (lower appears first)"
                              value={String(project.order)}
                              type="number"
                              onChange={(v) =>
                                patchProject({ order: Number(v) })
                              }
                            />
                          </div>
                          <p className="muted">
                            {project.status === "draft"
                              ? "Drafts are saved privately. To show this project in Our work, complete the publishing details, choose Published, and save."
                              : "Save website changes to publish this project on this site’s Our work page."}
                          </p>
                          {(
                            [
                              "tagline",
                              "summary",
                              "business",
                              "location",
                              "category",
                              "website",
                            ] as const
                          ).map((key, i) => (
                            <Field
                              key={key}
                              label={
                                [
                                  "Introduction (required to publish)",
                                  "Short description (required to publish)",
                                  "Business type (required to publish)",
                                  "Location (optional)",
                                  "Project type (required to publish)",
                                  "Live website URL (optional)",
                                ][i]
                              }
                              value={project[key]}
                              multiline={key === "summary"}
                              onChange={(v) => patchProject({ [key]: v })}
                            />
                          ))}
                          <h3>Cover image</h3>
                          <ImageEditor
                            value={project.cover}
                            onChange={(cover) => patchProject({ cover })}
                            run={run}
                          />
                          {(["need", "build", "experience"] as const).map(
                            (key, i) => (
                              <React.Fragment key={key}>
                                <h3>
                                  {
                                    [
                                      "The need",
                                      "What we built",
                                      "The experience",
                                    ][i]
                                  }
                                </h3>
                                <Field
                                  label="Section heading"
                                  value={project[`${key}Title`]}
                                  onChange={(v) =>
                                    patchProject({ [`${key}Title`]: v })
                                  }
                                />
                                <Field
                                  label="Description"
                                  value={project[key]}
                                  multiline
                                  onChange={(v) => patchProject({ [key]: v })}
                                />
                              </React.Fragment>
                            ),
                          )}
                          <Field
                            label="What we delivered (one item per line)"
                            multiline
                            value={project.delivered.join("\n")}
                            onChange={(v) =>
                              patchProject({ delivered: v.split("\n") })
                            }
                          />
                          <h3>
                            Gallery <small>Up to six images</small>
                          </h3>
                          {project.gallery.map((value, i) => (
                            <div className="gallery-item" key={i}>
                              <ImageEditor
                                value={value}
                                onChange={(next) =>
                                  patchProject({
                                    gallery: project.gallery.map((image, n) =>
                                      i === n ? next : image,
                                    ),
                                  })
                                }
                                run={run}
                              />
                              <button
                                onClick={() =>
                                  patchProject({
                                    gallery: project.gallery.filter(
                                      (_, n) => i !== n,
                                    ),
                                  })
                                }
                              >
                                Remove image
                              </button>
                            </div>
                          ))}
                          {project.gallery.length < 6 && (
                            <button
                              onClick={() =>
                                patchProject({
                                  gallery: [...project.gallery, blankImage()],
                                })
                              }
                            >
                              + Add gallery image
                            </button>
                          )}
                          <div className="danger-zone">
                            <button
                              className="danger"
                              onClick={() => {
                                if (
                                  confirm(
                                    "Remove this project? It will be removed from the website when you save.",
                                  )
                                ) {
                                  edit({
                                    ...content,
                                    settings: {
                                      ...content.settings,
                                      featuredProjectId:
                                        content.settings.featuredProjectId ===
                                        project.id
                                          ? ""
                                          : content.settings.featuredProjectId,
                                    },
                                    projects: content.projects.filter(
                                      (p) => p.id !== project.id,
                                    ),
                                  });
                                  setSelected("");
                                }
                              }}
                            >
                              Remove project
                            </button>
                            {project.status === "published" &&
                              savedIds.includes(project.id) && (
                                <a
                                  href={"/work/" + project.slug + "/"}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  View saved project ↗
                                </a>
                              )}
                          </div>
                        </section>
                      ) : (
                        <section className="panel">
                          <h2>Your work, in one place.</h2>
                          <p>
                            Select a project to edit its story, images, and
                            visibility.
                          </p>
                        </section>
                      )}
                    </div>
                  </>
                )}
                {tab === "contact" && (
                  <div className="contact-panels">
                    <section className="panel">
                      <h2>Contact details</h2>
                      <p>
                        Every “Let’s talk” form saves to your Inbox. These
                        settings apply across the website.
                      </p>
                      <Field
                        label="Public email address"
                        type="email"
                        value={content.settings.publicEmail}
                        onChange={(publicEmail) =>
                          edit({
                            ...content,
                            settings: { ...content.settings, publicEmail },
                          })
                        }
                      />
                      <Field
                        label="Public phone number"
                        type="tel"
                        value={content.settings.phone}
                        onChange={(phone) =>
                          edit({
                            ...content,
                            settings: { ...content.settings, phone },
                          })
                        }
                      />
                      <Field
                        label="Send inquiry notifications to"
                        type="email"
                        value={content.settings.notificationEmail}
                        onChange={(notificationEmail) =>
                          edit({
                            ...content,
                            settings: {
                              ...content.settings,
                              notificationEmail,
                            },
                          })
                        }
                      />
                      <p className="muted">
                        Use Save website changes to update these details.
                        Changing these addresses never changes administrator
                        access.
                      </p>
                    </section>
                    {mail && (
                      <section className="panel">
                        <h2>Email delivery</h2>
                        {mail.encryptionReady === false && (
                          <p className="preview">
                            Email connection setup needs one server
                            configuration step. Your Inbox already receives
                            messages. Ask your website administrator to complete
                            the email setup.
                          </p>
                        )}
                        <p>
                          Connect your business email provider using its SMTP
                          settings and an app password if required. Credentials
                          are encrypted and never shown on the website.
                        </p>
                        <p className="delivery-state">
                          {mail.enabled && mail.passwordConfigured
                            ? "Connection saved — send a test to verify delivery."
                            : "Email delivery is off. Inquiries still save to your Inbox."}
                        </p>
                        <label className="check">
                          <input
                            type="checkbox"
                            checked={mail.enabled}
                            onChange={(e) =>
                              mailPatch({ enabled: e.target.checked })
                            }
                          />
                          Enable notification emails
                        </label>
                        <Field
                          label="Mail server (SMTP hostname)"
                          value={mail.host}
                          onChange={(host) => mailPatch({ host })}
                        />
                        <label>
                          Secure port
                          <select
                            value={mail.port}
                            onChange={(e) =>
                              mailPatch({
                                port: Number(e.target.value) as 465 | 587,
                              })
                            }
                          >
                            <option value="587">587 — STARTTLS</option>
                            <option value="465">465 — TLS</option>
                          </select>
                        </label>
                        <Field
                          label="Mail account username"
                          value={mail.username}
                          onChange={(username) => mailPatch({ username })}
                        />
                        <Field
                          label="Sender email (authorized by your provider)"
                          value={mail.from}
                          type="email"
                          onChange={(from) => mailPatch({ from })}
                        />
                        <Field
                          label={
                            mail.passwordConfigured
                              ? "New password (leave blank to keep saved password)"
                              : "Mail password or app password"
                          }
                          value={mail.password ?? ""}
                          type="password"
                          onChange={(password) => mailPatch({ password })}
                        />
                        <div className="actions">
                          <button
                            onClick={() =>
                              void run(async () => {
                                const next = await api("mail", "PUT", mail);
                                setMail({ ...next, password: "" });
                                setMailDirty(false);
                                setMessage(
                                  "Email connection saved. Send a test to verify it.",
                                );
                              })
                            }
                          >
                            Save email connection
                          </button>
                          <button
                            disabled={
                              mailDirty ||
                              dirty ||
                              !mail.enabled ||
                              !mail.passwordConfigured
                            }
                            onClick={() =>
                              void run(async () => {
                                const result = await api(
                                  "test-mail",
                                  "POST",
                                  {},
                                );
                                setMessage(result.message);
                              })
                            }
                          >
                            Send test email
                          </button>
                        </div>
                      </section>
                    )}
                  </div>
                )}
                {tab === "inbox" && (
                  <section className="panel">
                    <div className="toolbar">
                      <h2>Website inquiries</h2>
                      <button
                        onClick={() =>
                          void run(async () => setInbox(await api("inbox")))
                        }
                      >
                        Refresh
                      </button>
                    </div>
                    {!inbox.length && (
                      <p>
                        No inquiries yet. Messages from your website forms will
                        appear here.
                      </p>
                    )}
                    {inbox.map((item) => (
                      <details className="inquiry" key={item.id}>
                        <summary>
                          <strong>{item.name}</strong>
                          <span>{item.business || item.email}</span>
                          <small>
                            {new Date(item.createdAt).toLocaleString()} ·{" "}
                            {item.status}
                          </small>
                        </summary>
                        <dl>
                          <dt>Email</dt>
                          <dd>
                            <a
                              href={"mailto:" + encodeURIComponent(item.email)}
                            >
                              {item.email}
                            </a>
                          </dd>
                          <dt>Phone</dt>
                          <dd>{item.phone || "Not provided"}</dd>
                          <dt>Interest</dt>
                          <dd>{item.service}</dd>
                          <dt>Email notification</dt>
                          <dd>
                            {item.notification === "sent"
                              ? "Sent"
                              : item.notification === "failed"
                                ? "Failed — message saved here"
                                : "Not configured — message saved here"}
                          </dd>
                        </dl>
                        <p className="message-body">{item.message}</p>
                        <label>
                          Status
                          <select
                            value={item.status}
                            onChange={(e) => {
                              const status = e.target
                                .value as Inquiry["status"];
                              void run(async () => {
                                await api("inbox/" + item.id, "PATCH", {
                                  status,
                                });
                                setInbox(
                                  inbox.map((v) =>
                                    v.id === item.id ? { ...v, status } : v,
                                  ),
                                );
                              });
                            }}
                          >
                            <option value="new">New</option>
                            <option value="read">Read</option>
                            <option value="archived">Archived</option>
                          </select>
                        </label>
                      </details>
                    ))}
                  </section>
                )}
                {tab === "analytics" && (
                  <div className="analytics-dashboard">
                    <section className="panel analytics-heading">
                      <div>
                        <p className="eyebrow">Visitor &amp; lead analytics</p>
                        <h2>
                          {preview ? "Preview workspace" : "Live website"}
                        </h2>
                        <p className="muted">
                          Cookie-free, first-party totals. No IP addresses,
                          user-agent strings, or personal visitor profiles are
                          stored.
                        </p>
                      </div>
                      <label>
                        Reporting period
                        <select
                          value={analyticsDays}
                          onChange={(event) => {
                            const days = Number(event.target.value) as
                              | 7
                              | 30
                              | 90;
                            setAnalyticsDays(days);
                            void run(async () => loadAnalytics(days));
                          }}
                        >
                          <option value={7}>Last 7 days</option>
                          <option value={30}>Last 30 days</option>
                          <option value={90}>Last 90 days</option>
                        </select>
                      </label>
                    </section>
                    {!analytics ? (
                      <section className="panel">
                        <p>Loading analytics…</p>
                      </section>
                    ) : (
                      <>
                        <div className="metric-grid">
                          <section className="metric-card">
                            <span>Sessions</span>
                            <strong>
                              {analytics.totals.sessions.toLocaleString()}
                            </strong>
                          </section>
                          <section className="metric-card">
                            <span>Page views</span>
                            <strong>
                              {analytics.totals.pageViews.toLocaleString()}
                            </strong>
                          </section>
                          <section className="metric-card">
                            <span>Website inquiries</span>
                            <strong>
                              {analytics.totals.inquiries.toLocaleString()}
                            </strong>
                          </section>
                          <section className="metric-card">
                            <span>Inquiry conversion</span>
                            <strong>
                              {analytics.totals.conversionRate.toFixed(1)}%
                            </strong>
                          </section>
                        </div>
                        <section className="panel">
                          <div className="toolbar">
                            <div>
                              <h2>Daily activity</h2>
                              <p className="muted">
                                {analytics.rangeStart} through {analytics.rangeEnd}
                              </p>
                            </div>
                            <button
                              onClick={() =>
                                void run(async () => loadAnalytics())
                              }
                            >
                              Refresh
                            </button>
                          </div>
                          <div
                            className="analytics-chart"
                            aria-label="Daily page views"
                          >
                            {analytics.daily.map((day) => (
                              <div className="analytics-day" key={day.date}>
                                <div
                                  className="analytics-bar"
                                  style={{
                                    height: `${Math.max(3, (day.pageViews / analyticsMaxViews) * 100)}%`,
                                  }}
                                  title={`${day.date}: ${day.pageViews} page views, ${day.sessions} sessions, ${day.inquiries} inquiries`}
                                />
                                <small>
                                  {new Date(`${day.date}T12:00:00Z`).toLocaleDateString(
                                    undefined,
                                    { month: "numeric", day: "numeric" },
                                  )}
                                </small>
                              </div>
                            ))}
                          </div>
                        </section>
                        <div className="analytics-columns">
                          <section className="panel">
                            <h2>Popular pages</h2>
                            {!analytics.topPages.length ? (
                              <p>No page views recorded yet.</p>
                            ) : (
                              <table>
                                <thead>
                                  <tr>
                                    <th>Page</th>
                                    <th>Views</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {analytics.topPages.map((page) => (
                                    <tr key={page.path}>
                                      <td>
                                        <strong>{page.label}</strong>
                                        <small>{page.path}</small>
                                      </td>
                                      <td>{page.views.toLocaleString()}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            )}
                          </section>
                          <section className="panel">
                            <h2>Traffic sources</h2>
                            {!analytics.sources.length ? (
                              <p>No referral sources recorded yet.</p>
                            ) : (
                              <table>
                                <thead>
                                  <tr>
                                    <th>Source</th>
                                    <th>Sessions</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {analytics.sources.map((source) => (
                                    <tr key={source.label}>
                                      <td>{source.label}</td>
                                      <td>{source.sessions.toLocaleString()}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            )}
                          </section>
                        </div>
                        <section className="panel">
                          <h2>Lead actions</h2>
                          <dl className="analytics-actions">
                            <div>
                              <dt>Contact-form starts</dt>
                              <dd>{analytics.actions.formStarts}</dd>
                            </div>
                            <div>
                              <dt>Email-link clicks</dt>
                              <dd>{analytics.actions.emailClicks}</dd>
                            </div>
                            <div>
                              <dt>Phone-link clicks</dt>
                              <dd>{analytics.actions.phoneClicks}</dd>
                            </div>
                          </dl>
                          <p className="muted">
                            Website inquiries are counted from successfully
                            saved Inbox records. Anonymous daily aggregates are
                            retained for {analytics.privacy.retentionDays} days.
                          </p>
                        </section>
                      </>
                    )}
                  </div>
                )}
                {tab === "backup" && (
                  <div className="backup-panels">
                    <section className="panel">
                      <p className="eyebrow">Step 1</p>
                      <h2>Download a complete backup</h2>
                      <p>
                        Save a dated ZIP containing website content, projects,
                        uploaded images, inquiries, and the encrypted email
                        connection.
                      </p>
                      <p className="muted">
                        The encryption key, administrator accounts, and Netlify
                        configuration are deliberately excluded. Store this
                        file securely because it contains customer inquiries.
                      </p>
                      <button
                        className="primary"
                        disabled={dirty || mailDirty}
                        onClick={() => void run(downloadBackup)}
                      >
                        Download backup
                      </button>
                    </section>
                    <section className="panel">
                      <p className="eyebrow">Step 2</p>
                      <h2>Review a backup before restoring</h2>
                      <p>
                        Choosing a file does not change the website. The server
                        validates its contents, images, and encrypted email
                        connection first.
                      </p>
                      <label>
                        Sixteen Oaks backup ZIP
                        <input
                          key={restoreInputKey}
                          type="file"
                          accept="application/zip,.zip"
                          disabled={dirty || mailDirty}
                          onChange={(event) => {
                            const file = event.target.files?.[0];
                            if (file)
                              void run(async () => prepareRestore(file));
                          }}
                        />
                      </label>
                      {restore && (
                        <div className="restore-review">
                          <h3>Restore summary</h3>
                          <p
                            className={
                              restore.preview.environment === "production"
                                ? "restore-warning"
                                : "preview"
                            }
                          >
                            This will replace saved data in the{" "}
                            {restore.preview.environment === "production"
                              ? "live website"
                              : "preview workspace"}
                            .
                          </p>
                          <dl>
                            <dt>Backup created</dt>
                            <dd>
                              {new Date(
                                restore.preview.backupCreatedAt,
                              ).toLocaleString()}
                            </dd>
                            <dt>Projects</dt>
                            <dd>
                              {restore.preview.current.projects} →{" "}
                              {restore.preview.incoming.projects}
                            </dd>
                            <dt>Inquiries</dt>
                            <dd>
                              {restore.preview.current.inquiries} →{" "}
                              {restore.preview.incoming.inquiries}
                            </dd>
                            <dt>Uploaded images</dt>
                            <dd>
                              {restore.preview.current.media} →{" "}
                              {restore.preview.incoming.media}
                            </dd>
                            <dt>Email connection</dt>
                            <dd>
                              {restore.preview.emailConnectionIncluded
                                ? "Included as encrypted settings"
                                : "Not included"}
                            </dd>
                          </dl>
                          <label>
                            Type RESTORE to confirm
                            <input
                              value={restoreConfirmation}
                              autoComplete="off"
                              onChange={(event) =>
                                setRestoreConfirmation(event.target.value)
                              }
                            />
                          </label>
                          <button
                            className="danger"
                            disabled={restoreConfirmation !== "RESTORE"}
                            onClick={() => {
                              if (
                                !confirm(
                                  `Restore this backup to the ${restore.preview.environment === "production" ? "live website" : "preview workspace"}?`,
                                )
                              )
                                return;
                              void run(restoreBackup);
                            }}
                          >
                            Restore saved data
                          </button>
                        </div>
                      )}
                    </section>
                    <section className="panel recovery-notes">
                      <h2>Separate recovery information</h2>
                      <p>
                        Keep the following outside the downloaded ZIP: the
                        case-sensitive <code>Sixteen_Oaks_Secret_Key</code>,
                        Netlify administrator access, GitHub access, and
                        DreamHost DNS access. The encrypted email password can
                        only be restored while the same secret key remains in
                        Netlify.
                      </p>
                    </section>
                  </div>
                )}
              </fieldset>
              {saveControls}
            </>
          )
        )}
      </main>
      <footer>Sixteen Oaks Workflow Solutions · Private administration</footer>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<Admin />);
