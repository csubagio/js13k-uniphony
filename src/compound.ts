import { len } from "./math";
import { MeshKind } from "./shader";

/**
 * Expanded runtime stream:
 * [quantum,
 *   Color, luminance, saturation, hue,
 *   depth<<5|Capsulite, x, y, z, qx, qy, qz, qw,
 *     length, startRadius, endRadius, squareness, aspect,
 *   ...]
 *
 * Color commands may occur between parts. Position, length, and radii are
 * multiplied by quantum; quaternion and squareness are divided by 99; aspect
 * is 1 + value / 99. Parts are preorder, so depth selects their parent.
 */
export type CompoundMesh = number[];

/** Decode once at module load and insert reflected copies of explicit byte ranges. */
export const compound = (
  expanded: CompoundMesh,
  quantum: number,
  data: number[],
  mirroredRanges: number[],
): void => {
  expanded.push(quantum);
  let from = 0;
  for (let range = 0; range < len(mirroredRanges); range += 2) {
    const end = mirroredRanges[range + 1],
      start = mirroredRanges[range],
      copy = data.slice(start, end);
    for (let i = 0; i < len(copy); ) {
      if (copy[i++] == MeshKind.Color) i += 3;
      else {
        copy[i] = -copy[i];
        copy[i + 4] = -copy[i + 4];
        copy[i + 5] = -copy[i + 5];
        i += 12;
      }
    }
    expanded.push(...data.slice(from, end), ...copy);
    from = end;
  }
  expanded.push(...data.slice(from));
};
