interface MotifProps {
  glyph?: string;
  count?: number;
}

const INDIGO = '#1B3B6F';
const INDIGO_MID = '#2D5894';
const INDIGO_LIGHT = '#5A81B4';
const ROSE = '#B55B6B';
const ROSE_LIGHT = '#D996A1';
const ROSE_DEEP = '#8E3E4E';
const GOLD = '#C8A96A';
const SAGE = '#4C7261';
const SAGE_DARK = '#2B4E40';
const WEDGEWOOD_BLUE = '#6F95BA';

/**
 * ミントン／マイセン風の大振りな手描き芍薬モチーフ（隅・装飾用）
 */
function MintonPeony({
  cx,
  cy,
  scale = 1,
  variant = 'rose',
  rotate = 0,
}: {
  cx: number;
  cy: number;
  scale?: number;
  variant?: 'rose' | 'indigo';
  rotate?: number;
}) {
  const main = variant === 'rose' ? ROSE : INDIGO_MID;
  const light = variant === 'rose' ? ROSE_LIGHT : '#8DB0D9';
  const deep = variant === 'rose' ? ROSE_DEEP : INDIGO;

  return (
    <g transform={`translate(${cx} ${cy}) rotate(${rotate}) scale(${scale})`}>
      {/* 葉（大振りのボタニカルリーフ） */}
      <path
        d="M -14 2 C -22 -4 -22 -14 -12 -12 C -8 -8 -6 -3 -4 0 Z"
        fill={SAGE}
        stroke={SAGE_DARK}
        strokeWidth="0.7"
      />
      <path
        d="M 14 2 C 22 -4 22 -14 12 -12 C 8 -8 6 -3 4 0 Z"
        fill={SAGE}
        stroke={SAGE_DARK}
        strokeWidth="0.7"
      />
      <path
        d="M -4 11 C -10 19 -2 24 4 17 C 5 14 3 11 0 9 Z"
        fill={SAGE}
        stroke={SAGE_DARK}
        strokeWidth="0.7"
      />
      {/* 外側花弁 */}
      <path
        d="M 0 -13 C 8 -14 14 -7 12 1 C 14 8 7 13 0 11 C -7 13 -14 8 -12 1 C -14 -7 -8 -14 0 -13 Z"
        fill={light}
        stroke={deep}
        strokeWidth="0.8"
      />
      {/* 中層花弁 */}
      <path
        d="M -8 -6 C -4 -11 4 -11 8 -6 C 11 0 7 8 0 8 C -7 8 -11 0 -8 -6 Z"
        fill={main}
        stroke={deep}
        strokeWidth="0.75"
      />
      {/* 内側花弁と花芯 */}
      <path
        d="M -4 -3 C -2 -7 3 -7 5 -3 C 6 2 3 5 0 5 C -4 5 -6 1 -4 -3 Z"
        fill={light}
        stroke={deep}
        strokeWidth="0.6"
      />
      <circle cx="0" cy="0" r="2.2" fill={GOLD} stroke={deep} strokeWidth="0.5" />
    </g>
  );
}

/**
 * 一萬：藍縞の虎と芍薬・金彩枠
 */
