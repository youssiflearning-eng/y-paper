import type { ReactNode, SVGProps } from "react";

export function GoogleG({ size = 18, ...rest }: { size?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden {...rest}>
      <path
        fill="#4285F4"
        d="M45.12 24.5c0-1.56-.14-3.06-.4-4.5H24v8.51h11.84c-.51 2.75-2.06 5.08-4.39 6.64v5.52h7.11c4.16-3.83 6.56-9.47 6.56-16.17z"
      />
      <path
        fill="#34A853"
        d="M24 46c5.94 0 10.92-1.97 14.56-5.33l-7.11-5.52c-1.97 1.32-4.49 2.1-7.45 2.1-5.73 0-10.58-3.87-12.31-9.07H4.34v5.7C7.96 41.07 15.4 46 24 46z"
      />
      <path
        fill="#FBBC05"
        d="M11.69 28.18c-.44-1.32-.69-2.73-.69-4.18s.25-2.86.69-4.18v-5.7H4.34A21.99 21.99 0 0 0 2 24c0 3.55.85 6.91 2.34 9.88l7.35-5.7z"
      />
      <path
        fill="#EA4335"
        d="M24 10.75c3.23 0 6.13 1.11 8.41 3.29l6.31-6.31C34.91 4.18 29.93 2 24 2 15.4 2 7.96 6.93 4.34 14.12l7.35 5.7c1.73-5.2 6.58-9.07 12.31-9.07z"
      />
    </svg>
  );
}

export function Chevron({ open }: { open?: boolean }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      aria-hidden
      style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform 320ms cubic-bezier(.22,1,.36,1)" }}
    >
      <path d="M3.5 6l4.5 4.5L12.5 6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Tick({ size = 13 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden>
      <path d="M2.5 8.5l3.5 3.5 7.5-8" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Cross({ size = 13 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden>
      <path d="M3 3l10 10M13 3L3 13" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
    </svg>
  );
}

export function NotEqual({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden>
      <path d="M5 2L3 14M13 2l-2 12M2.5 6h11M2 10h11" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function Dash({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden>
      <path d="M3 8h10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function Warn({ size = 13 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden>
      <path d="M8 2.6v6.2" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
      <circle cx="8" cy="12.6" r="1.15" fill="currentColor" />
    </svg>
  );
}

export function PlusMinus({ open }: { open?: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform 320ms cubic-bezier(.22,1,.36,1)" }}>
      <path d="M2.5 8h11" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M8 2.5v11" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" style={{ opacity: open ? 0 : 1, transition: "opacity 160ms linear" }} />
    </svg>
  );
}

type IconProps = { size?: number; strokeWidth?: number };

function Glyph({ size = 16, strokeWidth = 1.8, children }: IconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {children}
    </svg>
  );
}

/** A pencil, nib down, drawn so the tip reads at 13px. */
export function PenIcon({ size = 16, strokeWidth = 1.7 }: IconProps) {
  return (
    <Glyph size={size} strokeWidth={strokeWidth}>
      <path d="M4 20h4L20 8a2.83 2.83 0 0 0-4-4L4 16v4Z" />
      <path d="M14.5 5.5 18.5 9.5" />
      <path d="M4 20 8 16" opacity="0.55" />
    </Glyph>
  );
}

/** Four arrows out from the centre: the page moves, the ink stays. */
export function HandIcon({ size = 16, strokeWidth = 1.7 }: IconProps) {
  return (
    <Glyph size={size} strokeWidth={strokeWidth}>
      <path d="M12 3v18M3 12h18" />
      <path d="m8 7 4-4 4 4M8 17l4 4 4-4M7 8l-4 4 4 4M17 8l4 4-4 4" />
    </Glyph>
  );
}

/** A capital T with a baseline: typed text in handwriting. */
export function TextIcon({ size = 16, strokeWidth = 1.7 }: IconProps) {
  return (
    <Glyph size={size} strokeWidth={strokeWidth}>
      <path d="M4 6.5V5h16v1.5" />
      <path d="M12 5v15" />
      <path d="M9 20h6" />
    </Glyph>
  );
}

/** An eraser resting on the line it is about to clear. */
export function EraserIcon({ size = 16, strokeWidth = 1.7 }: IconProps) {
  return (
    <Glyph size={size} strokeWidth={strokeWidth}>
      <path d="M8.5 21H21" />
      <path d="M7 21 2.7 16.7a2 2 0 0 1 0-2.8l9.6-9.6a2 2 0 0 1 2.8 0l4.3 4.3a2 2 0 0 1 0 2.8L14 21" />
      <path d="m5 14 6 6" />
    </Glyph>
  );
}

export function UndoIcon({ size = 16, strokeWidth = 1.8 }: IconProps) {
  return (
    <Glyph size={size} strokeWidth={strokeWidth}>
      <path d="M9 14 4 9l5-5" />
      <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
    </Glyph>
  );
}

export function ZoomIcon({ size = 16, strokeWidth = 1.8 }: IconProps) {
  return (
    <Glyph size={size} strokeWidth={strokeWidth}>
      <circle cx="10.5" cy="10.5" r="7" />
      <path d="m21 21-4.9-4.9" />
      <path d="M7.8 10.5h5.4M10.5 7.8v5.4" />
    </Glyph>
  );
}

export function ArrowRight({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden>
      <path d="M3.5 10h12M11 5.5l4.5 4.5L11 14.5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SearchIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden>
      <circle cx="9" cy="9" r="5.4" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M13 13l4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function DownloadIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden>
      <path d="M10 3v9M6.4 8.8L10 12.4l3.6-3.6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4 14.4v1.6h12v-1.6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export function HomeIcon({ size = 16, strokeWidth = 1.8 }: IconProps) {
  return (
    <Glyph size={size} strokeWidth={strokeWidth}>
      <path d="M3.5 10.5 12 3.5l8.5 7" />
      <path d="M5.5 9.5V20h13V9.5" />
      <path d="M10 20v-5.5h4V20" />
    </Glyph>
  );
}

export function PapersIcon({ size = 16, strokeWidth = 1.8 }: IconProps) {
  return (
    <Glyph size={size} strokeWidth={strokeWidth}>
      <path d="M6 3h8l4 4v14H6z" />
      <path d="M14 3v4h4" />
      <path d="M9.5 12h5M9.5 15.5h5" />
    </Glyph>
  );
}

export function MarkedIcon({ size = 16, strokeWidth = 1.8 }: IconProps) {
  return (
    <Glyph size={size} strokeWidth={strokeWidth}>
      <path d="M20.5 6.5 9.5 17.5 4 12" />
    </Glyph>
  );
}

export function CreditsIcon({ size = 16, strokeWidth = 1.8 }: IconProps) {
  return (
    <Glyph size={size} strokeWidth={strokeWidth}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M14.5 9.2a3 3 0 0 0-5 2.1c0 2.4 2.6 2.2 2.6 4a2.4 2.4 0 0 1-4 .8" />
    </Glyph>
  );
}
