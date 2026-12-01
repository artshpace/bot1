"use client";

import { useState } from "react";

export function ExpandableText({ text, collapsedLines = 3 }: { text: string; collapsedLines?: number }) {
  const [expanded, setExpanded] = useState(false);
  const isLong = text.length > 180;
  return (
    <div>
      <p
        className="whitespace-pre-line text-sm leading-relaxed text-foreground/85"
        style={!expanded && isLong ? { display: "-webkit-box", WebkitLineClamp: collapsedLines, WebkitBoxOrient: "vertical", overflow: "hidden" } : undefined}
      >
        {text}
      </p>
      {isLong && (
        <button type="button" onClick={() => setExpanded((v) => !v)} className="mt-1 text-sm font-medium text-muted hover:text-foreground">
          {expanded ? "Свернуть" : "Подробнее"}
        </button>
      )}
    </div>
  );
}