export function Manzu1TigerSvg() {
  return (
    <svg viewBox="0 0 100 140" className="om-tile-svg" aria-hidden="true">
      {/* 四隅の大振り芍薬 */}
      <MintonPeony cx={16} cy={18} scale={0.82} variant="rose" rotate={-15} />
      <MintonPeony cx={84} cy={18} scale={0.78} variant="rose" rotate={20} />
      <MintonPeony cx={17} cy={120} scale={0.86} variant="rose" rotate={15} />
      <MintonPeony cx={83} cy={119} scale={0.82} variant="indigo" rotate={-25} />

      {/* 上部「萬」 */}
      <text
        x="50"
        y="31"
        textAnchor="middle"
        fill={INDIGO}
        fontSize="21"
        fontWeight="700"
        fontFamily="'Shippori Mincho', 'Yu Mincho', serif"
      >
        萬
      </text>

      {/* シノワズリ風 藍縞の虎（手描き陶磁器調） */}
      <g transform="translate(50 79)">
        {/* 草葉・地面の葉 */}
        <path
          d="M -26 20 C -18 10 -6 12 0 18 C 8 11 20 11 27 20 C 14 25 -14 25 -26 20 Z"
          fill={SAGE}
          stroke={SAGE_DARK}
          strokeWidth="0.7"
        />
        {/* 尾 */}
        <path
          d="M -16 14 C -28 14 -30 -4 -22 -12 C -20 -14 -17 -12 -19 -9 C -24 -2 -22 9 -14 10"
          fill="none"
          stroke={INDIGO}
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <path
          d="M -24 5 L -20 3 M -25 -2 L -21 -3 M -23 -8 L -20 -8"
          stroke="#FAF6EE"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        {/* 胴体 */}
        <path
          d="M -17 15 C -19 2 -11 -12 3 -12 C 13 -12 18 -3 17 10 L 17 20 L 10 20 L 10 8 C 4 10 -5 10 -10 17 L -17 17 Z"
          fill="#DDE7F2"
          stroke={INDIGO}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        {/* 藍の虎縞 */}
        <path
          d="M -11 -3 C -6 -2 -4 1 -6 4 M -4 -9 C 1 -6 2 -1 -1 3 M 5 -9 C 8 -5 9 0 6 4 M -14 6 C -9 6 -7 9 -9 12"
          fill="none"
          stroke={INDIGO}
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        {/* 前足 */}
        <path
          d="M 10 10 L 23 14 C 25 15 24 18 21 18 L 9 16"
          fill="#DDE7F2"
          stroke={INDIGO}
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
        {/* 頭部（品格ある横向き） */}
        <path
          d="M 2 -14 C 1 -22 7 -27 15 -26 C 21 -25 25 -20 24 -14 C 23 -9 17 -7 11 -7 C 6 -7 2 -10 2 -14 Z"
          fill="#EBF1F8"
          stroke={INDIGO}
          strokeWidth="1.2"
        />
        {/* 耳 */}
        <path d="M 5 -23 L 3 -29 L 10 -25 Z" fill="#C9D9EC" stroke={INDIGO} strokeWidth="1" />
        <path d="M 16 -24 L 20 -29 L 21 -22 Z" fill="#C9D9EC" stroke={INDIGO} strokeWidth="1" />
        {/* 顔の紋様・瞳・髭 */}
        <path d="M 10 -22 L 13 -19 L 16 -22 M 13 -24 L 13 -18" stroke={INDIGO} strokeWidth="1" fill="none" />
        <circle cx="17.5" cy="-17" r="1.2" fill={INDIGO} />
        <circle cx="22.5" cy="-14.5" r="1.1" fill={INDIGO} />
        <path d="M 19 -12 L 26 -11 M 19 -10 L 25 -8" stroke={INDIGO} strokeWidth="0.7" />
      </g>

      {/* 手前の小芍薬（アクセント） */}
      <MintonPeony cx={52} cy={118} scale={0.72} variant="rose" rotate={0} />
    </svg>
  );
}

/**
 * 萬子 2〜9：明瞭な漢数字＋「萬」＋四隅の大輪芍薬フレーム
 */
export function ManzuNumberSvg({ glyph = '二' }: MotifProps) {
  return (
    <svg viewBox="0 0 100 140" className="om-tile-svg" aria-hidden="true">
      {/* 繊細な金彩内枠 */}
      <rect
        x="10"
        y="10"
        width="80"
        height="120"
        rx="4"
        fill="none"
        stroke={GOLD}
        strokeWidth="0.9"
        opacity="0.85"
      />
      {/* 四隅の大振り芍薬 */}
      <MintonPeony cx={16} cy={16} scale={0.62} variant="rose" rotate={-20} />
      <MintonPeony cx={84} cy={16} scale={0.62} variant="indigo" rotate={25} />
      <MintonPeony cx={16} cy={124} scale={0.62} variant="indigo" rotate={15} />
      <MintonPeony cx={84} cy={124} scale={0.62} variant="rose" rotate={-15} />

      {/* 漢数字 */}
      <text
        x="50"
        y="62"
        textAnchor="middle"
        fill={INDIGO}
        fontSize="44"
        fontWeight="700"
        fontFamily="'Shippori Mincho', 'Yu Mincho', serif"
      >
        {glyph}
      </text>
      {/* 繊細な区切り金線 */}
      <line x1="30" y1="74" x2="70" y2="74" stroke={GOLD} strokeWidth="0.9" />
      {/* 「萬」 */}
      <text
        x="50"
        y="112"
        textAnchor="middle"
        fill={ROSE_DEEP}
        fontSize="36"
        fontWeight="700"
        fontFamily="'Shippori Mincho', 'Yu Mincho', serif"
      >
        萬
      </text>
    </svg>
  );
}

