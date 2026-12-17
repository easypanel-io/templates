import React, { useEffect, useState } from "react";
import type { CatalogEntry } from "../lib/templates";

export const TemplateLogo: React.FC<{
  entry: CatalogEntry;
  size?: "xs" | "sm" | "md" | "lg";
}> = ({ entry, size = "sm" }) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [entry.logo]);

  return (
    <span className={`tpl-logo tpl-logo-${size}`}>
      {entry.logo && !failed ? (
        <img
          src={entry.logo}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="tpl-logo-fallback">
          {entry.name.slice(0, 1).toUpperCase()}
        </span>
      )}
    </span>
  );
};

/** Renders `text` with the given character indices emphasized. */
export const Highlight: React.FC<{ text: string; indices: number[] }> = ({
  text,
  indices,
}) => {
  if (indices.length === 0) return <>{text}</>;
  const set = new Set(indices);
  const out: React.ReactNode[] = [];
  let buf = "";
  let bufMatch = false;

  const flush = (key: number) => {
    if (!buf) return;
    out.push(bufMatch ? <mark key={key}>{buf}</mark> : buf);
    buf = "";
  };

  for (let i = 0; i < text.length; i++) {
    const m = set.has(i);
    if (m !== bufMatch) {
      flush(i);
      bufMatch = m;
    }
    buf += text[i];
  }
  flush(text.length);
  return <>{out}</>;
};
