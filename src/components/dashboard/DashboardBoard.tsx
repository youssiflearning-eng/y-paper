import { dashboardTour } from "@/content";
import { CountdownStrip } from "./CountdownStrip";
import { ContinueCard } from "./ContinueCard";
import { ProgressRing } from "./ProgressRing";
import { Heatmap } from "./Heatmap";
import { RecentMarks } from "./RecentMarks";

type DashboardBoardProps = {
  /** Landing-page tour adds handwritten margin notes. */
  withNotes?: boolean;
  /** Provide to make "Resume" a button (app preview) instead of a link. */
  onResume?: () => void;
};

function PanelTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="text-sm font-semibold">{children}</h3>;
}

/**
 * The dashboard body: countdown strip, continue card, progress rings,
 * topic heatmap and recent marks. Shared by the landing tour and the
 * app preview.
 */
export function DashboardBoard({
  withNotes = false,
  onResume,
}: DashboardBoardProps) {
  const notes = dashboardTour.notes;

  const note = (text: string) =>
    withNotes ? (
      <span className="font-hand text-2xl leading-tight text-burgundy">
        {text}
      </span>
    ) : null;

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1">
          <CountdownStrip />
        </div>
        {note(notes.countdown)}
      </div>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        <div className="min-w-0 flex-1">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <div className="min-w-0 flex-1">
              <ContinueCard onResume={onResume} />
            </div>
            {note(notes.continueNote)}
          </div>

          <div className="sheet mt-4 py-4 pr-4 pl-12 sm:py-5 sm:pr-5 sm:pl-14">
            <PanelTitle>{dashboardTour.heatmapTitle}</PanelTitle>
            <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <Heatmap />
              </div>
              {note(notes.heatmap)}
            </div>
          </div>
        </div>

        <div className="min-w-0 w-full lg:w-64 lg:shrink-0">
          <div className="sheet py-4 pr-4 pl-12 sm:py-5 sm:pr-5 sm:pl-14">
            <PanelTitle>{dashboardTour.ringsLabel}</PanelTitle>
            <div className="mt-4 flex flex-wrap items-start justify-around gap-4">
              {dashboardTour.rings.map((ring) => (
                <ProgressRing
                  key={ring.subject}
                  value={ring.value}
                  label={ring.subject}
                  size={78}
                  strokeWidth={9}
                />
              ))}
            </div>
          </div>

          <div className="sheet mt-4 py-4 pr-4 pl-12 sm:py-5 sm:pr-5 sm:pl-14">
            <PanelTitle>{dashboardTour.recentMarksTitle}</PanelTitle>
            <div className="mt-3">
              <RecentMarks />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