/**
 * 一筒：金彩円枠の大芍薬＋四隅芍薬
 */
export function Pinzu1PeonySvg() {
  return (
    <svg viewBox="0 0 100 140" className="om-tile-svg" aria-hidden="true">
      {/* 四隅の芍薬（藍と薔薇） */}
      <MintonPeony cx={18} cy={19} scale={0.78} variant="indigo" rotate={-25} />
      <MintonPeony cx={82} cy={19} scale={0.78} variant="rose" rotate={20} />
      <MintonPeony cx={18} cy={121} scale={0.78} variant="rose" rotate={15} />
      <MintonPeony cx={82} cy={121} scale={0.78} variant="indigo" rotate={-20} />

      {/* 金彩二重メダリオン円 */}
      <circle cx="50" cy="70" r="30" fill="#FDFBF7" stroke={GOLD} strokeWidth="1.8" />
      <circle cx="50" cy="70" r="27" fill="none" stroke={INDIGO_LIGHT} strokeWidth="0.6" opacity="0.6" />

      {/* 中央の大輪芍薬 */}
      <MintonPeony cx={50} cy={70} scale={1.55} variant="rose" rotate={0} />
    </svg>
  );
}

const PINZU_COORDS: Record<number, Array<{ x: number; y: number; tone: 'indigo' | 'rose' }>> = {
  2: [
    { x: 50, y: 42, tone: 'indigo' },
    { x: 50, y: 98, tone: 'rose' },
  ],
  3: [
    { x: 26, y: 34, tone: 'indigo' },
    { x: 50, y: 70, tone: 'rose' },
    { x: 74, y: 106, tone: 'indigo' },
  ],
  4: [
    { x: 31, y: 40, tone: 'indigo' },
    { x: 69, y: 40, tone: 'rose' },
    { x: 31, y: 100, tone: 'rose' },
    { x: 69, y: 100, tone: 'indigo' },
  ],
  5: [
    { x: 27, y: 34, tone: 'indigo' },
    { x: 73, y: 34, tone: 'indigo' },
    { x: 50, y: 70, tone: 'rose' },
    { x: 27, y: 106, tone: 'indigo' },
    { x: 73, y: 106, tone: 'indigo' },
  ],
  6: [
    { x: 32, y: 30, tone: 'indigo' },
    { x: 68, y: 30, tone: 'indigo' },
    { x: 32, y: 70, tone: 'rose' },
    { x: 68, y: 70, tone: 'rose' },
    { x: 32, y: 110, tone: 'rose' },
    { x: 68, y: 110, tone: 'rose' },
  ],
  7: [
    { x: 24, y: 27, tone: 'indigo' },
    { x: 50, y: 38, tone: 'indigo' },
    { x: 76, y: 49, tone: 'indigo' },
    { x: 31, y: 82, tone: 'rose' },
    { x: 69, y: 82, tone: 'rose' },
    { x: 31, y: 114, tone: 'rose' },
    { x: 69, y: 114, tone: 'rose' },
  ],
  8: [
    { x: 32, y: 25, tone: 'indigo' },
    { x: 68, y: 25, tone: 'indigo' },
    { x: 32, y: 55, tone: 'indigo' },
    { x: 68, y: 55, tone: 'indigo' },
    { x: 32, y: 85, tone: 'rose' },
    { x: 68, y: 85, tone: 'rose' },
    { x: 32, y: 115, tone: 'rose' },
    { x: 68, y: 115, tone: 'rose' },
  ],
  9: [
    { x: 23, y: 29, tone: 'indigo' },
    { x: 50, y: 29, tone: 'indigo' },
    { x: 77, y: 29, tone: 'indigo' },
    { x: 23, y: 70, tone: 'rose' },
    { x: 50, y: 70, tone: 'rose' },
    { x: 77, y: 70, tone: 'rose' },
    { x: 23, y: 111, tone: 'indigo' },
    { x: 50, y: 111, tone: 'indigo' },
    { x: 77, y: 111, tone: 'indigo' },
  ],
};

