/**
 * The icons.
 *
 * Drawn by hand on a 24px grid with a 1.6 stroke and round joins, so the whole
 * product has one line weight and one hand. They inherit `currentColor`, which
 * is how a burgundy icon on white and a white icon on black are the same file.
 *
 * Nothing here is a library: no icon package, no icon font, no sprite request.
 * An icon is a path, and a path weighs nothing.
 */

export interface IconProps {
  size?: number;
  className?: string;
  strokeWidth?: number;
}

function Svg({
  size = 18,
  className,
  strokeWidth = 1.6,
  children,
  fill = 'none',
}: IconProps & { children: React.ReactNode; fill?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={fill}
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

/** A nib, pressed to the page: the pen. */
export function PenIcon({ size, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <path d="M4.5 19.5 6 15l9.6-9.6a2.1 2.1 0 0 1 3 3L9 18l-4.5 1.5Z" />
      <path d="M14.4 6.6l3 3" />
    </Svg>
  );
}

/** The eraser: a rounded block, tilted, with the line it lifts. */
export function EraserIcon({ size, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <path d="M8.6 20.2h11" />
      <path d="M13.4 4.9l5.7 5.7a1.6 1.6 0 0 1 0 2.3l-5.6 5.6H8.2l-3.3-3.3a1.6 1.6 0 0 1 0-2.3l6.2-6.2a1.6 1.6 0 0 1 2.3 0Z" />
      <path d="M9.4 9l5.6 5.6" />
    </Svg>
  );
}

/** One stroke turned back. */
export function UndoIcon({ size, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <path d="M4 9h10a5.5 5.5 0 0 1 0 11H8" />
      <path d="M7.5 5.5 4 9l3.5 3.5" />
    </Svg>
  );
}

/** A tick, in a ring: a mark given. */
export function CheckIcon({ size, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <circle cx="12" cy="12" r="8.6" />
      <path d="M8.4 12.4l2.5 2.5 4.7-5.2" />
    </Svg>
  );
}

/** A cross, in a ring: a mark lost. */
export function CrossIcon({ size, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <circle cx="12" cy="12" r="8.6" />
      <path d="M9.2 9.2l5.6 5.6M14.8 9.2l-5.6 5.6" />
    </Svg>
  );
}

export function PlusIcon({ size, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <path d="M12 5.5v13M5.5 12h13" />
    </Svg>
  );
}

export function MinusIcon({ size, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <path d="M5.5 12h13" />
    </Svg>
  );
}

export function RotateIcon({ size, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <path d="M20 12a8 8 0 1 1-2.6-5.9" />
      <path d="M20 4.4V9h-4.6" />
    </Svg>
  );
}

export function DownloadIcon({ size, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <path d="M12 4v11" />
      <path d="M8 11.4l4 4 4-4" />
      <path d="M4.6 18.6h14.8" />
    </Svg>
  );
}

export function ArrowRightIcon({ size, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <path d="M4.6 12h14" />
      <path d="M13.4 6.9l5.1 5.1-5.1 5.1" />
    </Svg>
  );
}

export function ArrowLeftIcon({ size, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <path d="M19.4 12h-14" />
      <path d="M10.6 6.9 5.5 12l5.1 5.1" />
    </Svg>
  );
}

export function ArrowUpRightIcon({ size, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <path d="M7 17 17 7" />
      <path d="M8.4 7H17v8.6" />
    </Svg>
  );
}

/** A sealed file: a page with a folded corner. */
export function PageIcon({ size, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <path d="M14 3.6H7.2a2 2 0 0 0-2 2v12.8a2 2 0 0 0 2 2h9.6a2 2 0 0 0 2-2V8.4L14 3.6Z" />
      <path d="M13.8 3.8v4.4h4.4" />
    </Svg>
  );
}

/** A stack of pages, counted. */
export function StackIcon({ size, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <path d="M12 3.4 3.6 7.6 12 11.8l8.4-4.2L12 3.4Z" />
      <path d="M4.6 12.2 12 15.9l7.4-3.7" />
      <path d="M4.6 16.4 12 20.1l7.4-3.7" />
    </Svg>
  );
}

/** A clock: the day, turning over. */
export function ClockIcon({ size, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <circle cx="12" cy="12" r="8.4" />
      <path d="M12 7.6V12l3 1.8" />
    </Svg>
  );
}

/** A bolt: a page marked, at once. */
export function BoltIcon({ size, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <path d="M13.2 3.2 5.4 13.4h5.2l-.8 7.4 7.8-10.2h-5.2l.8-7.4Z" />
    </Svg>
  );
}

/** A lock: the paper stays private. */
export function LockIcon({ size, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <rect x="4.8" y="10.4" width="14.4" height="9.4" rx="2" />
      <path d="M8.4 10.4V7.8a3.6 3.6 0 0 1 7.2 0v2.6" />
    </Svg>
  );
}

/** An eye with a line through it: nothing is stored. */
export function EyeOffIcon({ size, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <path d="M4 12s3-5.4 8-5.4S20 12 20 12s-3 5.4-8 5.4S4 12 4 12Z" />
      <path d="M9.6 14.4a3.2 3.2 0 0 0 4.5-4.5" />
      <path d="M4.4 4.4l15.2 15.2" />
    </Svg>
  );
}

/** A flame: a streak. */
export function FlameIcon({ size, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <path d="M12 3.4c.4 2.6 1.6 3.9 3.1 5.4A6.2 6.2 0 0 1 18.3 13a6.3 6.3 0 1 1-12.6 0c0-1.7.7-3.2 1.9-4.4.5 1.2 1.2 1.9 2.2 2.3-.3-3.2.8-5.6 2.2-7.5Z" />
    </Svg>
  );
}

/** A target: what is being aimed at. */
export function TargetIcon({ size, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <circle cx="12" cy="12" r="8.4" />
      <circle cx="12" cy="12" r="4.6" />
      <circle cx="12" cy="12" r="0.9" fill="currentColor" stroke="none" />
    </Svg>
  );
}

/** A grid: the whole catalogue. */
export function GridIcon({ size, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <rect x="4.2" y="4.2" width="6.4" height="6.4" rx="1.4" />
      <rect x="13.4" y="4.2" width="6.4" height="6.4" rx="1.4" />
      <rect x="4.2" y="13.4" width="6.4" height="6.4" rx="1.4" />
      <rect x="13.4" y="13.4" width="6.4" height="6.4" rx="1.4" />
    </Svg>
  );
}

export function UserIcon({ size, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <circle cx="12" cy="8.4" r="3.7" />
      <path d="M4.8 20.2a7.4 7.4 0 0 1 14.4 0" />
    </Svg>
  );
}

export function SettingsIcon({ size, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.2 14.2a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7 1.1v.2a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-2.8-1.1l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0-1.1-2.7H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.1-2.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 2.7 1.1l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1h.2a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1Z" />
    </Svg>
  );
}

export function SignOutIcon({ size, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <path d="M14.4 4.6H6.6a2 2 0 0 0-2 2v10.8a2 2 0 0 0 2 2h7.8" />
      <path d="M15.6 8.6 19 12l-3.4 3.4" />
      <path d="M19 12H9.4" />
    </Svg>
  );
}

export function CloseIcon({ size, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <path d="M6.2 6.2l11.6 11.6M17.8 6.2 6.2 17.8" />
    </Svg>
  );
}

export function ChevronDownIcon({ size, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <path d="m7 10 5 5 5-5" />
    </Svg>
  );
}
