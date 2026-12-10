import React, { useMemo, useState } from "react";
import { AlertIcon, CheckIcon, CodeIcon, CopyIcon, RefreshIcon } from "./Icons";

interface ValidationIssue {
  path: string;
  message: string;
}

interface JsonViewerProps {
  json: string;
  error: string | null;
  validationIssues: ValidationIssue[] | null;
  onRegenerate: () => void;
}

function highlightJson(json: string): React.ReactNode[] {
  const tokenRegex =
    /("(?:\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(?:true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+-]?\d+)?)/g;

  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRegex.exec(json)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(json.slice(lastIndex, match.index));
    }

    const token = match[0];
    let cls = "tok-num";
    if (token.startsWith('"')) {
      cls = token.endsWith(":") ? "tok-key" : "tok-str";
    } else if (token === "true" || token === "false") {
      cls = "tok-bool";
    } else if (token === "null") {
      cls = "tok-null";
    }

    nodes.push(
      <span key={idx++} className={cls}>
        {token}
      </span>
    );
    lastIndex = match.index + token.length;
  }

  if (lastIndex < json.length) {
    nodes.push(json.slice(lastIndex));
  }

  return nodes;
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  return `${(n / 1024).toFixed(1)} KB`;
}

export const JsonViewer: React.FC<JsonViewerProps> = ({
  json,
  error,
  validationIssues,
  onRegenerate,
}) => {
  const [copied, setCopied] = useState(false);

  const highlighted = useMemo(
    () => (json ? highlightJson(json) : null),
    [json]
  );

  const stats = useMemo(() => {
    if (!json) return null;
    const lines = json.split("\n").length;
    return {
      lines,
      gutter: Array.from({ length: lines }, (_, i) => i + 1).join("\n"),
      size: formatBytes(new TextEncoder().encode(json).length),
    };
  }, [json]);

  const handleCopy = async () => {
    if (!json) return;
    await navigator.clipboard.writeText(json);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  if (error) {
    return (
      <div className="output-state">
        <div className="output-error">
          <div className="output-error-head">
            <AlertIcon size={16} />
            <strong>generate() threw an error</strong>
          </div>
          <pre>{error}</pre>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onRegenerate}
          >
            <RefreshIcon size={13} /> Try again
          </button>
        </div>
      </div>
    );
  }

  if (!json || !stats) {
    return (
      <div className="output-state">
        <div className="output-empty">
          <span className="state-icon">
            <CodeIcon size={18} />
          </span>
          <p>No output yet</p>
          <span>
            Press <strong>Generate JSON</strong> to preview the template output.
          </span>
        </div>
      </div>
    );
  }

  const issueCount = validationIssues?.length ?? 0;
  const isValid = validationIssues !== null && issueCount === 0;

  return (
    <div className="json-viewer">
      <div className="json-toolbar">
        <div className="json-status">
          {validationIssues !== null &&
            (isValid ? (
              <span className="badge badge-ok">
                <CheckIcon size={12} /> Valid schema
              </span>
            ) : (
              <span className="badge badge-warn">
                <AlertIcon size={12} /> {issueCount}{" "}
                {issueCount === 1 ? "issue" : "issues"}
              </span>
            ))}
          <span className="json-meta">
            {stats.lines} lines · {stats.size}
          </span>
        </div>
        <div className="json-actions">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onRegenerate}
            title="Re-run generate() to roll new random secrets"
          >
            <RefreshIcon size={13} /> Re-roll
          </button>
          <button
            type="button"
            className={`btn btn-sm ${copied ? "btn-success" : "btn-secondary"}`}
            onClick={handleCopy}
          >
            {copied ? (
              <>
                <CheckIcon size={13} /> Copied
              </>
            ) : (
              <>
                <CopyIcon size={13} /> Copy JSON
              </>
            )}
          </button>
        </div>
      </div>

      {validationIssues && issueCount > 0 && (
        <details className="validation-banner" open={issueCount <= 3}>
          <summary>
            <AlertIcon size={13} />
            Schema validation found {issueCount}{" "}
            {issueCount === 1 ? "issue" : "issues"}
          </summary>
          <ul>
            {validationIssues.slice(0, 8).map((issue, i) => (
              <li key={i}>
                <code>{issue.path || "(root)"}</code>
                <span>{issue.message}</span>
              </li>
            ))}
            {issueCount > 8 && (
              <li className="muted">…and {issueCount - 8} more</li>
            )}
          </ul>
        </details>
      )}

      <div className="json-scroll">
        <pre className="json-gutter" aria-hidden="true">
          {stats.gutter}
        </pre>
        <pre className="json-code">{highlighted}</pre>
      </div>
    </div>
  );
};