function PeonyMedallion({
  cx,
  cy,
  radius,
  tone,
}: {
  cx: number;
  cy: number;
  radius: number;
  tone: 'indigo' | 'rose';
}) {
  const outer = tone === 'indigo' ? INDIGO : ROSE_DEEP;
  const petal = tone === 'indigo' ? INDIGO_MID : ROSE;
  const petalLight = tone === 'indigo' ? '#95B4DA' : ROSE_LIGHT;

  return (
    <g transform={`translate(${cx} ${cy})`}>
      <circle r={radius} fill="#FBF8F1" stroke={outer} strokeWidth="1.4" />
      <circle r={radius * 0.84} fill="none" stroke={GOLD} strokeWidth="1" />
      {/* 6枚花弁の芍薬ロゼット */}
      {[0, 60, 120, 180, 240, 300].map((angle) => (
        <ellipse
          key={angle}
          cx="0"
          cy={-radius * 0.42}
          rx={radius * 0.25}
          ry={radius * 0.34}
          fill={petalLight}
          stroke={outer}
          strokeWidth="0.7"
          transform={`rotate(${angle})`}
        />
      ))}
      {[30, 90, 150, 210, 270, 330].map((angle) => (
        <ellipse
          key={angle}
          cx="0"
          cy={-radius * 0.28}
          rx={radius * 0.18}
          ry={radius * 0.24}
          fill={petal}
          stroke={outer}
          strokeWidth="0.6"
          transform={`rotate(${angle})`}
        />
      ))}
      <circle r={radius * 0.19} fill={GOLD} stroke={outer} strokeWidth="0.6" />
    </g>
  );
}

/**
 * 筒子 2〜9：アプリ側で正確な個数の芍薬メダリオンを配置
 */
export function PinzuNumberSvg({ count = 2 }: MotifProps) {
  const safeCount = Math.min(9, Math.max(2, count));
  const coords = PINZU_COORDS[safeCount] ?? PINZU_COORDS[2];
  const radius = safeCount <= 3 ? 16.5 : safeCount <= 5 ? 14 : safeCount <= 7 ? 12.2 : 11.4;

  return (
    <svg viewBox="0 0 100 140" className="om-tile-svg" aria-hidden="true">
      <rect
        x="8"
        y="8"
        width="84"
        height="124"
        rx="4"
        fill="none"
        stroke={GOLD}
        strokeWidth="0.85"
        opacity="0.75"
      />
      {coords.map((pt, idx) => (
        <PeonyMedallion key={idx} cx={pt.x} cy={pt.y} radius={radius} tone={pt.tone} />
      ))}
    </svg>
  );
}

/**
 * 一索：芍薬に囲まれたパンダ（英国シノワズリ画風）
 */
