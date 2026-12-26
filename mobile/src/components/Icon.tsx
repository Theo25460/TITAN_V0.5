import { memo } from "react";
import Svg, { Circle, Ellipse, Line, Path, Polyline, Rect } from "react-native-svg";
import { ICONS, type IconName } from "../core/icons.generated";
import { colors } from "../theme/tokens";

export type { IconName };

const TAGS = { path: Path, circle: Circle, rect: Rect, line: Line, polyline: Polyline, ellipse: Ellipse } as const;

// An icon keeps its size in a row that runs out of room: the text beside it gives way, never the mark.
const ICON = { flexShrink: 0 } as const;

/** The website icon set (24 grid, 1.65 stroke), drawn natively. */
export const Icon = memo(function Icon({ name, size = 22, color = colors.tx2, strokeWidth = 1.65 }: { name: IconName; size?: number; color?: string; strokeWidth?: number }) {
  const parts = ICONS[name] ?? ICONS.compass;
  return (
    <Svg width={size} height={size} style={ICON} viewBox="0 0 24 24" fill="none" stroke={color} color={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" accessible={false}>
      {parts.map(([tag, props], i) => {
        const C = TAGS[tag] as React.ComponentType<Record<string, unknown>>;
        // On iOS, react-native-svg forgets `fillOpacity` when the fill is `currentColor`: the tint of an icon became a solid blot.
        return <C key={i} {...props} {...("fill" in props && props.fill === "currentColor" ? { fill: color } : null)} />;
      })}
    </Svg>
  );
});
