export const glassTokens = {
  color: {
    burgundy: "#5D022A",
    blush: "#FEF0F0",
    deepWine: "#2A0113",
    white: "#FFFFFF",
    red: "#FF0037",
    green: "#00FF69",
    blue: "#2350FF",
  },
  colorRgb: {
    burgundy: "93 2 42",
    blush: "254 240 240",
    deepWine: "42 1 19",
    white: "255 255 255",
    redFringe: "255 0 55",
    greenFringe: "0 255 105",
    blueFringe: "35 80 255",
  },
  optics: {
    defaultIor: 1.5,
    defaultBezel: 18,
    controlBezel: 10,
    defaultThickness: 10,
    defaultDispersion: 0.68,
    defaultSpecular: 0.72,
    maxDispersion: 0.1,
    maxRefractionBlur: 0,
    fallbackBlur: 4,
    maxMapPixels: 768,
    maxDpr: 2,
  },
  radius: {
    control: 16,
    card: 28,
    orb: 999,
  },
  spring: {
    pressScale: 0.975,
    pressDuration: 240,
    activeSlideDuration: 420,
    curve: "cubic-bezier(.22, 1.65, .44, 1)",
  },
  shadow: {
    ambient: "0 16px 42px rgba(42, 1, 19, .18)",
    rim: "inset 0 1px 0 rgba(255,255,255,.5), inset 0 -1px 0 rgba(42,1,19,.12)",
  },
} as const;

export const glassTokenStyles = `
:root {
  --glass-burgundy: ${glassTokens.color.burgundy};
  --glass-blush: ${glassTokens.color.blush};
  --glass-deep-wine: ${glassTokens.color.deepWine};
  --glass-paper-white: ${glassTokens.color.white};
  --glass-red-fringe: ${glassTokens.color.red};
  --glass-green-fringe: ${glassTokens.color.green};
  --glass-blue-fringe: ${glassTokens.color.blue};
  --glass-burgundy-rgb: ${glassTokens.colorRgb.burgundy};
  --glass-blush-rgb: ${glassTokens.colorRgb.blush};
  --glass-deep-wine-rgb: ${glassTokens.colorRgb.deepWine};
  --glass-white-rgb: ${glassTokens.colorRgb.white};
  --glass-red-fringe-rgb: ${glassTokens.colorRgb.redFringe};
  --glass-green-fringe-rgb: ${glassTokens.colorRgb.greenFringe};
  --glass-blue-fringe-rgb: ${glassTokens.colorRgb.blueFringe};
  --glass-ior: ${glassTokens.optics.defaultIor};
  --glass-bezel: ${glassTokens.optics.defaultBezel}px;
  --glass-bezel-control: ${glassTokens.optics.controlBezel}px;
  --glass-thickness: ${glassTokens.optics.defaultThickness}px;
  --glass-dispersion: ${glassTokens.optics.defaultDispersion};
  --glass-specular: ${glassTokens.optics.defaultSpecular};
  --glass-fallback-blur: ${glassTokens.optics.fallbackBlur}px;
  --glass-map-limit: ${glassTokens.optics.maxMapPixels}px;
  --glass-radius-control: ${glassTokens.radius.control}px;
  --glass-radius-card: ${glassTokens.radius.card}px;
  --glass-radius-orb: ${glassTokens.radius.orb}px;
  --glass-press-scale: ${glassTokens.spring.pressScale};
  --glass-press-duration: ${glassTokens.spring.pressDuration}ms;
  --glass-slide-duration: ${glassTokens.spring.activeSlideDuration}ms;
  --glass-spring-curve: ${glassTokens.spring.curve};
  --glass-shadow-ambient: ${glassTokens.shadow.ambient};
  --glass-shadow-rim: ${glassTokens.shadow.rim};
}
`;

export type GlassTier = "A" | "B" | "C";
export type GlassVariant = "pill" | "card" | "circle" | "lens";
