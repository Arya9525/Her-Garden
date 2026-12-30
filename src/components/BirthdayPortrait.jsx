import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import "./BirthdayPortrait.css";

/*
 * Keep-zones, in image coordinates (0..1, origin at top-left).
 * Particles inside these ellipses are kept, with soft dissolving edges.
 * Tuned for the supplied portrait: change them if you change the photo.
 */
const DEFAULT_SHAPE = [
  { x: 0.48, y: 0.34, rx: 0.56, ry: 0.37 }, // head and hair
  { x: 0.46, y: 0.63, rx: 0.56, ry: 0.34 }, // hand and shoulders
  { x: 0.44, y: 0.83, rx: 0.6, ry: 0.22 }, // jacket and watch
];

// Repeatable pseudo-random number, so the portrait looks the same on every load
const rand = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

const smooth = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/* Turns the photo into particle data: position, colour and random seed */
function sampleImage(image, count, shape) {
  const aspect = image.naturalWidth / image.naturalHeight;
  // Roughly 75% of the grid survives the mask, hence count / 0.75
  const cols = Math.round(Math.sqrt((count / 0.75) * aspect));
  const rows = Math.round(cols / aspect);

  const canvas = document.createElement("canvas");
  canvas.width = cols;
  canvas.height = rows;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, 0, 0, cols, rows); // one pixel = one particle
  const { data } = ctx.getImageData(0, 0, cols, rows);

  const positions = [];
  const colors = [];
  const seeds = [];

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const i = y * cols + x;
      const u = (x + 0.5) / cols;
      const v = (y + 0.5) / rows;

      // Distance to the nearest keep-zone: below 1 means inside
      let d = Infinity;
      for (const e of shape) {
        d = Math.min(d, Math.hypot((u - e.x) / e.rx, (v - e.y) / e.ry));
      }
      // Soft irregular dissolve around the silhouette (no straight rectangular edges)
      const n1 = rand(i * 1.37 + 0.11);
      const n2 = rand(i * 2.17 + 5.73);
      const jag = (n1 - 0.5) * 0.28;
      const fringe = (n2 - 0.5) * 0.1;
      const bottomLoosen = (1 - v) * 0.1;
      const limit = 0.8 + jag + bottomLoosen;
      const keepCore = 1 - smooth(limit, limit + 0.24 + fringe, d);
      // tiny irregular safety margin from image bounds only (prevents hard image-border specks)
      const m = 0.008 + n1 * 0.028;
      const edge =
        smooth(0, m, u) * smooth(0, m, 1 - u) *
        smooth(0, 0.008 + n2 * 0.02, v) * smooth(0, 0.03 + n1 * 0.1, 1 - v);
      const keep = keepCore * edge;
      if (rand(i + 0.53) > keep) continue;

      // Gentle lift so dark hair and denim stay visible on black
      const lift = (c) => Math.min(1, Math.pow(c / 255, 0.9) * 1.04 + 0.012);
      const r = lift(data[i * 4]);
      const g = lift(data[i * 4 + 1]);
      const b = lift(data[i * 4 + 2]);

      // x and y are centred; y is flipped because Three.js points upwards
      positions.push(u - 0.5, 0.5 - v, 0);
      colors.push(r, g, b);
      seeds.push(rand(i + 7919));
    }
  }

  return { positions, colors, seeds, cols, aspect };
}

/* Loose champagne dust floating just outside the silhouette */
function addDust(sample, shape, amount) {
  for (let n = 0; n < amount; n++) {
    const e = shape[n % shape.length];
    const angle = rand(n + 1) * Math.PI * 2;
    const radius = 1.02 + Math.pow(rand(n + 2), 2) * 0.3;
    const u = e.x + Math.cos(angle) * e.rx * radius;
    const v = e.y + Math.sin(angle) * e.ry * radius;
    if (u < -0.15 || u > 1.15 || v < 0 || v > 0.95) continue;
    sample.positions.push(u - 0.5, 0.5 - v, 0);
    sample.colors.push(0.95, 0.82, 0.57);
    sample.seeds.push(2 + rand(n + 3)); // seed >= 2 marks a dust particle
  }
}

