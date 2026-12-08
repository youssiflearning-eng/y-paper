"use client";

import { appPreview } from "@/content";
import { NavIcon, type NavIconName, type PreviewView } from "./Sidebar";

type BottomTabsProps = {
  active: PreviewView;
  onNavigate: (view: PreviewView) => void;
};

/** Mobile version of the sidebar — fixed bottom tab bar. */
export function BottomTabs({ active, onNavigate }: BottomTabsProps) {
  return (
    <nav
      aria-label={appPreview.bottomTabsLabel}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-blush-border bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="grid grid-cols-5">
        {appPreview.nav.map((item) => {
          const isActive =
            active === item.id || (active === "subject" && item.id === "subjects");
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => onNavigate(item.id as PreviewView)}
                aria-current={isActive ? "page" : undefined}
                className={`flex min-h-14 w-full flex-col items-center justify-center gap-0.5 px-1 pt-2 pb-1.5 text-[11px] ${
                  isActive ? "font-semibold text-burgundy" : "text-burgundy/70"
                }`}
              >
                <NavIcon name={item.id as NavIconName} />
                {item.label}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
