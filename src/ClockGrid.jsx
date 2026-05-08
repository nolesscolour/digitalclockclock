import { useState, useEffect, useRef, useMemo } from 'react';
import { motion } from 'framer-motion';

/* ============================================================================
   CLOCKGRID — by Ashlen Singh
   A grid of analog clocks that choreograph to display time as digital numerals.
   Inspired by ClockClock (Humans Since 1982).
   ============================================================================ */

/* ============================================================================
   1. DIGIT TABLE
   Each digit (0-9) renders on a 2 columns × 3 rows = 6 clocks sub-grid.
   Each clock has [hourAngle, minuteAngle] in degrees.
   0° = 12 o'clock (up), angles increase clockwise.

   Hand combinations:
   - [90, 180]  = top-left corner ┌  (right + down)
   - [180, 270] = top-right corner ┐ (down + left)
   - [0, 90]    = bottom-left corner └ (up + right)
   - [270, 0]   = bottom-right corner ┘ (left + up)
   - [0, 180]   = vertical line │
   - [90, 270]  = horizontal line ─
   - [225, 225] = hidden (both hands tucked)

   Clock indices in 2×3 grid:
     0 1
     2 3
     4 5
   ============================================================================ */
const HIDDEN = [225, 225];

const TL_C = [90, 180];
const TR_C = [180, 270];
const BL_C = [0, 90];
const BR_C = [0, 270];
const V    = [0, 180];
const H    = [90, 270];
const HR   = [90, 90];
const HL   = [270, 270];
const VD   = [180, 180];
const VU   = [0, 0];

const DIGIT_WIDTHS = {
  0: 3, 1: 3, 2: 3, 3: 3, 4: 3,
  5: 3, 6: 3, 7: 3, 8: 3, 9: 3
};

const DIGIT_PATTERNS = {
  0: [
    TL_C, H,      TR_C,
    V,    HIDDEN, V,
    V,    HIDDEN, V,
    V,    HIDDEN, V,
    BL_C, H,      BR_C
  ],
  1: [
    HIDDEN, VD,     HIDDEN,
    HIDDEN, V,      HIDDEN,
    HIDDEN, V,      HIDDEN,
    HIDDEN, V,      HIDDEN,
    HIDDEN, VU,     HIDDEN
  ],
  2: [
    HR,     H,      TR_C,
    HIDDEN, HIDDEN, V,
    TL_C,   H,      BR_C,
    V,      HIDDEN, HIDDEN,
    BL_C,   H,      HL
  ],
  3: [
    HR,     H,      TR_C,
    HIDDEN, HIDDEN, V,
    HR,     H,      V,
    HIDDEN, HIDDEN, V,
    HR,     H,      BR_C
  ],
  4: [
    VD,     HIDDEN, VD,
    V,      HIDDEN, V,
    BL_C,   H,      TR_C,
    HIDDEN, HIDDEN, V,
    HIDDEN, HIDDEN, VU
  ],
  5: [
    TL_C,   H,      HL,
    V,      HIDDEN, HIDDEN,
    BL_C,   H,      TR_C,
    HIDDEN, HIDDEN, V,
    HR,     H,      BR_C
  ],
  6: [
    TL_C,   H,      HL,
    V,      HIDDEN, HIDDEN,
    V,      H,      TR_C,
    V,      HIDDEN, V,
    BL_C,   H,      BR_C
  ],
  7: [
    HR,     H,      TR_C,
    HIDDEN, HIDDEN, V,
    HIDDEN, HIDDEN, V,
    HIDDEN, HIDDEN, V,
    HIDDEN, HIDDEN, VU
  ],
  8: [
    TL_C,   H,      TR_C,
    V,      VD,     V,
    HR,     H,      HL,
    V,      VD,     V,
    BL_C,   H,      BR_C
  ],
  9: [
    TL_C,   H,      TR_C,
    V,      HIDDEN, V,
    BL_C,   H,      HL,
    HIDDEN, HIDDEN, V,
    HR,     H,      BR_C
  ]
};

