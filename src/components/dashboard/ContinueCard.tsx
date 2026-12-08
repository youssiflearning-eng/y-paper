import Link from "next/link";
import { dashboardTour } from "@/content";

type ContinueCardProps = {
  onResume?: () => void;
};

/** "Continue" card — resume the last paper where it stopped. */
export function ContinueCard({ onResume }: ContinueCardProps) {
  const card = dashboardTour.continueCard;

  return (
    <div className="sheet sheet--blush py-4 pr-4 pl-12 sm:py-5 sm:pr-5 sm:pl-14">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-semibold text-burgundy/70">
          {card.label}
        </span>
        <span className="text-xs font-medium tabular-nums text-burgundy/70">
          {card.progress}%
        </span>
      </div>

      <p className="mt-1.5 font-semibold">
        {card.subject} · {card.paper}
      </p>
      <p className="text-sm text-burgundy/70">{card.question}</p>

      <div
        className="mt-3 h-2 overflow-hidden rounded-full border border-blush-border bg-white"
        role="progressbar"
        aria-valuenow={card.progress}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${card.subject} ${card.paper}`}
      >
        <div
          className="h-full rounded-full bg-burgundy"
          style={{ width: `${card.progress}%` }}
        />
      </div>

      {onResume ? (
        <button type="button" onClick={onResume} className="btn btn-primary btn-sm mt-4">
          {card.action}
        </button>
      ) : (
        <Link href="/app-preview" className="btn btn-primary btn-sm mt-4">
          {card.action}
        </Link>
      )}
    </div>
  );
}
