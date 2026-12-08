import { dashboardTour } from "@/content";

/** Burgundy countdown strip — days until the next exams. */
export function CountdownStrip() {
  const { label, days, date } = dashboardTour.countdown;

  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 rounded-[12px] bg-burgundy px-5 py-4 text-white">
      <div>
        <p className="text-sm text-white/80">{label}</p>
        <p className="text-3xl leading-tight font-semibold tabular-nums">
          {days}{" "}
          <span className="text-base font-medium">days</span>
        </p>
      </div>
      <p className="text-sm text-white/85">{date}</p>
    </div>
  );
}
