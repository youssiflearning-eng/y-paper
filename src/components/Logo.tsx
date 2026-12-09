import Image from "next/image";

type Props = {
  height?: number;
  tone?: "indigo" | "white" | "mint";
  className?: string;
  priority?: boolean;
};

export function Logo({ height = 30, tone = "indigo", className, priority }: Props) {
  return (
    <span className={`wordmark ${className ?? ""}`} style={{ ["--mark-h" as string]: `${height}px` }}>
      <Image
        src={`/brand/logo-${tone}.png`}
        alt="y-Paper"
        width={1331}
        height={522}
        priority={priority}
        style={{ height, width: "auto" }}
      />
    </span>
  );
}
