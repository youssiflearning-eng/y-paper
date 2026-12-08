import { dashboardTour } from "@/content";
import data from "@/data/app-preview.json";

const LEVELS = [
  "rgb(93 2 42 / 0)",
  "rgb(93 2 42 / 0.18)",
  "rgb(93 2 42 / 0.38)",
  "rgb(93 2 42 / 0.62)",
  "rgb(93 2 42 / 1)",
] as const;

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** Practice heatmap — burgundy tints, 4 weeks × 7 days. */
export function Heatmap() {
  const cells = data.heatmap;

  return (
    <div>
      <div className="grid w-full grid-cols-7 gap-1.5" aria-hidden="true">
        {cells.map((value, i) => (
          <span
            key={i}
            className="aspect-square w-full max-w-[22px] rounded-[4px]"
            style={{ backgroundColor: LEVELS[value] ?? LEVELS[0] }}
          />
        ))}
      </div>

      <p className="sr-only">
        {dashboardTour.heatmapSummary} Busiest day:{" "}
        {WEEKDAYS[cells.indexOf(Math.max(...cells))]}.
      </p>

      <div className="mt-3 flex items-center gap-2 text-xs text-burgundy/70">
        <span>{dashboardTour.heatmapLegend[0]}</span>
        <span
          className="h-3 w-3 rounded-[3px]"
          style={{ backgroundColor: LEVELS[1] }}
          aria-hidden="true"
        />
        <span
          className="h-3 w-3 rounded-[3px]"
          style={{ backgroundColor: LEVELS[2] }}
          aria-hidden="true"
        />
        <span
          className="h-3 w-3 rounded-[3px]"
          style={{ backgroundColor: LEVELS[3] }}
          aria-hidden="true"
        />
        <span
          className="h-3 w-3 rounded-[3px]"
          style={{ backgroundColor: LEVELS[4] }}
          aria-hidden="true"
        />
        <span>{dashboardTour.heatmapLegend[1]}</span>
      </div>
    </div>
  );
}
