import React, {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { searchTemplates } from "../lib/search";
import { templatesCatalog } from "../lib/templates";
import { SearchIcon, XIcon } from "./Icons";
import { Highlight, TemplateLogo } from "./TemplateLogo";

const ROW_HEIGHT = 52;
const OVERSCAN = 6;

interface CommandPaletteProps {
  open: boolean;
  currentSlug: string | null;
  onClose: () => void;
  onSelect: (slug: string) => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  currentSlug,
  onClose,
  onSelect,
}) => {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(440);

  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);

  const results = useMemo(() => searchTemplates(query), [query]);

  // Reset on open; start at the current template when there's no query.
  useLayoutEffect(() => {
    if (!open) return;
    restoreFocusRef.current = document.activeElement as HTMLElement | null;
    setQuery("");
    const idx = currentSlug
      ? templatesCatalog.findIndex((t) => t.slug === currentSlug)
      : -1;
    const start = Math.max(0, idx);
    setActive(start);

    const list = listRef.current;
    if (list) {
      const h = list.clientHeight || 440;
      setViewportHeight(h);
      const top = Math.max(0, start * ROW_HEIGHT - h / 2 + ROW_HEIGHT / 2);
      list.scrollTop = top;
      setScrollTop(top);
    }
    inputRef.current?.focus();

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
      restoreFocusRef.current?.focus?.();
    };
  }, [open, currentSlug]);

  // Track viewport size for virtualization
  useEffect(() => {
    if (!open || !listRef.current) return;
    const el = listRef.current;
    const ro = new ResizeObserver(() => setViewportHeight(el.clientHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [open]);

  // Keep active row in view
  const ensureVisible = (index: number) => {
    const list = listRef.current;
    if (!list) return;
    const top = index * ROW_HEIGHT;
    const bottom = top + ROW_HEIGHT;
    if (top < list.scrollTop) list.scrollTop = top;
    else if (bottom > list.scrollTop + list.clientHeight)
      list.scrollTop = bottom - list.clientHeight;
  };

  const moveTo = (index: number) => {
    if (results.length === 0) return;
    const next = Math.max(0, Math.min(results.length - 1, index));
    setActive(next);
    ensureVisible(next);
  };

  if (!open) return null;

  const pageSize = Math.max(1, Math.floor(viewportHeight / ROW_HEIGHT) - 1);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        moveTo(active + 1 >= results.length ? 0 : active + 1);
        break;
      case "ArrowUp":
        e.preventDefault();
        moveTo(active - 1 < 0 ? results.length - 1 : active - 1);
        break;
      case "PageDown":
        e.preventDefault();
        moveTo(active + pageSize);
        break;
      case "PageUp":
        e.preventDefault();
        moveTo(active - pageSize);
        break;
      case "Home":
        if (e.metaKey || e.ctrlKey || !query) {
          e.preventDefault();
          moveTo(0);
        }
        break;
      case "End":
        if (e.metaKey || e.ctrlKey || !query) {
          e.preventDefault();
          moveTo(results.length - 1);
        }
        break;
      case "Enter": {
        e.preventDefault();
        const r = results[active];
        if (r) onSelect(r.entry.slug);
        break;
      }
      case "Escape":
        e.preventDefault();
        if (query) {
          setQuery("");
          moveTo(0);
        } else {
          onClose();
        }
        break;
    }
  };

  const start = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
  const end = Math.min(
    results.length,
    Math.ceil((scrollTop + viewportHeight) / ROW_HEIGHT) + OVERSCAN
  );
  const activeResult = results[active];

  return (
    <div
      className="palette-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="palette"
        role="dialog"
        aria-modal="true"
        aria-label="Search templates"
        onKeyDown={handleKeyDown}
      >
        <div className="palette-search">
          <SearchIcon size={18} className="palette-search-icon" />
          <input
            ref={inputRef}
            className="palette-input"
            placeholder={`Search ${templatesCatalog.length} templates…`}
            value={query}
            spellCheck={false}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-listbox"
            aria-activedescendant={
              activeResult ? `palette-opt-${activeResult.entry.slug}` : undefined
            }
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
              if (listRef.current) listRef.current.scrollTop = 0;
              setScrollTop(0);
            }}
          />
          {query && (
            <button
              type="button"
              className="icon-btn palette-clear"
              aria-label="Clear search"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
            >
              <XIcon size={14} />
            </button>
          )}
          <button
            type="button"
            className="palette-cancel"
            onClick={onClose}
          >
            Cancel
          </button>
          <kbd className="palette-esc">esc</kbd>
        </div>

        <div className="palette-body">
          <div
            ref={listRef}
            className="palette-list"
            id="palette-listbox"
            role="listbox"
            onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
          >
            {results.length === 0 ? (
              <div className="palette-empty">
                <SearchIcon size={22} />
                <p>
                  No templates match <strong>&ldquo;{query}&rdquo;</strong>
                </p>
                <span>Try a shorter query, a slug, or a category like "database".</span>
              </div>
            ) : (
              <div
                className="palette-list-inner"
                style={{ height: results.length * ROW_HEIGHT }}
              >
                {results.slice(start, end).map((r, i) => {
                  const index = start + i;
                  const isActive = index === active;
                  const isCurrent = r.entry.slug === currentSlug;
                  return (
                    <div
                      key={r.entry.slug}
                      id={`palette-opt-${r.entry.slug}`}
                      role="option"
                      aria-selected={isActive}
                      className={`palette-row${isActive ? " is-active" : ""}`}
                      style={{
                        transform: `translateY(${index * ROW_HEIGHT}px)`,
                        height: ROW_HEIGHT,
                      }}
                      onMouseMove={() => index !== active && setActive(index)}
                      onClick={() => onSelect(r.entry.slug)}
                    >
                      <TemplateLogo entry={r.entry} size="sm" />
                      <span className="palette-row-text">
                        <span className="palette-row-name">
                          <Highlight text={r.entry.name} indices={r.matches} />
                        </span>
                        <span className="palette-row-desc">
                          {r.entry.description || r.entry.slug}
                        </span>
                      </span>
                      {isCurrent ? (
                        <span className="pill pill-accent">Current</span>
                      ) : (
                        <span className="palette-row-slug">{r.entry.slug}</span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {activeResult && (
            <aside className="palette-preview" aria-hidden="true">
              <TemplateLogo entry={activeResult.entry} size="lg" />
              <h3>{activeResult.entry.name}</h3>
              <code className="slug-chip">{activeResult.entry.slug}</code>
              {activeResult.entry.description && (
                <p>{activeResult.entry.description}</p>
              )}
              {activeResult.entry.tags.length > 0 && (
                <div className="tag-list">
                  {activeResult.entry.tags.slice(0, 8).map((t) => (
                    <span key={t} className="tag">
                      {t}
                    </span>
                  ))}
                </div>
              )}
              <div className="palette-preview-hint">
                Press <kbd>↵</kbd> to open
              </div>
            </aside>
          )}
        </div>

        <footer className="palette-footer">
          <span className="palette-hints">
            <span>
              <kbd>↑</kbd>
              <kbd>↓</kbd> navigate
            </span>
            <span>
              <kbd>↵</kbd> open
            </span>
            <span>
              <kbd>esc</kbd> {query ? "clear" : "close"}
            </span>
          </span>
          <span className="palette-count">
            {query
              ? `${results.length} ${results.length === 1 ? "match" : "matches"}`
              : `${results.length} templates`}
          </span>
        </footer>
      </div>
    </div>
  );
};
