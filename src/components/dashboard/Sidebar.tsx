"use client";

import { appPreview } from "@/content";
import { Logo } from "@/components/ui/Logo";

export type PreviewView = "dashboard" | "subjects" | "subject" | "topics" | "timed" | "tools";

export type NavIconName = "dashboard" | "subjects" | "topics" | "timed" | "tools";

const ICON_PATHS: Record<NavIconName, string[]> = {
  dashboard: ["M4 4 h7 v7 h-7 z", "M13 4 h7 v4 h-7 z", "M13 10 h7 v10 h-7 z", "M4 13 h7 v7 h-7 z"],
  subjects: ["M5 4 h6 a2 2 0 0 1 2 2 v14 a2 2 0 0 0 -2 -2 h-6 z", "M19 4 h-6 a2 2 0 0 0 -2 2 v14 a2 2 0 0 1 2 -2 h6 z"],
  topics: ["M9 6 h11", "M9 12 h11", "M9 18 h11", "M4.5 6 h.01", "M4.5 12 h.01", "M4.5 18 h.01"],
  timed: ["M12 3 a9 9 0 1 1 0 18 a9 9 0 1 1 0 -18", "M12 7 v5 l3.5 2.5"],
  tools: ["M4 7 h16", "M4 12 h16", "M4 17 h16", "M9 5 v4", "M15 10 v4", "M7 15 v4"],
};

export function NavIcon({ name }: { name: NavIconName }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-[18px] w-[18px] shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {ICON_PATHS[name].map((d, i) => (
        <path key={i} d={d} />
      ))}
    </svg>
  );
}

type SidebarProps = {
  active: PreviewView;
  onNavigate?: (view: PreviewView) => void;
  /** Static picture of a sidebar for the landing tour when false. */
  interactive?: boolean;
  className?: string;
};

/** Desktop sidebar. Interactive in the app preview, static in the tour. */
export function Sidebar({
  active,
  onNavigate,
  interactive = true,
  className = "",
}: SidebarProps) {
  const items = appPreview.nav;

  const inner = items.map((item) => {
    const isActive = active === item.id || (active === "subject" && item.id === "subjects");
    const icon = <NavIcon name={item.id as NavIconName} />;

    if (!interactive) {
      return (
        <li key={item.id}>
          <span
            className={`nav-item cursor-default ${isActive ? "nav-item--active" : ""}`}
            aria-current={isActive ? "page" : undefined}
          >
            {icon}
            {item.label}
          </span>
        </li>
      );
    }

    return (
      <li key={item.id}>
        <button
          type="button"
          className={`nav-item ${isActive ? "nav-item--active" : ""}`}
          aria-current={isActive ? "page" : undefined}
          onClick={() => onNavigate?.(item.id as PreviewView)}
        >
          {icon}
          {item.label}
        </button>
      </li>
    );
  });

  return (
    <nav
      aria-label={interactive ? "Dashboard" : "Dashboard sidebar preview"}
      className={`flex-col border-r border-blush-border bg-white ${className}`}
    >
      <div className="border-b border-blush-border px-4 py-4">
        <Logo />
      </div>
      <ul className="flex-1 space-y-1 p-3">{inner}</ul>
      <div className="border-t border-blush-border px-4 py-3 text-sm text-burgundy/70">
        {appPreview.sidebarStudent}
      </div>
    </nav>
  );
}