/* ============================================================================
   2. MODE FUNCTIONS
   Each returns [hourAngle, minuteAngle] for a given clock at (col, row, time).
   ============================================================================ */
function modeWaves(col, row, t, cx, cy) {
  const isPortrait = (cy || 5) > (cx || 11);
  if (isPortrait) {
    // Vertical wave - hands point along the wave's tangent direction
    const wavePhase = row * 0.4 - t * 1.4;
    const slope = Math.cos(wavePhase) * 1.5;
    // Tangent angle: arctan(slope) gives wave direction
    const tangentAngle = Math.atan(slope) * (180 / Math.PI);
    // Both hands aligned along the tangent (forming a single line)
    const a = tangentAngle + 90;
    const b = tangentAngle + 270;
    return [a, b];
  }
  // Horizontal wave - hands trace the wave's tangent
  const wavePhase = col * 0.4 - t * 1.4;
  const slope = Math.cos(wavePhase) * 1.5;
  const tangentAngle = Math.atan(slope) * (180 / Math.PI);
  // Both hands form a single line along wave direction
  const a = tangentAngle + 90;
  const b = tangentAngle + 270;
  return [a, b];
}

function modeSpiral(col, row, t, cx, cy) {
  const dx = col - cx, dy = row - cy;
  const ang = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
  const dist = Math.hypot(dx, dy);
  const spin = ang + dist * 18 + t * 60;
  return [spin, spin + 180];
}

function modeRipple(col, row, t, cx, cy) {
  const dx = col - cx, dy = row - cy;
  const dist = Math.hypot(dx, dy);
  const a = (dist * 30 - t * 90) % 360;
  return [a, a + 180];
}

function modeRandom(col, row, t) {
  const seed = (col * 73 + row * 137) % 360;
  const a = seed + t * 30;
  return [a, a + 90];
}

function modeSync(col, row, t) {
  const a = (t * 90) % 360;
  return [a, -a + 360];
}

function modeSweep(col, row, t, cx, cy) {
  const sweepAng = (t * 60) % 360;
  const dx = col - cx, dy = row - cy;
  const ang = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
  const diff = Math.abs(((ang - sweepAng + 540) % 360) - 180);
  const intensity = Math.max(0, 1 - diff / 60);
  const a = sweepAng + intensity * 90;
  return [a, a + 180];
}

function modeIdleDrift(col, row, t) {
  const a = Math.sin(col * 0.3 + row * 0.25 + t * 0.2) * 8 + 225;
  const b = Math.cos(col * 0.25 + row * 0.3 + t * 0.22) * 8 + 225;
  return [a, b];
}

function modeAmbientField(col, row, t) {
  const a = Math.sin(col * 0.3 + row * 0.25 + t * 0.2) * 8 + 115;
  const b = Math.cos(col * 0.25 + row * 0.3 + t * 0.22) * 8 + 115;
  return [a, b];
}

const MODES = {
  Waves: modeWaves,
  Spiral: modeSpiral,
  Ripple: modeRipple,
  Random: modeRandom,
  Synchronized: modeSync,
  Sweep: modeSweep
};

const MODE_NAMES = Object.keys(MODES);

const ACCENT_PALETTE = [
  { name: 'Default', color: null },
  { name: 'Coral',   color: '#FF6B5C' },
  { name: 'Amber',   color: '#F4A261' },
  { name: 'Mint',    color: '#52B788' },
  { name: 'Sky',     color: '#48CAE4' },
  { name: 'Lilac',   color: '#9D8DF1' }
];

const WAVE_INTRO_PALETTE_DARK  = ['#A8C8D8', '#7FB3D5', '#5A95B8', '#3E7898', '#2D4F6B'];
const WAVE_INTRO_PALETTE_LIGHT = ['#3E6B85', '#2D5470', '#1F3F5C', '#16304A', '#0F2438'];

