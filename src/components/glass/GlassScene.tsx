"use client";

import { useEffect, useRef, useState, type PointerEvent, type KeyboardEvent } from "react";
import { Logo } from "@/components/ui/Logo";

type Lens = { x: number; y: number; rx: number; ry: number; label: string };

const vertexShader = `
attribute vec2 a_position;
varying vec2 v_uv;
void main() {
  v_uv = a_position * 0.5 + 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
}`;

const fragmentShader = `
precision highp float;
varying vec2 v_uv;
uniform sampler2D u_scene;
uniform vec2 u_resolution;
uniform vec2 u_lens_center[3];
uniform vec2 u_lens_radius[3];
uniform float u_time;
void main() {
  vec2 uv = v_uv;
  vec4 base = texture2D(u_scene, uv);
  vec3 color = base.rgb;
  for (int i = 0; i < 3; i++) {
    vec2 center = u_lens_center[i];
    center.y += sin(u_time * 0.72 + float(i) * 2.1) * 0.004;
    vec2 deltaPx = (uv - center) * u_resolution;
    vec2 radii = u_lens_radius[i];
    float r = length(deltaPx / radii);
    if (r < 1.0) {
      float depth = sqrt(max(0.0, 1.0 - r * r));
      vec2 normal2d = normalize(deltaPx / (radii * radii) + vec2(0.00001));
      float edge = 1.0 - r;
      float refraction = (1.0 - depth) * (0.011 + edge * 0.005);
      vec2 offset = -normal2d * refraction;
      vec2 redUv = clamp(uv + offset * 1.07, 0.002, 0.998);
      vec2 greenUv = clamp(uv + offset, 0.002, 0.998);
      vec2 blueUv = clamp(uv + offset * 0.93, 0.002, 0.998);
      vec3 refracted = vec3(
        texture2D(u_scene, redUv).r,
        texture2D(u_scene, greenUv).g,
        texture2D(u_scene, blueUv).b
      );
      float fresnel = pow(1.0 - depth, 3.0);
      vec2 lightDir = normalize(vec2(-0.68, 0.73));
      float directional = max(0.0, dot(normal2d, lightDir));
      float rim = smoothstep(0.0, 0.09, edge) * (1.0 - smoothstep(0.09, 0.25, edge));
      float fineRim = 1.0 - smoothstep(0.0, 0.035, abs(r - 0.965));
      float highlight = rim * (0.2 + 0.7 * pow(directional, 7.0));
      float opposite = rim * pow(max(0.0, dot(normal2d, -lightDir)), 8.0);
      color = mix(refracted, vec3(1.0), highlight * 0.62 + fineRim * 0.16);
      color *= 1.0 - opposite * 0.1;
      color = mix(color, vec3(1.0), (1.0 - r) * 0.055);
      color += vec3(1.0, 0.82, 0.88) * fresnel * 0.012;
    }
  }
  float grain = fract(sin(dot(floor(uv * u_resolution), vec2(12.9898, 78.233))) * 43758.5453);
  color += (grain - 0.5) * 0.018;
  gl_FragColor = vec4(color, 1.0);
}`;

function createShader(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function makeScene(width: number, height: number, time: number, dark = false) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return canvas;
  context.fillStyle = dark ? "#2A0113" : "#FEF0F0";
  context.fillRect(0, 0, width, height);
  context.fillStyle = dark ? "rgba(254,240,240,.08)" : "rgba(93,2,42,.055)";
  context.beginPath();
  context.ellipse(width * 0.82, height * 0.18, width * 0.25, height * 0.3, -0.5, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = dark ? "rgba(254,240,240,.16)" : "rgba(93,2,42,.16)";
  context.lineWidth = 1;
  for (let x = 0; x < width; x += 36) {
    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x, height);
    context.stroke();
  }
  for (let y = 0; y < height; y += 36) {
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(width, y);
    context.stroke();
  }

  const papers = [
    { x: 0.08, y: 0.12, rotation: -0.075, w: 0.3, h: 0.72, title: "Show your working." },
    { x: 0.64, y: 0.08, rotation: 0.055, w: 0.27, h: 0.65, title: "One mark at a time." },
  ];
  papers.forEach((paper, index) => {
    const px = width * paper.x + Math.sin(time * 0.35 + index) * 4;
    const py = height * paper.y + Math.cos(time * 0.3 + index) * 3;
    const pw = width * paper.w;
    const ph = height * paper.h;
    context.save();
    context.translate(px + pw / 2, py + ph / 2);
    context.rotate(paper.rotation);
    context.shadowColor = "rgba(42,1,19,.15)";
    context.shadowBlur = 20;
    context.shadowOffsetY = 8;
    context.fillStyle = "#FFFFFF";
    context.fillRect(-pw / 2, -ph / 2, pw, ph);
    context.shadowColor = "transparent";
    context.strokeStyle = "rgba(93,2,42,.2)";
    context.strokeRect(-pw / 2, -ph / 2, pw, ph);
    context.fillStyle = dark ? "#2A0113" : "#3A061E";
    context.font = `700 ${Math.max(9, width * 0.012)}px Inter, sans-serif`;
    context.fillText("CAMBRIDGE IGCSE · PRACTICE", -pw / 2 + 18, -ph / 2 + 28);
    context.font = `600 ${Math.max(13, width * 0.022)}px Inter, sans-serif`;
    context.fillText(paper.title, -pw / 2 + 18, -ph / 2 + 68);
    context.strokeStyle = "rgba(93,2,42,.28)";
    for (let line = 0; line < 5; line += 1) {
      const y = -ph / 2 + 98 + line * 24;
      context.beginPath();
      context.moveTo(-pw / 2 + 18, y);
      context.lineTo(pw / 2 - 18 - (line % 2) * 24, y);
      context.stroke();
    }
    context.restore();
  });
  context.fillStyle = dark ? "rgba(254,240,240,.2)" : "rgba(93,2,42,.16)";
  context.font = `italic ${Math.max(24, width * 0.08)}px Caveat, cursive`;
  context.fillText("Y", width * 0.42, height * 0.85);
  return canvas;
}

