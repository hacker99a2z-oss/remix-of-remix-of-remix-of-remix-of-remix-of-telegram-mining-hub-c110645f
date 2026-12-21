import map from '@/assets/pinewood-map-no-track.webp.asset.json';

// Copy ONLY the existing object pixels, not the grass surrounding its silhouette.
// Native base depth matches PlayerCharacter's foot-y sort, so it can pass behind.
// Gate rails are split at their posts so depth follows the sloping fence, not one plane.
const OBJECTS = [
  { id: 'gate-upper-post', base: 782, box: [329,744,23,40], outline: '330,750 337,744 347,744 352,750 348,760 348,774 351,776 350,782 331,782 332,775 332,759' },
  { id: 'gate-upper-rails', base: 812, box: [330,777,21,37], outline: '332,778 349,777 349,784 344,785 344,803 349,804 349,812 331,812 331,805 337,802 337,785 331,785' },
  { id: 'gate-upper-end', base: 839, box: [329,807,23,34], outline: '330,808 349,807 350,815 345,816 345,826 350,827 350,838 339,841 329,838 332,830 337,826 337,816 330,816' },
  { id: 'gate-lower-end', base: 897, box: [332,851,31,48], outline: '334,857 343,851 353,851 361,856 362,863 356,866 355,877 360,879 360,886 355,888 355,895 345,899 334,897 334,886 337,879 337,866 332,863' },
  { id: 'gate-lower-rails', base: 922, box: [313,876,42,48], outline: '340,877 354,880 345,895 336,904 336,912 332,922 318,924 313,920 315,915 321,909 326,908 339,888 334,888 326,896 320,898 320,891' },
  { id: 'field-tree', base: 914, box: [176,800,88,119], outline: '219,801 225,814 231,819 228,829 240,839 235,844 250,853 243,860 259,873 251,880 261,892 250,904 232,908 229,914 207,914 204,907 190,908 181,901 178,886 186,879 180,870 193,859 190,850 203,839 199,829 211,817' },
  { id: 'field-lamp', base: 951, box: [270,847,47,107], outline: '290,848 296,848 298,858 313,868 314,879 311,900 299,913 297,932 306,940 307,948 295,952 279,950 276,944 286,935 286,916 277,907 272,886 273,869 287,859' },
  { id: 'road-lamp-upper', base: 873, box: [451,768,48,107], outline: '471,769 477,769 479,779 494,789 495,800 492,821 480,834 478,853 487,861 488,869 476,873 460,871 457,865 467,856 467,837 458,828 453,807 454,790 468,780' },
  { id: 'road-lamp-lower', base: 989, box: [465,884,48,107], outline: '485,885 491,885 493,895 508,905 509,916 506,937 494,950 492,969 501,977 502,985 490,989 474,987 471,981 481,972 481,953 472,944 467,923 468,906 482,896' },
] as const;

export function SceneryDepth() {
  return <>{OBJECTS.map(o => {
    const [x,y,w,h]=o.box;
    return <svg key={o.id} data-testid={`scenery-${o.id}`} aria-hidden="true"
      className="pointer-events-none absolute" width={w} height={h} viewBox={`${x} ${y} ${w} ${h}`}
      style={{left:x,top:y,zIndex:o.base}}>
      <defs><clipPath id={`scenery-clip-${o.id}`}><polygon points={o.outline}/></clipPath></defs>
      <image href={map.url} width="1400" height="1281" clipPath={`url(#scenery-clip-${o.id})`}/>
    </svg>;
  })}</>;
}