export function Souzu1PandaSvg() {
  return (
    <svg viewBox="0 0 100 140" className="om-tile-svg" aria-hidden="true">
      <MintonPeony cx={18} cy={22} scale={0.85} variant="rose" rotate={-15} />
      <MintonPeony cx={82} cy={22} scale={0.82} variant="indigo" rotate={25} />
      <MintonPeony cx={20} cy={118} scale={0.85} variant="indigo" rotate={20} />
      <MintonPeony cx={80} cy={118} scale={0.85} variant="rose" rotate={-20} />

      {/* 脇の花枝 */}
      <MintonPeony cx={74} cy={58} scale={0.55} variant="rose" rotate={15} />
      <MintonPeony cx={24} cy={62} scale={0.52} variant="indigo" rotate={-15} />

      {/* 落ち着いた手描き風の座りパンダ */}
      <g transform="translate(50 76)">
        {/* 草の台座 */}
        <path
          d="M -22 22 C -12 16 12 16 22 22 C 10 26 -10 26 -22 22 Z"
          fill={SAGE}
          stroke={SAGE_DARK}
          strokeWidth="0.7"
        />
        {/* 後ろ足・肩 */}
        <ellipse cx="-10" cy="17" rx="8" ry="6" fill="#2A323D" />
        <ellipse cx="10" cy="17" rx="8" ry="6" fill="#2A323D" />
        {/* 胴体（アイボリー） */}
        <ellipse cx="0" cy="7" rx="15" ry="15" fill="#F8F5EE" stroke="#2A323D" strokeWidth="1.2" />
        {/* 黒の肩帯と腕 */}
        <path
          d="M -14 1 C -8 -5 8 -5 14 1 C 16 6 14 12 10 13 C 6 10 6 4 0 4 C -6 4 -6 10 -10 13 C -14 12 -16 6 -14 1 Z"
          fill="#2A323D"
        />
        {/* 頭部 */}
        <circle cx="0" cy="-14" r="13" fill="#FAF7F0" stroke="#2A323D" strokeWidth="1.2" />
        {/* 耳 */}
        <circle cx="-10" cy="-24" r="4.3" fill="#2A323D" />
        <circle cx="10" cy="-24" r="4.3" fill="#2A323D" />
        {/* アイパッチ */}
        <ellipse cx="-4.8" cy="-14.5" rx="3.8" ry="4.6" transform="rotate(-18 -4.8 -14.5)" fill="#2A323D" />
        <ellipse cx="4.8" cy="-14.5" rx="3.8" ry="4.6" transform="rotate(18 4.8 -14.5)" fill="#2A323D" />
        <circle cx="-4.4" cy="-14.8" r="1.1" fill="#FAF7F0" />
        <circle cx="4.4" cy="-14.8" r="1.1" fill="#FAF7F0" />
        {/* 鼻・口 */}
        <ellipse cx="0" cy="-10" rx="2.3" ry="1.5" fill="#2A323D" />
        <path d="M -2.5 -7.5 Q 0 -5.5 2.5 -7.5" fill="none" stroke="#2A323D" strokeWidth="0.9" />
      </g>
    </svg>
  );
}

const SOUZU_COORDS: Record<number, Array<{ x: number; y: number; h: number; tone: 'sage' | 'indigo' | 'rose' }>> = {
  2: [
    { x: 50, y: 40, h: 42, tone: 'sage' },
    { x: 50, y: 100, h: 42, tone: 'sage' },
  ],
  3: [
    { x: 50, y: 38, h: 40, tone: 'sage' },
    { x: 32, y: 98, h: 40, tone: 'indigo' },
    { x: 68, y: 98, h: 40, tone: 'indigo' },
  ],
  4: [
    { x: 32, y: 39, h: 42, tone: 'sage' },
    { x: 68, y: 39, h: 42, tone: 'indigo' },
    { x: 32, y: 101, h: 42, tone: 'indigo' },
    { x: 68, y: 101, h: 42, tone: 'sage' },
  ],
  5: [
    { x: 27, y: 36, h: 38, tone: 'sage' },
    { x: 73, y: 36, h: 38, tone: 'sage' },
    { x: 50, y: 70, h: 38, tone: 'rose' },
    { x: 27, y: 104, h: 38, tone: 'indigo' },
    { x: 73, y: 104, h: 38, tone: 'indigo' },
  ],
  6: [
    { x: 25, y: 39, h: 42, tone: 'sage' },
    { x: 50, y: 39, h: 42, tone: 'sage' },
    { x: 75, y: 39, h: 42, tone: 'sage' },
    { x: 25, y: 101, h: 42, tone: 'indigo' },
    { x: 50, y: 101, h: 42, tone: 'indigo' },
    { x: 75, y: 101, h: 42, tone: 'indigo' },
  ],
  7: [
    { x: 50, y: 25, h: 30, tone: 'rose' },
    { x: 25, y: 66, h: 32, tone: 'sage' },
    { x: 50, y: 66, h: 32, tone: 'sage' },
    { x: 75, y: 66, h: 32, tone: 'sage' },
    { x: 25, y: 112, h: 32, tone: 'indigo' },
    { x: 50, y: 112, h: 32, tone: 'indigo' },
    { x: 75, y: 112, h: 32, tone: 'indigo' },
  ],
  8: [
    { x: 22, y: 38, h: 40, tone: 'sage' },
    { x: 41, y: 38, h: 40, tone: 'indigo' },
    { x: 59, y: 38, h: 40, tone: 'indigo' },
    { x: 78, y: 38, h: 40, tone: 'sage' },
    { x: 22, y: 102, h: 40, tone: 'sage' },
    { x: 41, y: 102, h: 40, tone: 'rose' },
    { x: 59, y: 102, h: 40, tone: 'rose' },
    { x: 78, y: 102, h: 40, tone: 'sage' },
  ],
  9: [
    { x: 25, y: 27, h: 31, tone: 'sage' },
    { x: 50, y: 27, h: 31, tone: 'rose' },
    { x: 75, y: 27, h: 31, tone: 'sage' },
    { x: 25, y: 70, h: 31, tone: 'indigo' },
    { x: 50, y: 70, h: 31, tone: 'rose' },
    { x: 75, y: 70, h: 31, tone: 'indigo' },
    { x: 25, y: 113, h: 31, tone: 'sage' },
    { x: 50, y: 113, h: 31, tone: 'rose' },
    { x: 75, y: 113, h: 31, tone: 'sage' },
  ],
};

