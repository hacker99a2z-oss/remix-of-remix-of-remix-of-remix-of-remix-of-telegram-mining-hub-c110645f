// Two-post no-boost boards on the grass beside the track, in native map coordinates calibrated to
// the owner's marks so panning and screen size cannot move them off their spots.
// x is the board's centre and base the foot of a full-length post. `posts` gives each post's
// [x, foot] in board units: a foot above H - 2 is a post standing further back (higher and shorter),
// which is how a board clears a tyre wall without moving off its mark.
const W = 100;
const H = 112;
const FOOT = H - 2;

type Post = [x: number, foot: number];
type Board = { id: string; x: number; base: number; scale?: number; posts?: [Post, Post]; rotate?: number };

const BOARDS: Board[] = [
  { id: 'left', x: 571, base: 142, posts: [[14, FOOT], [80, 82]] },
  { id: 'right', x: 1277, base: 158, posts: [[14, 70], [80, FOOT]] },
  // Upright across the top of the grass wedge, as the owner drew it; its posts stand in the grass below, clear of the track.
  { id: 'wedge', x: 692, base: 305, scale: 0.85, posts: [[38, 80], [62, 94]] },
  { id: 'east', x: 1285, base: 401, posts: [[14, 74], [80, FOOT]] },
  // Match the west board's face height; short feet stay on grass above the curved tyre wall.
  { id: 'infield-east', x: 1155, base: 855, posts: [[14, 62], [80, 60]] },
  { id: 'infield-west', x: 815, base: 855, posts: [[14, FOOT], [80, 75]] },
  { id: 'south-east', x: 1285, base: 1001, posts: [[52, 72], [84, FOOT]] },
  { id: 'south-west', x: 614, base: 1168, posts: [[14, 86], [80, 86]] },
];

export function SpeedLimitBoards() {
  return (
    <>
      {BOARDS.map(board => {
        const scale = board.scale ?? 1;
        const posts = (board.posts ?? [[14, FOOT], [80, FOOT]]).map(([x, foot]) => ({ x, foot, isBack: foot < FOOT }));
        return (
          <svg
            key={board.id}
            data-testid={`speed-board-${board.id}`}
            role="img"
            aria-label="No boost in this zone"
            className="speed-board pointer-events-none absolute"
            style={{ left: board.x - (W * scale) / 2, top: board.base - H * scale, width: W * scale, height: H * scale, zIndex: 6, ...(board.rotate ? { transform: `rotate(${board.rotate}deg)`, transformOrigin: '50% 27%' } : null) }}
            viewBox={`0 0 ${W} ${H}`}
          >
            {posts.map(post => (
              <g key={post.x}>
                <ellipse className="speed-board-shadow" cx={post.x + 3} cy={post.foot - 0.5} rx={post.isBack ? 6 : 8} ry={post.isBack ? 2 : 2.5} />
                <rect className="speed-board-post" x={post.isBack ? post.x + 0.5 : post.x} y="40" width={post.isBack ? 5 : 6} height={post.foot - 40} rx="1.5" />
              </g>
            ))}
            <rect className="speed-board-face" x="1.5" y="1.5" width={W - 3} height="57" rx="6" />
            <text className="speed-board-limit" x={W / 2} y="27" textAnchor="middle" textLength="86" lengthAdjust="spacingAndGlyphs">NO BOOST</text>
            <text className="speed-board-limit" x={W / 2} y="46" textAnchor="middle" textLength="84" lengthAdjust="spacingAndGlyphs" style={{ fontSize: 11 }}>IN THIS ZONE</text>
          </svg>
        );
      })}
    </>
  );
}