export function GlassScene({ dark = false }: { dark?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef<number | null>(null);
  const draggedRef = useRef<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [reducedGlass, setReducedGlass] = useState(false);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [lenses, setLenses] = useState<Lens[]>([
    { x: 0.31, y: 0.53, rx: 76, ry: 76, label: "Orb" },
    { x: 0.57, y: 0.55, rx: 92, ry: 49, label: "Pill" },
    { x: 0.81, y: 0.43, rx: 73, ry: 44, label: "Lens" },
  ]);
  const lensesRef = useRef(lenses);
  lensesRef.current = lenses;

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const transparency = window.matchMedia("(prefers-reduced-transparency: reduce)");
    const update = () => setReducedGlass(motion.matches || transparency.matches);
    update();
    motion.addEventListener("change", update);
    transparency.addEventListener("change", update);
    return () => {
      motion.removeEventListener("change", update);
      transparency.removeEventListener("change", update);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (reducedGlass) {
      setFailed(true);
      return;
    }
    setFailed(false);
    if (!canvas) return;
    let gl: WebGLRenderingContext | null = null;
    try { gl = canvas.getContext("webgl", { alpha: false, antialias: true, powerPreference: "low-power" }); } catch { gl = null; }
    if (!gl) { setFailed(true); return; }

    const vertex = createShader(gl, gl.VERTEX_SHADER, vertexShader);
    const fragment = createShader(gl, gl.FRAGMENT_SHADER, fragmentShader);
    if (!vertex || !fragment) { setFailed(true); return; }
    const program = gl.createProgram();
    if (!program) { setFailed(true); return; }
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { setFailed(true); return; }
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, "a_position");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
    gl.uniform1i(gl.getUniformLocation(program, "u_scene"), 0);
    const centerLocations = [0, 1, 2].map((index) => gl!.getUniformLocation(program, `u_lens_center[${index}]`));
    const radiusLocations = [0, 1, 2].map((index) => gl!.getUniformLocation(program, `u_lens_radius[${index}]`));
    const resolutionLocation = gl.getUniformLocation(program, "u_resolution");
    const timeLocation = gl.getUniformLocation(program, "u_time");

    let active = true;
    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let startTime = performance.now();
    let lastTextureUpdate = 0;
    let currentWidth = 0;
    let currentHeight = 0;
    const draw = (now: number) => {
      if (!active || document.visibilityState === "hidden") { frameRef.current = null; return; }
      frameRef.current = motionPreference.matches ? null : window.requestAnimationFrame(draw);
      const bounds = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const width = Math.max(1, Math.round(bounds.width * dpr));
      const height = Math.max(1, Math.round(bounds.height * dpr));
      if (width !== currentWidth || height !== currentHeight) {
        currentWidth = width;
        currentHeight = height;
        canvas.width = width;
        canvas.height = height;
        gl!.viewport(0, 0, width, height);
        gl!.uniform2f(resolutionLocation, width, height);
        setSize({ width: bounds.width, height: bounds.height });
        gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, gl!.RGBA, gl!.UNSIGNED_BYTE, makeScene(width, height, (now - startTime) / 1000, dark));
        lastTextureUpdate = now;
      } else if (now - lastTextureUpdate > 120) {
        gl!.texSubImage2D(gl!.TEXTURE_2D, 0, 0, 0, gl!.RGBA, gl!.UNSIGNED_BYTE, makeScene(width, height, (now - startTime) / 1000, dark));
        lastTextureUpdate = now;
      }
      const elapsed = (now - startTime) / 1000;
      lensesRef.current.forEach((lens, index) => {
        gl!.uniform2f(centerLocations[index], lens.x, 1 - lens.y);
        gl!.uniform2f(radiusLocations[index], lens.rx * dpr, lens.ry * dpr);
      });
      gl!.uniform1f(timeLocation, elapsed);
      gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4);
    };

    const visibility = new IntersectionObserver(([entry]) => {
      active = entry.isIntersecting;
      if (active && frameRef.current === null) frameRef.current = window.requestAnimationFrame(draw);
      if (!active && frameRef.current !== null) {
        window.cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      }
    }, { rootMargin: "80px" });
    visibility.observe(canvas);
    const documentVisibility = () => {
      if (document.visibilityState === "hidden" && frameRef.current !== null) {
        window.cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      } else if (document.visibilityState === "visible" && active && frameRef.current === null) {
        frameRef.current = window.requestAnimationFrame(draw);
      }
    };
    document.addEventListener("visibilitychange", documentVisibility);
    const motionChanged = () => {
      if (motionPreference.matches && frameRef.current !== null) {
        window.cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      } else if (!motionPreference.matches && active && frameRef.current === null) {
        frameRef.current = window.requestAnimationFrame(draw);
      }
    };
    motionPreference.addEventListener("change", motionChanged);
    const resize = new ResizeObserver(() => {
      if (active && frameRef.current === null) frameRef.current = window.requestAnimationFrame(draw);
    });
    resize.observe(canvas);
    return () => {
      active = false;
      if (frameRef.current !== null) window.cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
      visibility.disconnect();
      resize.disconnect();
      document.removeEventListener("visibilitychange", documentVisibility);
      motionPreference.removeEventListener("change", motionChanged);
      if (texture) gl!.deleteTexture(texture);
      if (buffer) gl!.deleteBuffer(buffer);
      gl!.deleteProgram(program);
      gl!.deleteShader(vertex);
      gl!.deleteShader(fragment);
    };
  }, [dark, reducedGlass]);

  function startDrag(event: PointerEvent<HTMLButtonElement>, index: number) {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    draggedRef.current = index;
    moveLens(event, index);
  }

  function moveLens(event: PointerEvent<HTMLButtonElement>, index = draggedRef.current) {
    if (index === null) return;
    const bounds = canvasRef.current?.getBoundingClientRect();
    if (!bounds) return;
    const x = Math.min(.94, Math.max(.06, (event.clientX - bounds.left) / bounds.width));
    const y = Math.min(.9, Math.max(.1, (event.clientY - bounds.top) / bounds.height));
    setLenses((current) => current.map((lens, lensIndex) => lensIndex === index ? { ...lens, x, y } : lens));
  }

  function keyMove(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const step = event.shiftKey ? .05 : .015;
    const deltas: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const delta = deltas[event.key];
    if (!delta) return;
    event.preventDefault();
    setLenses((current) => current.map((lens, lensIndex) => lensIndex === index ? { ...lens, x: Math.max(.06, Math.min(.94, lens.x + delta[0])), y: Math.max(.1, Math.min(.9, lens.y + delta[1])) } : lens));
  }

  return (
    <section className="glass-scene-showcase" aria-labelledby="glass-scene-title">
      <div className="glass-scene-copy"><p className="glass-lab-kicker">SIGNATURE STUDY · WEBGL OPTICS</p><h2 id="glass-scene-title">A clearer view,<br /><span>in motion.</span></h2><p>Three live lenses refract an original paper-and-grid scene. Drag a lens, or focus it and use the arrow keys.</p><Logo className="glass-scene-wordmark" /></div>
      <div className={`glass-webgl-stage${failed ? " is-fallback" : ""}`}>
        <canvas ref={canvasRef} aria-hidden="true" />
        {failed ? <div className="glass-scene-fallback" aria-hidden="true"><span>Y</span><article>CAMBRIDGE IGCSE<br /><strong>One clear idea<br />at a time.</strong></article></div> : null}
        {lenses.map((lens, index) => <button key={lens.label} type="button" className="glass-lens-handle" aria-label={`Move ${lens.label} lens. Use arrow keys.`} onPointerDown={(event) => startDrag(event, index)} onPointerMove={(event) => { if (draggedRef.current === index) moveLens(event, index); }} onPointerUp={() => { draggedRef.current = null; }} onPointerCancel={() => { draggedRef.current = null; }} onKeyDown={(event) => keyMove(event, index)} style={{ left: `${lens.x * 100}%`, top: `${lens.y * 100}%`, width: lens.rx * 2, height: lens.ry * 2 }}><span className="sr-only">{lens.label} lens handle</span></button>)}
        <div className="glass-scene-note"><span>REFRACTION FIELD</span><span>{size.width ? `${Math.round(size.width)} × ${Math.round(size.height)}` : "WEBGL · LAZY RENDER"}</span></div>
      </div>
    </section>
  );
}