function FlowerBranch({
  x,
  y,
  height,
  tone,
}: {
  x: number;
  y: number;
  height: number;
  tone: 'sage' | 'indigo' | 'rose';
}) {
  const half = height / 2;
  const stemStroke = tone === 'rose' ? ROSE_DEEP : tone === 'indigo' ? INDIGO : SAGE_DARK;
  const stemFill = tone === 'rose' ? ROSE : tone === 'indigo' ? INDIGO_MID : SAGE;
  const budColor = tone === 'rose' ? ROSE_LIGHT : tone === 'indigo' ? '#89AEDB' : ROSE_LIGHT;

  return (
    <g transform={`translate(${x} ${y})`}>
      {/* 節のある花枝の幹 */}
      <rect
        x="-3.2"
        y={-half}
        width="6.4"
        height={height}
        rx="3"
        fill={stemFill}
        stroke={stemStroke}
        strokeWidth="1"
      />
      {/* 節目・金彩リング */}
      <line x1="-4.5" y1={-half * 0.35} x2="4.5" y2={-half * 0.35} stroke={GOLD} strokeWidth="1.2" />
      <line x1="-4.5" y1={half * 0.35} x2="4.5" y2={half * 0.35} stroke={GOLD} strokeWidth="1.2" />
      {/* 対生する小葉 */}
      <path d="M -3 -2 Q -9 -6 -7 -10 Q -3 -7 -3 -2 Z" fill={SAGE} stroke={SAGE_DARK} strokeWidth="0.6" />
      <path d="M 3 3 Q 9 -1 7 -5 Q 3 -2 3 3 Z" fill={SAGE} stroke={SAGE_DARK} strokeWidth="0.6" />
      {/* 上下の蕾アクセント */}
      <circle cx="0" cy={-half + 2.5} r="2.6" fill={budColor} stroke={stemStroke} strokeWidth="0.7" />
      <circle cx="0" cy={half - 2.5} r="2.2" fill={GOLD} stroke={stemStroke} strokeWidth="0.6" />
    </g>
  );
}

/**
 * 索子 2〜9：アプリ側で正確な本数の花枝を描画
 */
export function SouzuNumberSvg({ count = 2 }: MotifProps) {
  const safeCount = Math.min(9, Math.max(2, count));
  const branches = SOUZU_COORDS[safeCount] ?? SOUZU_COORDS[2];

  return (
    <svg viewBox="0 0 100 140" className="om-tile-svg" aria-hidden="true">
      <rect
        x="8"
        y="8"
        width="84"
        height="124"
        rx="4"
        fill="none"
        stroke={GOLD}
        strokeWidth="0.85"
        opacity="0.75"
      />
      {branches.map((branch, idx) => (
        <FlowerBranch key={idx} x={branch.x} y={branch.y} height={branch.h} tone={branch.tone} />
      ))}
    </svg>
  );
}

