// A painted seed tray (or a strip of bed) whose seedlings grow with each step: 1 sown, 2 sprouted, 3 thinned, 4 nearly ready.
const GREEN = ['#5f9a4a', '#74ae52', '#4f8a44'];

function Seedling({ x, stage, i }) {
  const h = { 2: 15, 3: 30, 4: 46 }[stage] + (i % 2 ? 0 : 4), g = GREEN[i % 3], lean = (i % 2 ? 1 : -1) * 2;
  const leaf = (y, s, r) => <path d="M0 0 C 4 -8 13 -9 18 -3 C 13 4 5 4 0 0 Z" transform={`translate(${x + lean * ((58 - y) / h)} ${y}) rotate(${r}) scale(${s} ${Math.abs(s)})`} fill={g} />;
  return (
    <g>
      <path d={`M${x} 60 Q ${x - lean} ${60 - h / 2} ${x + lean} ${60 - h}`} fill="none" stroke={g} strokeWidth="2.6" strokeLinecap="round" />
      {leaf(60 - h, stage === 2 ? 0.55 : 0.75, -24)}{leaf(60 - h, stage === 2 ? -0.55 : -0.75, 24)}
      {stage >= 3 && <>{leaf(60 - h * 0.55, 0.85, -8)}{leaf(60 - h * 0.55, -0.85, 8)}</>}
      {stage >= 4 && <>{leaf(60 - h * 0.25, 0.8, 2)}{leaf(60 - h * 0.25, -0.8, -2)}</>}
    </g>
  );
}

export function SeedTray({ stage = 1, ground }) {
  const xs = stage >= 3 ? [38, 80, 122] : [26, 53, 80, 107, 134];
  return (
    <svg className="seed-tray" viewBox={stage === 1 ? "0 24 160 88" : "0 0 160 100"} aria-hidden>
      <g filter="url(#gouache)">
        {stage > 1 && xs.map((x, i) => <Seedling key={x} x={x} stage={stage} i={i} />)}
        {ground ? (
          <>
            <path d="M4 92 C 6 66 22 62 40 60 C 70 55 98 56 122 60 C 142 62 154 70 156 92 Z" fill="#7a4a32" />
            <path d="M22 76 q 14 -5 26 0 M66 72 q 16 -5 30 0 M104 80 q 14 -5 26 0" fill="none" stroke="#95603f" strokeWidth="3" strokeLinecap="round" />
          </>
        ) : (
          <>
            <path d="M10 62 C 30 46 130 46 150 62 L 146 70 H 14 Z" fill="#6a402c" />
            <path d="M6 64 H 154 L 146 94 H 14 Z" fill="#c9693f" /><path d="M4 61 H 156 V 70 H 4 Z" fill="#dd8050" />
            <path d="M45 72 L 47 93 M80 72 V 93 M115 72 L 113 93" stroke="#a9502e" strokeWidth="2.4" strokeLinecap="round" />
          </>
        )}
        {stage === 1 && xs.map((x, i) => <ellipse key={x} cx={x} cy={ground ? 66 : 55} rx="4.4" ry="2.8" fill="#f0d9a4" transform={`rotate(${i % 2 ? 18 : -14} ${x} ${ground ? 66 : 55})`} />)}
      </g>
    </svg>
  );
}