const vertexShader = /* glsl */ `
  attribute vec3 aColor;
  attribute float aSeed;
  uniform float uTime;
  uniform float uProgress;
  uniform float uPointSize;
  uniform vec2 uSize;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float dust = step(2.0, aSeed);
    float seed = fract(aSeed);

    // Each particle starts scattered and arrives at a slightly different time
    float t = clamp(uProgress * 1.4 - seed * 0.4, 0.0, 1.0);
    float ease = 1.0 - pow(1.0 - t, 3.0);
    float angle = seed * 6.2831 * 13.0;
    vec3 target = vec3(position.xy * uSize, 0.0);
    vec3 start = target + vec3(cos(angle), sin(angle), 0.0) * uSize.y * (0.15 + seed * 0.35);
    vec3 p = mix(start, target, ease);

    // Only the outer dust keeps moving, so the face stays sharp
    p.y += dust * sin(uTime * 0.6 + seed * 40.0) * 5.0;

    // Short, rare flashes: twinkle changes brightness, never face position
    float twinkle = pow(max(0.0, sin(uTime * (0.7 + seed) + seed * 90.0)), 24.0);
    float sparkle = step(0.93, fract(seed * 17.0));
    vec3 gold = vec3(1.0, 0.87, 0.62);
    vec3 ivory = vec3(1.0, 0.97, 0.90);
    vec3 tint = mix(gold, ivory, step(0.5, fract(seed * 31.0)));
    vColor = mix(aColor, tint, twinkle * sparkle * 0.55);
    vColor += twinkle * sparkle * 0.08;

    vAlpha = ease * mix(1.0, 0.18 + 0.6 * twinkle, dust);
    gl_PointSize = uPointSize * mix(1.0 + twinkle * sparkle * 0.35, 0.6 + seed, dust);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    // Turn the square point into a soft round dot
    float d = length(gl_PointCoord - 0.5);
    float a = (1.0 - smoothstep(0.36, 0.5, d)) * vAlpha;
    if (a < 0.02) discard;
    gl_FragColor = vec4(vColor, a);
  }
`;

function Particles({ sample, animate }) {
  const { size, viewport } = useThree();
  const elapsed = useRef(0);

  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(sample.positions, 3));
    g.setAttribute("aColor", new THREE.Float32BufferAttribute(sample.colors, 3));
    g.setAttribute("aSeed", new THREE.Float32BufferAttribute(sample.seeds, 1));
    return g;
  }, [sample]);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        // Normal blending keeps true colours (additive would burn out the face)
        uniforms: {
          uTime: { value: 0 },
          uProgress: { value: 0 },
          uPointSize: { value: 1 },
          uSize: { value: new THREE.Vector2(1, 1) },
        },
      }),
    []
  );

  // Free GPU memory when the component unmounts or the data changes
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);

  useFrame((_, delta) => {
    elapsed.current += Math.min(delta, 0.05);

    // Fit the whole portrait inside the stage (like object-fit: contain)
    const mobile = size.width < 768;
    const hPad = mobile ? 0.985 : 0.995;
    const wPad = mobile ? 0.96 : 0.99;
    const height = Math.min(size.height * hPad, (size.width * wPad) / sample.aspect);
    const width = height * sample.aspect;

    const u = material.uniforms;
    u.uSize.value.set(width, height);
    u.uPointSize.value = (width / sample.cols) * 1.3 * viewport.dpr;
    u.uTime.value = animate ? elapsed.current : 0;
    u.uProgress.value = animate ? Math.min(1, elapsed.current / 2.8) : 1;
  });

  return <points geometry={geometry} material={material} frustumCulled={false} />;
}

const QUOTES = [
  "You are the kind of beautiful the world pauses for — softly, gratefully, and all at once.",
  "May this year hold you the way moonlight holds the garden: gently, endlessly, and with so much wonder.",
  "In every little moment, you make life bloom into something sweeter than a dream.",
  "Happy birthday to the heart that turns ordinary days into something worth keeping forever.",
];