/**
 * 字牌：マイセン・ブルーオニオン風の藍単色唐草フレーム
 */
export function HonorBlueOnionSvg({ glyph = '東' }: MotifProps) {
  const isHaku = glyph === '白';

  return (
    <svg viewBox="0 0 100 140" className="om-tile-svg" aria-hidden="true">
      {/* 藍単色 外周唐草ライン */}
      <rect x="7" y="7" width="86" height="126" rx="5" fill="none" stroke={INDIGO} strokeWidth="1.5" />
      <rect x="11" y="11" width="78" height="118" rx="4" fill="none" stroke={INDIGO_MID} strokeWidth="0.7" />

      {/* 四隅・上下のブルーオニオン柘榴／玉葱唐草モチーフ（藍単色） */}
      {[
        { x: 20, y: 20, r: 0 },
        { x: 80, y: 20, r: 90 },
        { x: 80, y: 120, r: 180 },
        { x: 20, y: 120, r: 270 },
      ].map((corner, i) => (
        <g key={i} transform={`translate(${corner.x} ${corner.y}) rotate(${corner.r})`}>
          <path
            d="M 0 -7 C 5 -6 7 0 4 5 C 1 8 -5 6 -6 1 C -7 -4 -4 -7 0 -7 Z"
            fill="#DDE7F2"
            stroke={INDIGO}
            strokeWidth="1.1"
          />
          <path d="M -2 -3 C 0 -5 3 -3 2 1 C 1 3 -2 2 -2 -3 Z" fill={INDIGO} />
          <path
            d="M 7 -2 Q 16 -4 19 2 M -2 7 Q -4 16 2 19"
            fill="none"
            stroke={INDIGO}
            strokeWidth="1"
            strokeLinecap="round"
          />
          <circle cx="13" cy="-2" r="1.4" fill={INDIGO} />
          <circle cx="-2" cy="13" r="1.4" fill={INDIGO} />
        </g>
      ))}

      {/* 上下中央の藍唐草メダリオン */}
      {[20, 120].map((cy, idx) => (
        <g key={idx} transform={`translate(50 ${cy})`}>
          <ellipse cx="0" cy="0" rx="8" ry="4.5" fill="#DDE7F2" stroke={INDIGO} strokeWidth="1" />
          <path d="M -14 0 Q -10 -4 -8 0 M 8 0 Q 10 -4 14 0" fill="none" stroke={INDIGO} strokeWidth="1" />
          <circle cx="0" cy="0" r="1.6" fill={INDIGO} />
        </g>
      ))}

      {/* 左右中央の藍蔓 */}
      {[15, 85].map((cx, idx) => (
        <g key={idx} transform={`translate(${cx} 70)`}>
          <path d="M 0 -18 Q -4 -9 0 0 Q 4 9 0 18" fill="none" stroke={INDIGO} strokeWidth="1" />
          <circle cx="0" cy="0" r="2.2" fill="#DDE7F2" stroke={INDIGO} strokeWidth="0.9" />
        </g>
      ))}

      {isHaku ? (
        /* 白牌は中央を白磁の余白とし、気品ある藍の二重窓枠を配する */
        <rect
          x="26"
          y="36"
          width="48"
          height="68"
          rx="4"
          fill="#FAF6EE"
          stroke={INDIGO}
          strokeWidth="1.3"
        />
      ) : (
        <text
          x="50"
          y="88"
          textAnchor="middle"
          fill={INDIGO}
          fontSize="48"
          fontWeight="700"
          fontFamily="'Shippori Mincho', 'Yu Mincho', serif"
        >
          {glyph}
        </text>
      )}
    </svg>
  );
}

/**
 * 花牌（春夏秋冬）：ピンク単色の手描き芍薬唐草
 */
