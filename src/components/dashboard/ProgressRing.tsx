"use client";

import { useInView } from "@/components/ui/useInView";

type ProgressRingProps = {
  value: number;
  label: string;
  size?: number;
  strokeWidth?: number;
  showLabel?: boolean;
};

/** Syllabus progress ring — fills when scrolled into view. */
export function ProgressRing({
  value,
  label,
  size = 96,
  strokeWidth = 8,
  showLabel = true,
}: ProgressRingProps) {
  const { ref, inView } = useInView<HTMLDivElement>({ threshold: 0.5 });
  const clamped = Math.max(0, Math.min(100, value));

  return (
    <div ref={ref} className="flex flex-col items-center gap-2">
      <div
        className="relative inline-flex items-center justify-center"
        style={{ width: size, height: size }}
        role="img"
        aria-label={`${label}: ${clamped}% covered`}
      >
        <svg
          viewBox="0 0 100 100"
          className="h-full w-full -rotate-90"
          aria-hidden="true"
          focusable="false"
        >
          <circle
            cx="50"
            cy="50"
            r="42"
            fill="none"
            stroke="#efd9db"
            strokeWidth={strokeWidth}
          />
          <circle
            cx="50"
            cy="50"
            r="42"
            fill="none"
            stroke="#5d022a"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray={100}
            strokeDashoffset={inView ? 100 - clamped : 100}
            style={{
              transition: "stroke-dashoffset 1.1s cubic-bezier(0.65, 0, 0.35, 1)",
            }}
          />
        </svg>
        <span className="absolute text-sm font-semibold tabular-nums">
          {clamped}%
        </span>
      </div>
      {showLabel && (
        <span className="text-xs font-medium text-burgundy/70">{label}</span>
      )}
    </div>
  );
}