function waveIntroColor(col, row, totalCols, totalRows, t, isDark, isPortrait) {
  const palette = isDark ? WAVE_INTRO_PALETTE_DARK : WAVE_INTRO_PALETTE_LIGHT;
  // Color picks based on position along the wave's axis
  const axis = isPortrait ? row : col;
  const totalAxis = isPortrait ? totalRows : totalCols;
  const idx = Math.floor((axis / Math.max(totalAxis - 1, 1)) * (palette.length - 1));
  const color = palette[Math.min(idx, palette.length - 1)];

  // Wave-crest brightness: clocks near the wave's crest are brighter, troughs dimmer
  const wavePhase = (isPortrait ? row : col) * 0.4 - t * 1.4;
  const wavePos = isPortrait ? col : row;
  const center = (isPortrait ? totalCols : totalRows) / 2;
  const crestPos = center + Math.sin(wavePhase) * 2.2;
  const distFromCrest = Math.abs(wavePos - crestPos);
  const brightness = Math.max(0.3, 1 - distFromCrest * 0.18);

  return { color, opacity: brightness };
}

function buildMobileTimeAngles(cols, rows, hh, mm) {
  const angles = {};
  const digitFlags = {};
  const digitH = 5;
  const digitW = 3;
  const digitGap = 1;

  const h1 = Math.floor(hh / 10);
  const h2 = hh % 10;
  const m1 = Math.floor(mm / 10);
  const m2 = mm % 10;

  const hoursW = digitW + digitGap + digitW;
  const minutesW = digitW + digitGap + digitW;

  const hoursStartCol = Math.floor((cols - hoursW) / 2);
  const minutesStartCol = Math.floor((cols - minutesW) / 2);

  const totalH = digitH + 1 + 1 + 1 + digitH;
  const startRow = Math.floor((rows - totalH) / 2);

  const hoursRow = startRow;
  const colonRow = startRow + digitH + 1;
  const minutesRow = colonRow + 1 + 1;

  const placeDigit = (digit, sc, sr) => {
    const pattern = DIGIT_PATTERNS[digit];
    if (!pattern) return;
    for (let r = 0; r < digitH; r++) {
      for (let c = 0; c < digitW; c++) {
        const idx = r * digitW + c;
        const key = `${sc + c},${sr + r}`;
        angles[key] = pattern[idx];
        const [a, b] = pattern[idx];
        if (!(a === 225 && b === 225)) digitFlags[key] = true;
      }
    }
  };

  placeDigit(h1, hoursStartCol, hoursRow);
  placeDigit(h2, hoursStartCol + digitW + digitGap, hoursRow);
  placeDigit(m1, minutesStartCol, minutesRow);
  placeDigit(m2, minutesStartCol + digitW + digitGap, minutesRow);

  const colonCenterCol = Math.floor(cols / 2);
  const colonKey1 = `${colonCenterCol - 1},${colonRow}`;
  const colonKey2 = `${colonCenterCol + 1},${colonRow}`;
  angles[colonKey1] = [90, 270];
  angles[colonKey2] = [90, 270];
  digitFlags[colonKey1] = true;
  digitFlags[colonKey2] = true;

  return { angles, digitFlags };
}
/* ============================================================================
   3. CLOCK FACE COMPONENT
   A single clock: outlined bezel, tick marks, two animated hands.
   Hands ease toward target angles via Framer Motion springs.
   ============================================================================ */
function ClockFace({ hourAngle, minuteAngle, size = 60, color = '#F5F5F5', accentColor = null }) {
  const D = size;
  const r = D / 2;
  const strokeW = D * 0.012;
  const handLen = D * 0.46;
  const handW = D * 0.05;

  const spring = { type: 'spring', stiffness: 120, damping: 14, mass: 1 };

  return (
    <svg width={D} height={D} viewBox={`0 0 ${D} ${D}`} style={{ overflow: 'visible' }}>
      <circle
        cx={r} cy={r} r={r - strokeW / 2}
        fill="none"
        stroke={color}
        strokeWidth={strokeW}
        opacity={0.25}
      />
      <Hand cx={r} cy={r} length={handLen} width={handW} color={accentColor || color} angle={hourAngle} spring={spring} />
      <Hand cx={r} cy={r} length={handLen} width={handW} color={accentColor || color} angle={minuteAngle} spring={spring} />
    </svg>
  );
}

