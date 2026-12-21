export function RoadFenceConnections() {
  const posts = [[376,377],[395,384],[416,395],[438,413],[456,433]];
  return <svg className="road-fence-connections pointer-events-none absolute inset-0" width="631" height="1000" aria-label="Connected wooden roadside fences">
    <g>
      {[0,10].map(offset => <g key={offset} transform={`translate(0 ${offset})`}>
        <path className="fence-rail-edge" d="M372 363 395 371 418 382 438 399 457 421"/>
        <path className="fence-rail-face" d="M372 361 395 369 418 380 438 397 457 419"/>
      </g>)}
      {posts.map(([x,y],i) => <g key={i}><path className="fence-post-edge" d={`M${x} ${y}v-31`} /><path className="fence-post-face" d={`M${(x ?? 0)-2} ${(y ?? 0)-2}v-31`} /><path className="fence-cap" d={`m${(x ?? 0)-4} ${(y ?? 0)-33} 3-3 4 3-3 3Z`} /></g>)}
    </g>
  </svg>;
}