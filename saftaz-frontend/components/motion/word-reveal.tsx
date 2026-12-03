import { createElement } from "react";

/**
 * Renders text as individual words so the motion provider can light them up one by one
 * while the block scrolls through the viewport (Apple-style statement text).
 * Without JS / with reduced motion every word is simply fully visible.
 */
export function WordReveal({
  text,
  as = "p",
  className,
}: {
  text: string;
  as?: "p" | "h2" | "h3" | "span";
  className?: string;
}) {
  const words = text.trim().split(/\s+/);
  return createElement(
    as,
    { className, "data-words": "" },
    words.map((w, i) => (
      <span key={i}>
        <span className="w">{w}</span>
        {i < words.length - 1 ? " " : null}
      </span>
    )),
  );
}