/* ============================================================================
   4. GRID HELPERS
   ============================================================================ */
function getDigitClock(digit, idx) {
  const pattern = DIGIT_PATTERNS[digit];
  if (!pattern) return HIDDEN;
  return pattern[idx];
}

/**
 * Build the angle map for "Time" mode.
 * Layout: HH | : | MM
 * Each digit = 2 cols × 3 rows. Colon = 1 col × 3 rows.
 * Total digit zone = 9 cols × 3 rows, centered in the grid.
 */
function buildTimeAngles(cols, rows, hh, mm, t, ambientFn, cx, cy) {
  const angles = {};
  const digitH = 5;
  const digitGap = 1;
  const colonW = 1;
  const colonGap = 1;

  const h1 = Math.floor(hh / 10);
  const h2 = hh % 10;
  const m1 = Math.floor(mm / 10);
  const m2 = mm % 10;
  const digits = [h1, h2, m1, m2];

  const widths = digits.map(d => DIGIT_WIDTHS[d] || 3);
  const totalW = widths[0] + digitGap + widths[1] + colonGap + colonW + colonGap + widths[2] + digitGap + widths[3];
  const startCol = Math.floor((cols - totalW) / 2);
  const startRow = Math.floor((rows - digitH) / 2);

  const digitStartCols = [
    startCol,
    startCol + widths[0] + digitGap,
    startCol + widths[0] + digitGap + widths[1] + colonGap + colonW + colonGap,
    startCol + widths[0] + digitGap + widths[1] + colonGap + colonW + colonGap + widths[2] + digitGap
  ];

  digits.forEach((digit, di) => {
    const sc = digitStartCols[di];
    const dw = widths[di];
    for (let r = 0; r < digitH; r++) {
      for (let c = 0; c < dw; c++) {
        const idx = r * dw + c;
        const key = `${sc + c},${startRow + r}`;
        angles[key] = getDigitClock(digit, idx);
      }
    }
  });

  const colonCol = startCol + widths[0] + digitGap + widths[1] + colonGap;
  angles[`${colonCol},${startRow + 1}`] = [90, 270];
  angles[`${colonCol},${startRow + 3}`] = [90, 270];

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const key = `${col},${row}`;
      if (!angles[key]) {
        const drift = modeAmbientField(col, row, t);
        angles[key] = drift;
      }
    }
  }
  return angles;
}

function buildModeAngles(cols, rows, mode, t) {
  const angles = {};
  const cx = (cols - 1) / 2;
  const cy = (rows - 1) / 2;
  const fn = MODES[mode];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      angles[`${col},${row}`] = fn(col, row, t, cx, cy);
    }
  }
  return angles;
}
/* ============================================================================
   5. MAIN COMPONENT
   ============================================================================ */
