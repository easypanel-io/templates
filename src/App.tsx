import React, { useCallback, useEffect, useMemo, useState } from "react";
import { templateSchema } from "../utils/schema";
import { CommandPalette } from "./components/CommandPalette";
import {
  AlertIcon,
  CheckIcon,
  ChevronsUpDownIcon,
  CodeIcon,
  ExternalIcon,
  GithubIcon,
  LinkIcon,
  LogoMark,
  SearchIcon,
  XIcon,
} from "./components/Icons";
import { JsonViewer } from "./components/JsonViewer";
import { SchemaForm } from "./components/SchemaForm";
import { Highlight, TemplateLogo } from "./components/TemplateLogo";
import { searchTemplates } from "./lib/search";
import {
  getCatalogEntry,
  getDefaultFormData,
  loadTemplate,
  type LoadedTemplate,
  templatesCatalog,
} from "./lib/templates";

const REPO_URL = "https://github.com/easypanel-io/templates";
const HOME_PAGE_SIZE = 60;
const MOBILE_QUERY = "(max-width: 860px)";

type MobilePane = "form" | "output";
type OutputTab = "json" | "info";

function readSlugFromUrl(): string | null {
  const params = new URLSearchParams(window.location.search);
  const querySlug = params.get("slug");
  if (querySlug) return querySlug;

  const pathname = window.location.pathname.replace(/^\/+|\/+$/g, "");
  if (pathname && !pathname.includes("/")) return decodeURIComponent(pathname);

  return null;
}

const isMac =
  typeof navigator !== "undefined" &&
  /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const MOD_KEY = isMac ? "⌘" : "Ctrl";