export function FlowerPinkPeonySvg({ glyph = '春' }: MotifProps) {
  return (
    <svg viewBox="0 0 100 140" className="om-tile-svg" aria-hidden="true">
      <rect x="8" y="8" width="84" height="124" rx="5" fill="none" stroke={ROSE_DEEP} strokeWidth="1.2" />

      {/* ピンク単色の大振り芍薬（右上・左下） */}
      {[
        { x: 74, y: 26, s: 0.95, r: 15 },
        { x: 26, y: 114, s: 0.95, r: -165 },
        { x: 22, y: 24, s: 0.65, r: -35 },
        { x: 78, y: 116, s: 0.65, r: 145 },
      ].map((p, idx) => (
        <g key={idx} transform={`translate(${p.x} ${p.y}) rotate(${p.r}) scale(${p.s})`}>
          <path
            d="M -14 2 C -20 -6 -12 -14 -4 -8 M 14 2 C 20 -6 12 -14 4 -8"
            fill="none"
            stroke={ROSE_DEEP}
            strokeWidth="1"
          />
          <path
            d="M 0 -13 C 8 -13 13 -6 11 1 C 13 8 6 12 0 10 C -6 12 -13 8 -11 1 C -13 -6 -8 -13 0 -13 Z"
            fill="#F2D7DC"
            stroke={ROSE_DEEP}
            strokeWidth="0.9"
          />
          <path
            d="M -6 -5 C -3 -9 3 -9 6 -5 C 8 0 5 6 0 6 C -5 6 -8 0 -6 -5 Z"
            fill={ROSE_LIGHT}
            stroke={ROSE_DEEP}
            strokeWidth="0.8"
          />
          <circle cx="0" cy="0" r="2" fill={ROSE_DEEP} />
        </g>
      ))}

      {/* ピンク単色唐草 */}
      <path
        d="M 16 44 Q 10 70 18 94 M 84 46 Q 90 70 82 96"
        fill="none"
        stroke={ROSE}
        strokeWidth="1.1"
        strokeLinecap="round"
      />

      <text
        x="50"
        y="86"
        textAnchor="middle"
        fill={ROSE_DEEP}
        fontSize="42"
        fontWeight="700"
        fontFamily="'Shippori Mincho', 'Yu Mincho', serif"
      >
        {glyph}
      </text>
    </svg>
  );
}

/**
 * 牌の裏面：青地に芍薬と矢車菊の花リース・金彩縁取り
 */
export function TileBackWreathSvg() {
  const wreathAngles = [0, 45, 90, 135, 180, 225, 270, 315];

  return (
    <svg viewBox="0 0 100 140" className="om-tile-svg" aria-hidden="true">
      <rect x="4" y="4" width="92" height="132" rx="6" fill={WEDGEWOOD_BLUE} stroke={GOLD} strokeWidth="1.8" />
      <rect x="8.5" y="8.5" width="83" height="123" rx="4" fill="none" stroke="#E8D7B2" strokeWidth="0.85" />

      {/* 四隅の芍薬アクセント */}
      <MintonPeony cx={19} cy={20} scale={0.62} variant="rose" rotate={-20} />
      <MintonPeony cx={81} cy={20} scale={0.62} variant="rose" rotate={20} />
      <MintonPeony cx={19} cy={120} scale={0.62} variant="rose" rotate={20} />
      <MintonPeony cx={81} cy={120} scale={0.62} variant="rose" rotate={-20} />

      {/* 中央の花のリース */}
      <circle cx="50" cy="70" r="23" fill="none" stroke={SAGE_DARK} strokeWidth="2.4" opacity="0.65" />
      {wreathAngles.map((deg, idx) => {
        const rad = (deg * Math.PI) / 180;
        const cx = 50 + Math.cos(rad) * 23;
        const cy = 70 + Math.sin(rad) * 23;
        const variant = idx % 2 === 0 ? 'rose' : 'indigo';
        return (
          <MintonPeony
            key={deg}
            cx={cx}
            cy={cy}
            scale={0.56}
            variant={variant}
            rotate={deg + 90}
          />
        );
      })}
      {/* リース中央の金彩小紋 */}
      <circle cx="50" cy="70" r="7" fill="none" stroke="#E8D7B2" strokeWidth="0.9" opacity="0.8" />
    </svg>
  );
}
