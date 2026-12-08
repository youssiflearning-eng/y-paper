import { site } from "@/content";

/** Handwritten wordmark with the pen swoosh underneath. */
export function Logo({
  className,
  light = false,
}: {
  className?: string;
  light?: boolean;
}) {
  const ink = light ? "#fef0f0" : "#5d022a";

  return (
    <span
      className={`relative inline-flex flex-col leading-none ${className ?? ""}`}
    >
      <span
        className="font-hand text-[1.7rem] font-bold leading-none"
        style={{ color: ink }}
      >
        {site.logoMark}
      </span>
      <svg
        viewBox="0 0 100 10"
        preserveAspectRatio="none"
        className="mt-0.5 h-1.5 w-full"
        aria-hidden="true"
        focusable="false"
      >
        <path
          d="M3 7 C 30 2, 68 2, 97 6"
          fill="none"
          stroke={ink}
          strokeWidth="2"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </span>
  );
}
