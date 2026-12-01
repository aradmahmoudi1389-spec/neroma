import { useId } from "react";

type Props = { size?: number; className?: string };

/**
 * Neroma brand mark: three stacked glass capsules slanted upward,
 * with a cobalt-to-ice gradient and a thin light edge on each layer.
 */
export default function NeromaLogo({ size = 36, className }: Props) {
  const id = useId().replace(/:/g, "");
  const grad = `${id}-fill`;
  const edge = `${id}-edge`;

  // Vertical offsets for the top, middle and bottom layers (top first).
  const layerY = [44, 56, 68];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id={grad} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2563EB" />
          <stop offset="1" stopColor="#38BDF8" />
        </linearGradient>
        <linearGradient id={edge} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.7" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.15" />
        </linearGradient>
      </defs>
      {layerY.map((y) => (
        <rect
          key={y}
          x="0"
          y="0"
          width="46"
          height="12"
          rx="6"
          transform={`translate(26 ${y}) skewY(-30)`}
          fill={`url(#${grad})`}
          fillOpacity="0.92"
          stroke={`url(#${edge})`}
          strokeWidth="0.8"
        />
      ))}
    </svg>
  );
}