export default function ClockGrid() {
  const [theme, setTheme] = useState('light');
  const [mode, setMode] = useState('Waves');
  const [showTime, setShowTime] = useState(false);
  const [showUI, setShowUI] = useState(true);
  const [showInfo, setShowInfo] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [time, setTime] = useState(new Date());
  const [now, setNow] = useState(0);
  const [viewport, setViewport] = useState({ w: 1200, h: 800 });
  const [accentColor, setAccentColor] = useState(null);
  const [customAccent, setCustomAccent] = useState('#FF6B5C');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const savedAccent = localStorage.getItem('cg-accent');
      if (savedAccent !== null) setAccentColor(savedAccent === 'null' ? null : savedAccent);
      const savedCustom = localStorage.getItem('cg-custom-accent');
      if (savedCustom) setCustomAccent(savedCustom);
    } catch (e) {}
  }, []);

  useEffect(() => {
    try { localStorage.setItem('cg-accent', accentColor === null ? 'null' : accentColor); } catch (e) {}
  }, [accentColor]);

  useEffect(() => {
    try { localStorage.setItem('cg-custom-accent', customAccent); } catch (e) {}
  }, [customAccent]);

  useEffect(() => {
    const introTimer = setTimeout(() => setShowTime(true), 4500);
    return () => clearTimeout(introTimer);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const update = () => setViewport({ w: window.innerWidth, h: window.innerHeight });
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  useEffect(() => {
    let raf;
    const start = performance.now();
    const tick = (t) => {
      setNow((t - start) / 1000);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    const tick = () => setTime(new Date());
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, []);

  const isMobile = viewport.w < 768;
  const cols = isMobile ? 11 : 24;
  const rows = isMobile ? 17 : 11;

  const padX = isMobile ? 16 : viewport.w * 0.06;
  const padTop = isMobile ? 24 : viewport.h * 0.06;
  const padBot = isMobile ? 32 : viewport.h * 0.06;

  const availW = viewport.w - padX * 2;
  const availH = viewport.h - padTop - padBot - (isMobile ? 100 : 120);
  const gapRatio = 0.04;
  const sizeFromW = availW / (cols + (cols - 1) * gapRatio);
  const sizeFromH = availH / (rows + (rows - 1) * gapRatio);
  const clockSize = Math.max(16, Math.min(sizeFromW, sizeFromH));
  const gap = clockSize * gapRatio;

  const colors = theme === 'dark'
    ? { bg: '#0A0A0A', fg: '#F5F5F5', frame: 'rgba(245,245,245,0.15)', ui: 'rgba(245,245,245,0.7)', uiBg: 'rgba(20,20,20,0.7)', uiBorder: 'rgba(245,245,245,0.1)' }
    : { bg: '#FAFAFA', fg: '#0A0A0A', frame: 'rgba(10,10,10,0.15)', ui: 'rgba(10,10,10,0.7)', uiBg: 'rgba(255,255,255,0.8)', uiBorder: 'rgba(10,10,10,0.1)' };

  const activeAccent = accentColor === '__custom' ? customAccent : accentColor;

  const { angles, digitFlags } = useMemo(() => {
    if (showTime) {
      const hh = time.getHours();
      const mm = time.getMinutes();
      if (isMobile) {
        const result = buildMobileTimeAngles(cols, rows, hh, mm);
        for (let row = 0; row < rows; row++) {
          for (let col = 0; col < cols; col++) {
            const key = `${col},${row}`;
            if (!result.angles[key]) {
              result.angles[key] = modeAmbientField(col, row, now);
            }
          }
        }
        return result;
      }
      const desktopAngles = buildTimeAngles(cols, rows, hh, mm, now, modeAmbientField, (cols - 1) / 2, (rows - 1) / 2);
      const flags = {};
      const digitH = 5;
      const digitGap = 1;
      const colonW = 1;
      const colonGap = 1;
      const dh1 = Math.floor(hh / 10);
      const dh2 = hh % 10;
      const dm1 = Math.floor(mm / 10);
      const dm2 = mm % 10;
      const dDigits = [dh1, dh2, dm1, dm2];
      const dWidths = dDigits.map(d => DIGIT_WIDTHS[d] || 3);
      const dTotalW = dWidths[0] + digitGap + dWidths[1] + colonGap + colonW + colonGap + dWidths[2] + digitGap + dWidths[3];
      const dStartCol = Math.floor((cols - dTotalW) / 2);
      const dStartRow = Math.floor((rows - digitH) / 2);
      const dDigitStartCols = [
        dStartCol,
        dStartCol + dWidths[0] + digitGap,
        dStartCol + dWidths[0] + digitGap + dWidths[1] + colonGap + colonW + colonGap,
        dStartCol + dWidths[0] + digitGap + dWidths[1] + colonGap + colonW + colonGap + dWidths[2] + digitGap
      ];
      dDigits.forEach((digit, di) => {
        const sc = dDigitStartCols[di];
        const dw = dWidths[di];
        for (let r = 0; r < digitH; r++) {
          for (let c = 0; c < dw; c++) {
            const idx = r * dw + c;
            const pat = DIGIT_PATTERNS[digit] ? DIGIT_PATTERNS[digit][idx] : HIDDEN;
            const [a, b] = pat;
            const key = `${sc + c},${dStartRow + r}`;
            if (!(a === 225 && b === 225)) flags[key] = true;
          }
        }
      });
      const dColonCol = dStartCol + dWidths[0] + digitGap + dWidths[1] + colonGap;
      flags[`${dColonCol},${dStartRow + 1}`] = true;
      flags[`${dColonCol},${dStartRow + 3}`] = true;
      return { angles: desktopAngles, digitFlags: flags };
    }
    return { angles: buildModeAngles(cols, rows, mode, now), digitFlags: {} };
  }, [showTime, mode, cols, rows, time, now, isMobile]);

  const clocks = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const key = `${col},${row}`;
      const [h, m] = angles[key] || HIDDEN;
      const isDigit = digitFlags[key];
      let accent = null;
      let cellOpacity = 1;
      if (showTime && isDigit && activeAccent) {
        accent = activeAccent;
      } else if (!showTime) {
        const isPortrait = rows > cols;
        const intro = waveIntroColor(col, row, cols, rows, now, theme === 'dark', isPortrait);
        accent = intro.color;
        cellOpacity = intro.opacity;
      }
      clocks.push(
        <div key={key} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: cellOpacity, transition: 'opacity 0.4s' }}>
          <ClockFace hourAngle={h} minuteAngle={m} size={clockSize} color={colors.fg} accentColor={accent} />
        </div>
      );
    }
  }

  const modeLabel = showTime ? 'TIME' : mode.toUpperCase();
  const headerText = modeLabel + (showTime ? ` · ${String(time.getHours()).padStart(2,'0')}:${String(time.getMinutes()).padStart(2,'0')}` : '');

  return (
    <div style={{
      width: '100vw', height: '100vh',
      background: colors.bg,
      color: colors.fg,
      position: 'relative',
      overflow: 'hidden',
      transition: 'background 0.4s, color 0.4s'
    }}>
      <style>{`
        @keyframes cg-pulse {
          0%, 100% { box-shadow: 0 0 0 0 currentColor; }
          50% { box-shadow: 0 0 0 3px currentColor; }
        }
      `}</style>

      <div style={{
        position: 'absolute',
        top: padTop, left: padX, right: padX, bottom: padBot,
        border: `1px solid ${colors.frame}`,
        borderRadius: 4,
        display: 'flex',
        flexDirection: 'column'
      }}>
        <div style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: clockSize * 0.5
        }}>
          <div style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${cols}, ${clockSize}px)`,
            gridTemplateRows: `repeat(${rows}, ${clockSize}px)`,
            gap: `${gap}px`
          }}>
            {clocks}
          </div>
        </div>
      </div>

      {showUI && (
        <div style={{
          position: 'absolute',
          top: padTop + 16,
          left: padX + 16,
          right: padX + 16,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          pointerEvents: 'none',
          zIndex: 10
        }}>
          <div style={{ pointerEvents: 'none' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ width: 6, height: 6, borderRadius: 1, background: activeAccent || colors.fg, transition: 'background 0.4s' }} />
              <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.16em', color: colors.fg }}>CLOCKGRID</span>
            </div>
            <div style={{ marginTop: 4, marginLeft: 14, fontSize: 9, letterSpacing: '0.16em', color: colors.ui }}>{headerText}</div>
          </div>
          <div style={{ display: 'flex', gap: 8, pointerEvents: 'auto' }}>
            <IconBtn colors={colors} onClick={() => setShowInfo(true)} label="i" />
            <IconBtn colors={colors} onClick={() => setShowSettings(true)} label="◐" />
            <IconBtn colors={colors} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} label={theme === 'dark' ? '☀' : '☾'} />
            <IconBtn colors={colors} onClick={() => setShowUI(false)} label="×" />
          </div>
        </div>
      )}

      {!showUI && (
        <button
          onClick={() => setShowUI(true)}
          style={{
            position: 'absolute', top: padTop + 16, right: padX + 16,
            width: 32, height: 32,
            background: colors.uiBg, border: `1px solid ${colors.uiBorder}`,
            borderRadius: 6, color: colors.fg,
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            zIndex: 10
          }}
        >≡</button>
      )}

      {showUI && (
        <div style={{
          position: 'absolute',
          bottom: padBot + 16,
          left: padX + 16,
          right: padX + 16,
          padding: 14,
          background: colors.uiBg,
          border: `1px solid ${colors.uiBorder}`,
          borderRadius: 14,
          backdropFilter: 'blur(20px) saturate(1.2)',
          WebkitBackdropFilter: 'blur(20px) saturate(1.2)',
          display: 'flex',
          flexDirection: isMobile ? 'column' : 'row',
          flexWrap: 'wrap',
          gap: isMobile ? 10 : 6,
          alignItems: isMobile ? 'stretch' : 'center',
          zIndex: 10,
          maxHeight: isMobile ? '50vh' : 'auto',
          overflowY: 'auto'
        }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            <Pill active={showTime} onClick={() => setShowTime(true)} colors={colors}>Time</Pill>
            <span style={{ width: 1, height: 16, background: colors.uiBorder, margin: '0 4px' }} />
            {MODE_NAMES.map(n => (
              <Pill
                key={n}
                active={!showTime && mode === n}
                onClick={() => { setShowTime(false); setMode(n); }}
                colors={colors}
              >{n}</Pill>
            ))}
          </div>

          <div style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 6,
            alignItems: 'center',
            marginLeft: isMobile ? 0 : 'auto',
            paddingLeft: isMobile ? 0 : 8,
            borderLeft: isMobile ? 'none' : `1px solid ${colors.uiBorder}`,
            paddingTop: isMobile ? 8 : 0,
            borderTop: isMobile ? `1px solid ${colors.uiBorder}` : 'none'
          }}>
            <span style={{ fontSize: 9, letterSpacing: '0.14em', color: colors.ui, marginRight: 4 }}>ACCENT</span>
            {ACCENT_PALETTE.map(p => {
              const isActive = accentColor === p.color;
              return (
                <button
                  key={p.name}
                  onClick={() => setAccentColor(p.color)}
                  title={p.name}
                  style={{
                    width: 22, height: 22,
                    borderRadius: 6,
                    border: `1px solid ${isActive ? colors.fg : colors.uiBorder}`,
                    background: p.color || 'transparent',
                    position: 'relative',
                    cursor: 'pointer',
                    padding: 0,
                    transition: 'border-color 0.2s',
                    color: p.color || colors.fg,
                    animation: isActive ? 'cg-pulse 1.6s ease-in-out infinite' : 'none'
                  }}
                >
                  {!p.color && (
                    <span style={{
                      position: 'absolute', inset: 0,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: 13, color: colors.fg
                    }}>○</span>
                  )}
                </button>
              );
            })}
            <button
              onClick={() => setAccentColor('__custom')}
              title="Custom"
              style={{
                width: 22, height: 22,
                borderRadius: 6,
                border: `1px solid ${accentColor === '__custom' ? colors.fg : colors.uiBorder}`,
                background: customAccent,
                cursor: 'pointer',
                padding: 0,
                position: 'relative',
                color: customAccent,
                animation: accentColor === '__custom' ? 'cg-pulse 1.6s ease-in-out infinite' : 'none'
              }}
            >
              <input
                type="color"
                value={customAccent}
                onChange={(e) => { setCustomAccent(e.target.value); setAccentColor('__custom'); }}
                style={{
                  position: 'absolute', inset: 0,
                  opacity: 0, cursor: 'pointer', border: 'none', padding: 0
                }}
              />
            </button>
          </div>
        </div>
      )}

      <div style={{
        position: 'absolute',
        bottom: 8, left: 0, right: 0,
        textAlign: 'center',
        fontFamily: "'Instrument Serif', serif",
        fontStyle: 'italic',
        fontSize: 12,
        color: colors.ui,
        opacity: 0.6,
        pointerEvents: 'none',
        zIndex: 5
      }}>
        by Ashlen Singh
      </div>

      {showInfo && (
        <Modal onClose={() => setShowInfo(false)} colors={colors} title="CLOCKGRID">
          <p style={{ fontSize: 13, lineHeight: 1.6, color: colors.ui, marginBottom: 12 }}>
            A grid of analog clocks that choreograph to display the current time as digital-style numerals.
            Inspired by ClockClock by Humans Since 1982.
          </p>
          <p style={{ fontSize: 13, lineHeight: 1.6, color: colors.ui, marginBottom: 16 }}>
            Switch between time display and 6 ambient pattern modes. Hands ease toward target positions
            with spring physics, creating a mechanical choreography across the grid.
          </p>
          <div style={{
            paddingTop: 12,
            borderTop: `1px solid ${colors.uiBorder}`,
            fontFamily: "'Instrument Serif', serif",
            fontStyle: 'italic',
            fontSize: 14,
            color: colors.fg,
            textAlign: 'center'
          }}>
            Created by Ashlen Singh · 2026
          </div>
        </Modal>
      )}

      {showSettings && (
        <Modal onClose={() => setShowSettings(false)} colors={colors} title="SETTINGS">
          <div style={{ fontSize: 11, letterSpacing: '0.14em', color: colors.ui, marginBottom: 8 }}>THEME</div>
          <div style={{ display: 'flex', gap: 6, marginBottom: 16 }}>
            <Pill active={theme === 'dark'} onClick={() => setTheme('dark')} colors={colors}>Dark</Pill>
            <Pill active={theme === 'light'} onClick={() => setTheme('light')} colors={colors}>Light</Pill>
          </div>
          <p style={{ fontSize: 12, lineHeight: 1.6, color: colors.ui }}>
            Pick an accent color in the bottom panel to tint the time digits. Custom colors are saved automatically.
          </p>
        </Modal>
      )}
    </div>
  );
}

/* ============================================================================
   6. UI PRIMITIVES
   ============================================================================ */
function IconBtn({ colors, onClick, label }) {
  return (
    <button
      onClick={onClick}
      style={{
        width: 32, height: 32,
        background: colors.uiBg,
        border: `1px solid ${colors.uiBorder}`,
        borderRadius: 6,
        color: colors.fg,
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        fontSize: 14,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        transition: 'all 0.2s'
      }}
    >{label}</button>
  );
}

function Pill({ active, onClick, colors, children }) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: '7px 12px',
        background: active ? (colors.bg === '#0A0A0A' ? 'rgba(245,245,245,0.1)' : 'rgba(10,10,10,0.08)') : 'transparent',
        border: `1px solid ${active ? colors.fg : colors.uiBorder}`,
        borderRadius: 8,
        color: active ? colors.fg : colors.ui,
        fontSize: 10.5,
        fontWeight: 500,
        letterSpacing: '0.08em',
        textTransform: 'uppercase',
        transition: 'all 0.2s'
      }}
    >{children}</button>
  );
}

function Modal({ onClose, colors, title, children }) {
  return (
    <div
      onClick={onClose}
      style={{
        position: 'absolute', inset: 0,
        background: 'rgba(0,0,0,0.5)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
        zIndex: 100
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%', maxWidth: 380,
          background: colors.bg,
          border: `1px solid ${colors.uiBorder}`,
          borderRadius: 16,
          padding: 20
        }}
      >
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 16
        }}>
          <div style={{
            fontSize: 13,
            fontWeight: 600,
            letterSpacing: '0.14em',
            color: colors.fg
          }}>{title}</div>
          <button
            onClick={onClose}
            style={{
              width: 28, height: 28,
              border: `1px solid ${colors.uiBorder}`,
              borderRadius: 6,
              color: colors.fg,
              fontSize: 16
            }}
          >×</button>
        </div>
        {children}
      </div>
    </div>
  );
}
function Hand({ cx, cy, length, width, color, angle, spring }) {
  return (
    <motion.line
      x1={cx} y1={cy}
      x2={cx} y2={cy - length}
      strokeWidth={width}
      strokeLinecap="round"
      animate={{ rotate: angle, stroke: color }}
      transition={{ rotate: spring, stroke: { duration: 0.6, ease: 'easeInOut' } }}
      style={{ transformOrigin: `${cx}px ${cy}px`, transformBox: 'view-box' }}
    />
  );
}