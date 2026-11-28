const RINGS = [60, 110, 160, 210, 260];

const hexagon = (radius: number) =>
  Array.from({ length: 6 }, (_, i) => {
    const angle = (Math.PI / 3) * i;
    return `${(Math.cos(angle) * radius).toFixed(1)},${(Math.sin(angle) * radius).toFixed(1)}`;
  }).join(" ");

/** The still backdrop: a terminal grid, a glow and five shield rings, one per layer. */
export function SceneFallback() {
  return (
    <div className="bg-grid absolute inset-0 flex items-center justify-center">
      <div className="absolute inset-0 bg-radial from-accent-subtle to-transparent to-70%" />
      <svg
        viewBox="-280 -250 560 500"
        className="relative h-full max-h-192 w-full max-w-4xl text-accent"
        fill="none"
        stroke="currentColor"
      >
        {RINGS.map((radius, index) => (
          <polygon key={radius} points={hexagon(radius)} opacity={0.4 - index * 0.06} />
        ))}
      </svg>
    </div>
  );
}