export const App: React.FC = () => {
  const [selectedSlug, setSelectedSlug] = useState<string | null>(() =>
    readSlugFromUrl()
  );
  const [paletteOpen, setPaletteOpen] = useState(false);

  const [loaded, setLoaded] = useState<LoadedTemplate | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [formData, setFormData] = useState<Record<string, any>>({});
  const [autoGenerate, setAutoGenerate] = useState(true);
  const [outputJson, setOutputJson] = useState("");
  const [genError, setGenError] = useState<string | null>(null);
  const [validationIssues, setValidationIssues] = useState<Array<{
    path: string;
    message: string;
  }> | null>(null);
  const [outputTab, setOutputTab] = useState<OutputTab>("json");
  const [mobilePane, setMobilePane] = useState<MobilePane>("form");
  const [copiedLink, setCopiedLink] = useState(false);

  const selectedEntry = selectedSlug ? getCatalogEntry(selectedSlug) : undefined;

  // Global shortcuts: Cmd/Ctrl+K toggles palette, "/" opens it
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        target?.isContentEditable;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      } else if (e.key === "/" && !isTyping) {
        e.preventDefault();
        setPaletteOpen(true);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Browser back/forward navigation
  useEffect(() => {
    const onPopState = () => setSelectedSlug(readSlugFromUrl());
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // Document title
  useEffect(() => {
    document.title = selectedEntry
      ? `${selectedEntry.name} · Easypanel Templates`
      : "Easypanel Templates Playground";
  }, [selectedEntry]);

  const selectTemplate = useCallback((slug: string | null) => {
    setPaletteOpen(false);
    setSelectedSlug(slug);
    setMobilePane("form");
    const nextUrl = slug ? `/${slug}` : "/";
    if (window.location.pathname !== nextUrl || window.location.search !== "") {
      window.history.pushState({}, "", nextUrl);
    }
    window.scrollTo({ top: 0 });
  }, []);

  const runGenerate = useCallback(
    (tpl: LoadedTemplate, data: Record<string, any>) => {
      try {
        const result = tpl.generate(data);
        setOutputJson(JSON.stringify(result, null, 2));
        setGenError(null);

        const parsed = templateSchema.safeParse(result);
        if (parsed.success) {
          setValidationIssues([]);
        } else {
          setValidationIssues(
            parsed.error.issues.map((issue) => ({
              path: issue.path.join("."),
              message: issue.message,
            }))
          );
        }
      } catch (err) {
        setOutputJson("");
        setValidationIssues(null);
        setGenError(err instanceof Error ? err.message : String(err));
      }
    },
    []
  );

  // Lazy-load selected template
  useEffect(() => {
    if (!selectedSlug) {
      setLoaded(null);
      setLoadError(null);
      setOutputJson("");
      setGenError(null);
      setValidationIssues(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setLoadError(null);

    loadTemplate(selectedSlug)
      .then((tpl) => {
        if (cancelled) return;
        const defaults = getDefaultFormData(tpl.meta.schema);
        setLoaded(tpl);
        setFormData(defaults);
        setLoading(false);
        runGenerate(tpl, defaults);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoaded(null);
        setLoading(false);
        setLoadError(err instanceof Error ? err.message : String(err));
      });

    return () => {
      cancelled = true;
    };
  }, [selectedSlug, runGenerate]);

  const handleFormChange = (nextData: Record<string, any>) => {
    setFormData(nextData);
    if (autoGenerate && loaded) {
      runGenerate(loaded, nextData);
    }
  };

  const handleCopyLink = async () => {
    await navigator.clipboard.writeText(window.location.href);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1500);
  };

  const showMobileView = (view: "form" | OutputTab) => {
    if (view === "form") {
      setMobilePane("form");
    } else {
      setMobilePane("output");
      setOutputTab(view);
    }
    window.scrollTo({ top: 0 });
  };

  const mobileView = mobilePane === "form" ? "form" : outputTab;
  const issueCount = validationIssues?.length ?? 0;
  const outputStatus: "ok" | "warn" | "error" | null = genError
    ? "error"
    : validationIssues === null
    ? null
    : issueCount > 0
    ? "warn"
    : "ok";

  return (
    <div className="app">
      {/* Top bar */}
      <header className="topbar">
        <button
          type="button"
          className="brand"
          onClick={() => selectTemplate(null)}
          aria-label="Templates home"
        >
          <LogoMark />
          <span className="brand-text">
            <span className="brand-name">Templates</span>
            <span className="brand-sub">Playground</span>
          </span>
        </button>

        <button
          type="button"
          className="switcher"
          onClick={() => setPaletteOpen(true)}
          aria-label="Search templates"
          aria-haspopup="dialog"
        >
          {selectedEntry ? (
            <>
              <TemplateLogo entry={selectedEntry} size="xs" />
              <span className="switcher-name">{selectedEntry.name}</span>
              <span className="switcher-slug">{selectedEntry.slug}</span>
              <ChevronsUpDownIcon size={14} className="switcher-chevron" />
            </>
          ) : (
            <>
              <SearchIcon size={15} className="switcher-search" />
              <span className="switcher-placeholder">
                Search {templatesCatalog.length} templates…
              </span>
            </>
          )}
          <kbd className="switcher-kbd">{MOD_KEY} K</kbd>
        </button>

        <div className="topbar-actions">
          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="icon-btn"
            aria-label="GitHub repository"
            title="GitHub repository"
          >
            <GithubIcon size={17} />
          </a>
        </div>
      </header>

      <main className="main">
        {!selectedSlug ? (
          <HomeView onSelect={selectTemplate} onOpenPalette={() => setPaletteOpen(true)} />
        ) : loadError ? (
          <div className="state-card">
            <span className="state-icon state-icon-error">
              <AlertIcon size={20} />
            </span>
            <h2>Couldn&rsquo;t load template</h2>
            <p>{loadError}</p>
            <div className="state-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setPaletteOpen(true)}
              >
                <SearchIcon size={14} /> Find a template
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => selectTemplate(null)}
              >
                Back home
              </button>
            </div>
          </div>
        ) : loading || !loaded || loaded.slug !== selectedSlug ? (
          <WorkspaceSkeleton />
        ) : (
          <div className="workspace">
            {/* Template header */}
            <section className="tpl-header">
              <TemplateLogo entry={loaded.entry} size="lg" />
              <div className="tpl-header-info">
                <div className="tpl-header-title">
                  <h1>{loaded.meta.name || loaded.slug}</h1>
                  <code className="slug-chip">{loaded.slug}</code>
                </div>
                {loaded.meta.description && (
                  <p className="tpl-header-desc">{loaded.meta.description}</p>
                )}
              </div>
              <div className="tpl-header-actions">
                {loaded.meta.links?.map((link) => (
                  <a
                    key={link.url}
                    href={link.url}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-ghost btn-sm"
                  >
                    {link.label}
                    <ExternalIcon size={12} className="btn-trailing" />
                  </a>
                ))}
                <a
                  href={`${REPO_URL}/tree/main/templates/${loaded.slug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-ghost btn-sm"
                >
                  <CodeIcon size={13} /> Source
                </a>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={handleCopyLink}
                >
                  {copiedLink ? (
                    <>
                      <CheckIcon size={13} /> Copied
                    </>
                  ) : (
                    <>
                      <LinkIcon size={13} /> Copy link
                    </>
                  )}
                </button>
              </div>
            </section>

            {/* Mobile segmented control */}
            <nav className="segmented" aria-label="View">
              <button
                type="button"
                className={mobileView === "form" ? "is-active" : ""}
                onClick={() => showMobileView("form")}
              >
                Configure
              </button>
              <button
                type="button"
                className={mobileView === "json" ? "is-active" : ""}
                onClick={() => showMobileView("json")}
              >
                JSON
                {outputStatus && (
                  <span className={`status-dot status-${outputStatus}`} />
                )}
              </button>
              <button
                type="button"
                className={mobileView === "info" ? "is-active" : ""}
                onClick={() => showMobileView("info")}
              >
                Info
              </button>
            </nav>

            <div className="split" data-mobile-pane={mobilePane}>
              <section className="pane pane-form">
                <div className="pane-header">
                  <div className="pane-title">
                    <h2>Configuration</h2>
                    <span className="pane-count">
                      {Object.keys(loaded.meta.schema?.properties || {}).length}{" "}
                      fields
                    </span>
                  </div>
                  <label className="mini-switch">
                    <input
                      type="checkbox"
                      checked={autoGenerate}
                      onChange={(e) => setAutoGenerate(e.target.checked)}
                    />
                    <span className="mini-switch-track" aria-hidden="true" />
                    <span>Live</span>
                  </label>
                </div>
                <div className="pane-body">
                  <SchemaForm
                    key={loaded.slug}
                    schema={loaded.meta.schema}
                    formData={formData}
                    onChange={handleFormChange}
                    onSubmit={(data) => {
                      runGenerate(loaded, data);
                      if (window.matchMedia(MOBILE_QUERY).matches) {
                        showMobileView("json");
                      }
                    }}
                    onReset={() => {
                      const defaults = getDefaultFormData(loaded.meta.schema);
                      setFormData(defaults);
                      runGenerate(loaded, defaults);
                    }}
                  />
                </div>
              </section>

              <section className="pane pane-output">
                <div className="pane-header">
                  <div className="tabs" role="tablist">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={outputTab === "json"}
                      className={`tab${outputTab === "json" ? " is-active" : ""}`}
                      onClick={() => setOutputTab("json")}
                    >
                      Generated JSON
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={outputTab === "info"}
                      className={`tab${outputTab === "info" ? " is-active" : ""}`}
                      onClick={() => setOutputTab("info")}
                    >
                      Info &amp; Changelog
                    </button>
                  </div>
                </div>

                <div className="pane-body pane-body-flush">
                  {outputTab === "json" ? (
                    <JsonViewer
                      json={outputJson}
                      error={genError}
                      validationIssues={validationIssues}
                      onRegenerate={() => runGenerate(loaded, formData)}
                    />
                  ) : (
                    <InfoPanel template={loaded} />
                  )}
                </div>
              </section>
            </div>
          </div>
        )}
      </main>

      <CommandPalette
        open={paletteOpen}
        currentSlug={selectedSlug}
        onClose={() => setPaletteOpen(false)}
        onSelect={selectTemplate}
      />
    </div>
  );
};

/* ------------------------------------------------------------------ */

const HomeView: React.FC<{
  onSelect: (slug: string) => void;
  onOpenPalette: () => void;
}> = ({ onSelect, onOpenPalette }) => {
  const [query, setQuery] = useState("");
  const [visible, setVisible] = useState(HOME_PAGE_SIZE);
  const results = useMemo(() => searchTemplates(query), [query]);

  useEffect(() => setVisible(HOME_PAGE_SIZE), [query]);

  const shown = results.slice(0, visible);

  return (
    <div className="home">
      <section className="home-hero">
        <span className="eyebrow">
          <span className="eyebrow-dot" /> {templatesCatalog.length} templates
        </span>
        <h1>Easypanel Templates Playground</h1>
        <p>
          Pick a template, tweak its parameters, and inspect the generated
          JSON — validated live against the template schema.
        </p>

        <div className="home-search">
          <SearchIcon size={18} className="home-search-icon" />
          <input
            type="text"
            className="home-search-input"
            placeholder="Filter templates by name, slug, or category…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && results[0]) onSelect(results[0].entry.slug);
              if (e.key === "Escape") setQuery("");
            }}
            spellCheck={false}
            autoComplete="off"
          />
          {query ? (
            <button
              type="button"
              className="icon-btn"
              aria-label="Clear"
              onClick={() => setQuery("")}
            >
              <XIcon size={14} />
            </button>
          ) : (
            <button
              type="button"
              className="home-search-kbd"
              onClick={onOpenPalette}
              title="Open quick switcher"
            >
              <kbd>{MOD_KEY} K</kbd>
            </button>
          )}
        </div>
      </section>

      <section className="home-results">
        <div className="section-head">
          <h2>{query ? "Results" : "All templates"}</h2>
          <span className="section-count">
            {results.length.toLocaleString()}
          </span>
        </div>

        {shown.length === 0 ? (
          <div className="home-empty">
            <SearchIcon size={22} />
            <p>
              Nothing matches <strong>&ldquo;{query}&rdquo;</strong>
            </p>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setQuery("")}>
              Clear filter
            </button>
          </div>
        ) : (
          <div className="card-grid">
            {shown.map((r) => (
              <button
                key={r.entry.slug}
                type="button"
                className="card"
                onClick={() => onSelect(r.entry.slug)}
              >
                <div className="card-top">
                  <TemplateLogo entry={r.entry} size="md" />
                  <div className="card-meta">
                    <div className="card-name">
                      <Highlight text={r.entry.name} indices={r.matches} />
                    </div>
                    <div className="card-slug">{r.entry.slug}</div>
                  </div>
                </div>
                {r.entry.description && (
                  <p className="card-desc">{r.entry.description}</p>
                )}
              </button>
            ))}
          </div>
        )}

        {visible < results.length && (
          <div className="load-more">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setVisible((v) => v + HOME_PAGE_SIZE * 2)}
            >
              Show more
              <span className="muted">
                {(results.length - visible).toLocaleString()} remaining
              </span>
            </button>
          </div>
        )}
      </section>
    </div>
  );
};

const InfoPanel: React.FC<{ template: LoadedTemplate }> = ({ template }) => {
  const { meta } = template;
  const hasTags = Boolean(meta.tags && meta.tags.length > 0);
  const hasChangelog = Boolean(meta.changeLog && meta.changeLog.length > 0);

  if (!hasTags && !meta.instructions && !hasChangelog) {
    return (
      <div className="info-panel">
        <p className="muted-note">This template has no extra info or changelog.</p>
      </div>
    );
  }

  return (
    <div className="info-panel">
      {hasTags && (
        <div className="info-block">
          <h3>Tags</h3>
          <div className="tag-list">
            {meta.tags!.map((tag) => (
              <span key={tag} className="tag">
                {tag}
              </span>
            ))}
          </div>
        </div>
      )}

      {meta.instructions && (
        <div className="info-block">
          <h3>Instructions</h3>
          <div className="info-instructions">{meta.instructions}</div>
        </div>
      )}

      {hasChangelog && (
        <div className="info-block">
          <h3>Changelog</h3>
          <ol className="timeline">
            {[...meta.changeLog!].reverse().map((item, idx) => (
              <li key={idx}>
                <time>{item.date}</time>
                <span>{item.description}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
};

const WorkspaceSkeleton: React.FC = () => (
  <div className="workspace" aria-busy="true" aria-label="Loading template">
    <section className="tpl-header">
      <span className="skel skel-logo" />
      <div className="tpl-header-info">
        <span className="skel skel-title" />
        <span className="skel skel-line" />
      </div>
    </section>
    <div className="split">
      <section className="pane">
        <div className="pane-header">
          <span className="skel skel-small" />
        </div>
        <div className="pane-body">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="skel-field">
              <span className="skel skel-label" />
              <span className="skel skel-input" />
            </div>
          ))}
        </div>
      </section>
      <section className="pane pane-output skel-output">
        <div className="pane-header">
          <span className="skel skel-small" />
        </div>
        <div className="pane-body">
          {Array.from({ length: 12 }, (_, i) => (
            <span
              key={i}
              className="skel skel-code"
              style={{ width: `${30 + ((i * 37) % 55)}%` }}
            />
          ))}
        </div>
      </section>
    </div>
  </div>
);

export default App;
