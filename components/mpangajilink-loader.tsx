export function MpangajiLinkLoader({
  label = "Inapakia...",
  compact = false,
}: {
  label?: string;
  compact?: boolean;
}) {
  return (
    <div
      aria-label={label}
      className={`mpangajilink-loader${compact ? " mpangajilink-loader-compact" : ""}`}
      role="status"
    >
      <span aria-hidden="true" className="loader-logo-wrap">
        <span className="loader-logo">
          <svg fill="none" viewBox="0 0 24 24">
            <path d="M3 21h18M5 21V5l7-3 7 3v16M9 9h.01M15 9h.01M9 13h.01M15 13h.01M10 21v-4h4v4" />
          </svg>
        </span>
      </span>
      <span className="loader-copy">
        <strong>MpangajiLink</strong>
        <span>{label}</span>
      </span>
    </div>
  );
}
