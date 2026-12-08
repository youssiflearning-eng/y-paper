import { dashboardTour } from "@/content";
import { PenMark } from "@/components/ui/PenMark";

/** Recent marks — scores in handwriting, with a drawn tick. */
export function RecentMarks() {
  return (
    <ul className="divide-y divide-blush-border">
      {dashboardTour.recentMarks.map((mark) => (
        <li
          key={mark.label}
          className="flex items-center justify-between gap-4 py-2.5 first:pt-0 last:pb-0"
        >
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{mark.label}</p>
            <p className="text-xs text-burgundy/70">{mark.date}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="font-hand text-2xl leading-none font-bold">
              {mark.score}%
            </span>
            <PenMark variant="tick" className="h-4 w-4" />
          </div>
        </li>
      ))}
    </ul>
  );
}
