import { fenceSpans } from "@/game/enclosure-fence";

const POST_H = 34, POST_W = 8, SIDE = 4, CAP = 3;
const RAILS = [24, 12];

function Post({ x, y }: { x: number; y: number }) {
  const l = x - POST_W / 2, r = x + POST_W / 2, t = y - POST_H;
  return (
    <g>
      <ellipse cx={x + 5} cy={y + 1} rx={9} ry={3.5} fill="rgba(20,40,10,.35)" />
      <polygon points={`${r},${y} ${r + SIDE},${y - CAP} ${r + SIDE},${t - CAP} ${r},${t}`} fill="url(#fence-side)" />
      <rect x={l} y={t} width={POST_W} height={POST_H} fill="url(#fence-front)" stroke="#4a2a12" strokeWidth={.8} />
      <polygon points={`${l},${t} ${l + SIDE},${t - CAP} ${r + SIDE},${t - CAP} ${r},${t}`} fill="#e9b877" stroke="#4a2a12" strokeWidth={.6} />
    </g>
  );
}

// Each span is its own layer, stacked by its ground line, so the player walks
// in front of or behind the fence like a real object.
export function EnclosureFence3D() {
  const spans = fenceSpans();
  return (
    <>
      <svg width={0} height={0} className="absolute" aria-hidden>
        <defs>
          <linearGradient id="fence-front" x1="0" x2="1">
            <stop offset="0" stopColor="#9b5a26" /><stop offset=".45" stopColor="#c98544" /><stop offset="1" stopColor="#8a4d1f" />
          </linearGradient>
          <linearGradient id="fence-side" x1="0" x2="1"><stop offset="0" stopColor="#6b3a17" /><stop offset="1" stopColor="#53290f" /></linearGradient>
          <linearGradient id="fence-rail" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#d9975a" /><stop offset=".5" stopColor="#b06b31" /><stop offset="1" stopColor="#7a431b" />
          </linearGradient>
        </defs>
      </svg>
      {spans.map(({ a, b, postA, postB, back }, i) => {
        const pad = 50;
        const minX = Math.min(a[0], b[0]) - pad, minY = Math.min(a[1], b[1]) - pad;
        const w = Math.abs(b[0] - a[0]) + pad * 2, h = Math.abs(b[1] - a[1]) + pad * 2;
        // Back run sits under anyone south of its highest point; front run covers anyone north of its lowest.
        const z = Math.round(back ? Math.min(a[1], b[1]) : Math.max(a[1], b[1]));
        return (
          <svg key={i} className="pointer-events-none absolute overflow-visible" style={{ left: minX, top: minY, zIndex: z }} width={w} height={h} viewBox={`${minX} ${minY} ${w} ${h}`} aria-hidden>
            <polygon points={`${a[0] + 4},${a[1] + 2} ${b[0] + 4},${b[1] + 2} ${b[0] + 10},${b[1] + 5} ${a[0] + 10},${a[1] + 5}`} fill="rgba(20,40,10,.25)" />
            {RAILS.map(r => (
              <g key={r}>
                <polygon points={`${a[0]},${a[1] - r} ${b[0]},${b[1] - r} ${b[0]},${b[1] - r + 6} ${a[0]},${a[1] - r + 6}`} fill="url(#fence-rail)" stroke="#4a2a12" strokeWidth={.7} />
                <polygon points={`${a[0]},${a[1] - r} ${a[0] + SIDE},${a[1] - r - CAP} ${b[0] + SIDE},${b[1] - r - CAP} ${b[0]},${b[1] - r}`} fill="#eab979" />
              </g>
            ))}
            {postA && <Post x={a[0]} y={a[1]} />}
            {postB && <Post x={b[0]} y={b[1]} />}
          </svg>
        );
      })}
    </>
  );
}
