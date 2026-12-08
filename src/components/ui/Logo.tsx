import Image from "next/image";

/** Shared SVG wordmark for the public site and authenticated app. */
export function Logo({
  className,
  light = false,
}: {
  className?: string;
  light?: boolean;
}) {
  return (
    <Image
      src={light ? "/brand/y-paper-logo-light.svg" : "/brand/y-paper-logo.svg"}
      alt="Y-Paper"
      width={178}
      height={42}
      priority
      className={className ?? "w-28"}
    />
  );
}
