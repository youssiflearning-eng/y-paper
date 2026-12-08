import { dashboardTour } from "@/content";
import { MarkHighlight } from "@/components/ui/MarkHighlight";
import { Sidebar } from "@/components/dashboard/Sidebar";
import { DashboardBoard } from "@/components/dashboard/DashboardBoard";

/** Dashboard tour — labelled "Preview", with handwritten margin notes. */
export function DashboardTour() {
  return (
    <section id="tour" className="section bg-white">
      <div className="wrap">
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
          <div className="max-w-2xl">
            <h2 className="section-title">
              {dashboardTour.headingLead}
              <MarkHighlight>{dashboardTour.headingMarked}</MarkHighlight>
            </h2>
            <p className="lead mt-4">{dashboardTour.sub}</p>
          </div>
          <span className="chip chip--outline mt-1">
            {dashboardTour.badge}
          </span>
        </div>

        <div className="sheet sheet--plain sheet--blush mt-10 p-3">
          <div className="grid min-w-0 overflow-hidden rounded-[10px] border border-blush-border bg-white md:grid-cols-[212px_1fr]">
            <Sidebar
              active="dashboard"
              interactive={false}
              className="hidden border-r border-blush-border md:flex"
            />
            <div className="min-w-0 p-4 sm:p-5">
              <DashboardBoard withNotes />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
