import React, { useEffect, useState } from 'react';
import { getInkSplatterPalette, InkSplatterKind } from '../game/inkSplatter';

interface InkSplatterOverlayProps {
  seq: number;
  kind: InkSplatterKind;
  intensity: number;
}

export const InkSplatterOverlay: React.FC<InkSplatterOverlayProps> = ({
  seq,
  kind,
  intensity,
}) => {
  const [active, setActive] = useState<{
    seq: number;
    kind: InkSplatterKind;
    intensity: number;
  } | null>(null);

  useEffect(() => {
    if (seq <= 0) {
      setActive(null);
      return;
    }
    const clampedIntensity = Math.max(0.45, Math.min(1, intensity || 0.75));
    setActive({ seq, kind, intensity: clampedIntensity });

    const palette = getInkSplatterPalette(kind);
    const timer = window.setTimeout(() => {
      setActive((curr) => (curr && curr.seq === seq ? null : curr));
    }, palette.durationMs);
    return () => window.clearTimeout(timer);
  }, [seq, kind, intensity]);

  if (!active) return null;

  const palette = getInkSplatterPalette(active.kind);
  const peakOpacity =
    active.kind === 'parry'
      ? Math.min(0.54, 0.28 + active.intensity * 0.24)
      : Math.min(0.76, 0.4 + active.intensity * 0.34);

  return (
    <div
      key={active.seq}
      data-testid="hud-ink-splatter"
      data-splatter-kind={active.kind}
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-0 overflow-hidden ${
        active.kind === 'damage' ? 'ink-splatter-damage' : 'ink-splatter-clear'
      }`}
      style={{ '--splatter-opacity': String(peakOpacity) } as React.CSSProperties}
    >
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
        className="h-full w-full"
      >
        <defs>
          <filter id="hudInkSplatterTooth" x="-5%" y="-5%" width="110%" height="110%">
            <feTurbulence type="fractalNoise" baseFrequency="0.036" numOctaves="3" seed="17" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="13" xChannelSelector="R" yChannelSelector="G" />
          </filter>
          <radialGradient id="inkPerimeterVignette" cx="50%" cy="50%" r="72%">
            <stop offset="60%" stopColor="transparent" />
            <stop offset="88%" stopColor={palette.accent} stopOpacity="0.14" />
            <stop offset="100%" stopColor={palette.sumi} stopOpacity="0.34" />
          </radialGradient>
        </defs>

        {/* Soft Perimeter Ink Wash Frame (keeps center 72% playfield unobstructed) */}
        <rect width="1440" height="900" fill="url(#inkPerimeterVignette)" />

        <g filter="url(#hudInkSplatterTooth)">
          {/* Top-Left Corner Organic Brush Splatter */}
          <path
            d="M-24,-18 L242,-16 C228,16 196,24 186,44 C156,36 144,68 112,62 C118,92 86,104 68,128 C44,126 30,162 -16,178 Z"
            fill={palette.sumi}
            fillOpacity="0.88"
            stroke={palette.accent}
            strokeOpacity="0.32"
            strokeWidth="2.5"
          />
          <path
            d="M-8,8 C52,16 112,28 164,52 C142,58 118,52 94,64 C76,78 46,74 20,96 C8,72 -2,44 -8,8 Z"
            fill={palette.accent}
            fillOpacity="0.68"
          />
          <path d="M138,26 Q198,42 232,68 Q186,58 142,46 Z" fill={palette.highlight} fillOpacity="0.58" />
          <ellipse cx="204" cy="42" rx="10" ry="6.5" transform="rotate(24 204 42)" fill={palette.accent} fillOpacity="0.76" />
          <circle cx="246" cy="64" r="5.5" fill={palette.highlight} fillOpacity="0.72" />
          <circle cx="272" cy="48" r="3" fill={palette.accent} fillOpacity="0.66" />
          <ellipse cx="114" cy="116" rx="8" ry="5" transform="rotate(-18 114 116)" fill={palette.sumi} stroke={palette.accent} strokeOpacity="0.55" strokeWidth="1.5" />
          <circle cx="156" cy="96" r="4" fill={palette.accent} fillOpacity="0.72" />
          <circle cx="62" cy="158" r="5" fill={palette.accent} fillOpacity="0.64" />
          <circle cx="38" cy="196" r="3" fill={palette.highlight} fillOpacity="0.65" />

          {/* Top-Right Corner Dry-Brush Splatter */}
          <path
            d="M1464,-18 L1192,-16 C1208,16 1236,28 1252,48 C1282,42 1296,74 1326,68 C1324,98 1358,110 1374,136 C1398,136 1416,166 1462,184 Z"
            fill={palette.sumi}
            fillOpacity="0.88"
            stroke={palette.accent}
            strokeOpacity="0.32"
            strokeWidth="2.5"
          />
          <path
            d="M1446,12 C1386,20 1324,34 1274,58 C1298,64 1322,58 1346,72 C1366,86 1394,82 1418,104 C1432,78 1442,48 1446,12 Z"
            fill={palette.accent}
            fillOpacity="0.66"
          />
          <path d="M1298,32 Q1238,48 1206,74 Q1254,64 1296,52 Z" fill={palette.highlight} fillOpacity="0.56" />
          <ellipse cx="1228" cy="46" rx="9.5" ry="6" transform="rotate(-22 1228 46)" fill={palette.accent} fillOpacity="0.76" />
          <circle cx="1186" cy="70" r="5" fill={palette.highlight} fillOpacity="0.72" />
          <circle cx="1162" cy="52" r="2.8" fill={palette.accent} fillOpacity="0.66" />
          <ellipse cx="1322" cy="122" rx="8" ry="5" transform="rotate(20 1322 122)" fill={palette.sumi} stroke={palette.accent} strokeOpacity="0.55" strokeWidth="1.5" />
          <circle cx="1276" cy="102" r="4" fill={palette.accent} fillOpacity="0.7" />
          <circle cx="1382" cy="166" r="5" fill={palette.accent} fillOpacity="0.64" />

          {/* Bottom-Left Organic Ink Streaks & Droplets */}
          <path
            d="M-24,918 L-16,714 C22,732 42,762 66,772 C62,804 98,816 112,844 C142,842 158,872 192,876 C214,894 236,904 268,918 Z"
            fill={palette.sumi}
            fillOpacity="0.9"
            stroke={palette.accent}
            strokeOpacity="0.34"
            strokeWidth="2.5"
          />
          <path
            d="M6,888 C42,852 86,834 134,822 C114,842 98,846 86,864 C72,876 48,882 32,898 Z"
            fill={palette.accent}
            fillOpacity="0.68"
          />
          <path d="M92,832 Q148,808 196,796 Q158,822 114,844 Z" fill={palette.highlight} fillOpacity="0.54" />
          <ellipse cx="142" cy="788" rx="9" ry="5.5" transform="rotate(-32 142 788)" fill={palette.accent} fillOpacity="0.74" />
          <circle cx="186" cy="768" r="4.5" fill={palette.highlight} fillOpacity="0.72" />
          <circle cx="222" cy="828" r="5.5" fill={palette.accent} fillOpacity="0.62" />
          <circle cx="96" cy="746" r="4" fill={palette.accent} fillOpacity="0.64" />
          <circle cx="52" cy="712" r="3" fill={palette.highlight} fillOpacity="0.6" />

          {/* Bottom-Right Organic Ink Streaks & Droplets */}
          <path
            d="M1464,918 L1456,710 C1416,730 1396,760 1372,772 C1376,804 1340,818 1324,846 C1294,844 1278,874 1244,878 C1222,894 1200,906 1168,918 Z"
            fill={palette.sumi}
            fillOpacity="0.9"
            stroke={palette.accent}
            strokeOpacity="0.34"
            strokeWidth="2.5"
          />
          <path
            d="M1432,886 C1396,850 1352,832 1304,820 C1324,840 1340,844 1352,862 C1366,874 1390,880 1406,896 Z"
            fill={palette.accent}
            fillOpacity="0.68"
          />
          <path d="M1346,830 Q1290,806 1242,794 Q1280,820 1324,842 Z" fill={palette.highlight} fillOpacity="0.54" />
          <ellipse cx="1296" cy="784" rx="9" ry="5.5" transform="rotate(32 1296 784)" fill={palette.accent} fillOpacity="0.74" />
          <circle cx="1252" cy="764" r="4.5" fill={palette.highlight} fillOpacity="0.72" />
          <circle cx="1214" cy="824" r="5.5" fill={palette.accent} fillOpacity="0.62" />
          <circle cx="1342" cy="742" r="4" fill={palette.accent} fillOpacity="0.64" />

          {/* Side Edge Asymmetric Ink Flicks */}
          {active.kind === 'damage' ? (
            <>
              <path
                d="M-12,356 Q34,378 72,402 Q30,404 -12,418 Z"
                fill={palette.accent}
                fillOpacity="0.6"
              />
              <circle cx="94" cy="396" r="4.5" fill={palette.highlight} fillOpacity="0.72" />
              <circle cx="116" cy="414" r="2.8" fill={palette.accent} fillOpacity="0.65" />

              <path
                d="M1452,426 Q1404,448 1364,472 Q1408,476 1452,490 Z"
                fill={palette.accent}
                fillOpacity="0.6"
              />
              <circle cx="1340" cy="466" r="4.5" fill={palette.highlight} fillOpacity="0.72" />
              <circle cx="1318" cy="486" r="2.8" fill={palette.accent} fillOpacity="0.65" />
            </>
          ) : (
            <>
              <path
                d="M-10,278 Q28,292 58,312 Q24,312 -10,322 Z"
                fill={palette.highlight}
                fillOpacity="0.54"
              />
              <circle cx="76" cy="306" r="4" fill={palette.highlight} fillOpacity="0.72" />
              <path
                d="M1450,290 Q1410,306 1380,324 Q1416,326 1450,336 Z"
                fill={palette.highlight}
                fillOpacity="0.54"
              />
              <circle cx="1362" cy="318" r="4" fill={palette.highlight} fillOpacity="0.72" />
              <circle cx="318" cy="32" r="4.5" fill={palette.highlight} fillOpacity="0.7" />
              <circle cx="1122" cy="34" r="4.5" fill={palette.highlight} fillOpacity="0.7" />
            </>
          )}
        </g>
      </svg>
    </div>
  );
};
