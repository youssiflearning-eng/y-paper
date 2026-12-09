import Link from "next/link";
import { GlassShowcase } from "@/components/ui/GlassShowcase";
export default function GlassPage(){return <main className="v3-design"><div className="v3-design-inner"><Link className="v3-text-button" href="/design">← Design system</Link><p className="v3-kicker">DESIGN SYSTEM / GLASS</p><h1>A material, not a blur.</h1><p className="v3-muted">A single surface against different backdrops. Chromium can use edge refraction; other engines use the finished CSS fallback.</p><GlassShowcase/></div></main>}