export default function BirthdayPortrait({
  imageUrl = "/portrait.jpeg",
  title = "HAPPY BIRTHDAY",
  particleCount = 110000,
  mobileParticleCount = 55000,
  shape = DEFAULT_SHAPE,
  className = "",
}) {
  const [sample, setSample] = useState(null);
  const [error, setError] = useState(false);
  const [quote, setQuote] = useState(0);

  const reducedMotion = useMemo(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    []
  );

  useEffect(() => {
    let cancelled = false;
    const image = new Image();
    image.crossOrigin = "anonymous"; // needed to read pixels from another domain
    setSample(null);
    setError(false);

    image.onload = () => {
      if (cancelled) return;
      try {
        const mobile = window.matchMedia("(max-width: 768px)").matches;
        const count = mobile ? mobileParticleCount : particleCount;
        const result = sampleImage(image, count, shape);
        addDust(result, shape, Math.round(count * 0.012));
        setSample(result);
      } catch {
        setError(true);
      }
    };
    image.onerror = () => !cancelled && setError(true);
    image.src = imageUrl;

    return () => {
      cancelled = true;
      image.onload = image.onerror = null;
    };
  }, [imageUrl, particleCount, mobileParticleCount, shape]);

  useEffect(() => {
    if (reducedMotion) return;
    const id = setInterval(() => setQuote((q) => (q + 1) % QUOTES.length), 3600);
    return () => clearInterval(id);
  }, [reducedMotion]);

  let letterIndex = 0;

  return (
    <section className={`bp ${className}`}>
      <div className="bp__panel">
        <h1 className={`bp__title ${sample ? "bp__title--show" : ""}`} aria-label={title}>
          {title.split(" ").map((word, w) => (
            <span className="bp__word" key={w} aria-hidden="true">
              {[...word].map((letter, i) => (
                <span
                  className="bp__letter"
                  key={i}
                  style={{ animationDelay: `${2 + letterIndex++ * 0.11}s` }}
                >
                  {letter}
                </span>
              ))}
            </span>
          ))}
        </h1>

        <div className="bp__quotes" aria-label="Birthday wishes">
          <div className="bp__quotes-desktop">
            {QUOTES.map((q, i) => (
              <p className={`bp__quote ${sample ? "bp__quote--show" : ""}`} key={i} style={{ animationDelay: `${3.2 + i * 0.35}s` }}>
                <span className="bp__quote-mark" aria-hidden="true">“</span>
                {q}
                <span className="bp__quote-mark" aria-hidden="true">”</span>
              </p>
            ))}
          </div>
          <div className="bp__carousel" aria-live="polite">
            <div className="bp__carousel-track" style={{ transform: `translateX(-${quote * 100}%)` }}>
              {QUOTES.map((q, i) => (
                <div className="bp__slide" key={i}>
                  <p className={`bp__quote bp__quote--slide ${sample ? "bp__quote--show" : ""}`}>
                    <span className="bp__quote-mark" aria-hidden="true">“</span>
                    {q}
                    <span className="bp__quote-mark" aria-hidden="true">”</span>
                  </p>
                </div>
              ))}
            </div>
            <div className="bp__dots" aria-hidden="true">
              {QUOTES.map((_, i) => (
                <span key={i} className={`bp__dot ${i === quote ? "bp__dot--on" : ""}`} />
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="bp__stage" role="img" aria-label="Portrait made of glowing particles">
        {error && <p className="bp__error">Portrait could not be loaded. Check the image URL.</p>}
        {sample && (
          <Canvas
            key={imageUrl}
            orthographic
            camera={{ position: [0, 0, 10], near: 0.1, far: 100 }}
            dpr={[1, 2]}
            gl={{ antialias: false, powerPreference: "high-performance" }}
            onCreated={({ gl }) => gl.setClearColor("#000000", 1)}
          >
            <Particles sample={sample} animate={!reducedMotion} />
          </Canvas>
        )}
      </div>
    </section>
  );
}
