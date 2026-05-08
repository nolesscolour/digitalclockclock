import { useState } from 'react';
import { motion } from 'framer-motion';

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

function Hand({ cx, cy, length, width, color, angle }) {
  return (
    <motion.line
      x1={cx} y1={cy}
      x2={cx} y2={cy - length}
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
      animate={{ rotate: angle }}
      transition={{ type: 'spring', stiffness: 120, damping: 14 }}
      style={{ transformOrigin: `${cx}px ${cy}px`, transformBox: 'view-box' }}
    />
  );
}

function ClockFace({ hourAngle, minuteAngle, size = 60, color = '#F5F5F5' }) {
  const D = size;
  const r = D / 2;
  const strokeW = D * 0.012;
  const handLen = D * 0.46;
  const handW = D * 0.05;

  return (
    <svg width={D} height={D} viewBox={`0 0 ${D} ${D}`} style={{ overflow: 'visible' }}>
      <circle
        cx={r} cy={r} r={r - strokeW / 2}
        fill="none"
        stroke={color}
        strokeWidth={strokeW}
        opacity={0.25}
      />
      <Hand cx={r} cy={r} length={handLen} width={handW} color={color} angle={hourAngle} />
      <Hand cx={r} cy={r} length={handLen} width={handW} color={color} angle={minuteAngle} />
    </svg>
  );
}

function DigitGlyph({ digit, size = 80, color = '#F5F5F5' }) {
  const pattern = DIGIT_PATTERNS[digit];
  const cols = 3;
  const rows = 5;
  const gap = size * 0.04;

  const cells = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      const [h, m] = pattern[idx] || HIDDEN;
      cells.push(
        <div key={`${r}-${c}`} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <ClockFace hourAngle={h} minuteAngle={m} size={size} color={color} />
        </div>
      );
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
      <div style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${cols}, ${size}px)`,
        gridTemplateRows: `repeat(${rows}, ${size}px)`,
        gap: `${gap}px`
      }}>
        {cells}
      </div>
      <div style={{
        fontFamily: 'Geist Mono, ui-monospace, monospace',
        fontSize: 14,
        fontWeight: 600,
        color: '#888',
        letterSpacing: '0.1em'
      }}>{digit}</div>
    </div>
  );
}

export default function DigitTest() {
  const [size, setSize] = useState(60);

  return (
    <div style={{
      width: '100vw',
      minHeight: '100vh',
      background: '#0A0A0A',
      color: '#F5F5F5',
      padding: 40,
      fontFamily: 'Geist Mono, ui-monospace, monospace',
      overflowX: 'auto'
    }}>
      <div style={{ marginBottom: 30 }}>
        <h1 style={{ fontSize: 18, fontWeight: 600, letterSpacing: '0.16em', marginBottom: 8 }}>DIGIT TEST</h1>
        <p style={{ fontSize: 12, color: '#888', letterSpacing: '0.08em' }}>
          All 10 digits side-by-side. Each in 3 cols × 5 rows.
        </p>
        <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: 11, color: '#888' }}>SIZE</span>
          <input
            type="range"
            min={40}
            max={100}
            value={size}
            onChange={(e) => setSize(parseInt(e.target.value))}
            style={{ width: 200 }}
          />
          <span style={{ fontSize: 11, color: '#aaa' }}>{size}px</span>
        </div>
      </div>

      <div style={{
        display: 'flex',
        gap: size * 0.6,
        alignItems: 'flex-start',
        flexWrap: 'wrap'
      }}>
        {[0,1,2,3,4,5,6,7,8,9].map(d => (
          <DigitGlyph key={d} digit={d} size={size} color="#F5F5F5" />
        ))}
      </div>
    </div>
  );
}