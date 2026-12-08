/** Handwritten Y-Paper wordmark shared by the public site and study app. */
export function Logo({
  className,
  light = false,
}: {
  className?: string;
  light?: boolean;
}) {
  const color = light ? "#FEF0F0" : "#5D022A";
  return (
    <svg
      aria-label="Y-Paper"
      role="img"
      viewBox="0 0 178 48"
      fill="none"
      className={className ?? "w-28"}
      xmlns="http://www.w3.org/2000/svg"
    >
      <text x="4" y="35" fill={color} fontFamily="Caveat Variable, cursive" fontSize="38" fontWeight="650" letterSpacing="-1.2">Y-Paper</text>
      <path d="M10 41c25 3 48 2 67-2" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
      <path d="M14 44c18 1 34 0 48-2" stroke={color} strokeOpacity=".58" strokeWidth=".9" strokeLinecap="round" />
    </svg>
  );
}
