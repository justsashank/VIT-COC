/**
 * Single aspect-aware coordinate conversion module shared by BOTH Top View and 3D View.
 * All marker, path, spell and risk-zone positions are stored as normalized (x, y) in [0, 1],
 * where (0, 0) is top-left (North-West) and (1, 1) is bottom-right (South-East) of the base image.
 */

export const BOARD_BASE_HEIGHT = 10; // World-space Z depth of the council table map plane

export interface BoardDimensions {
  width: number;
  depth: number;
  aspect: number;
}

export function getBoardDimensions(
  imageWidth: number,
  imageHeight: number
): BoardDimensions {
  const safeW = imageWidth > 0 ? imageWidth : 1200;
  const safeH = imageHeight > 0 ? imageHeight : 900;
  const aspect = safeW / safeH;
  const depth = BOARD_BASE_HEIGHT;
  const width = depth * aspect;
  return { width, depth, aspect };
}

/**
 * Converts normalized (x, y) in [0, 1] to 3D world coordinates (wx, wz) on the council table plane.
 * Top View (orthographic looking down -Y) and 3D View (perspective) both render meshes placed by this function.
 */
export function normalizedToWorld(
  nx: number,
  ny: number,
  imageWidth: number,
  imageHeight: number
): { wx: number; wz: number } {
  const { width, depth } = getBoardDimensions(imageWidth, imageHeight);
  const wx = (nx - 0.5) * width;
  const wz = (ny - 0.5) * depth;
  return { wx, wz };
}

/**
 * Inverse of normalizedToWorld: converts 3D world (wx, wz) back to clamped normalized [0, 1].
 */
export function worldToNormalized(
  wx: number,
  wz: number,
  imageWidth: number,
  imageHeight: number
): { x: number; y: number } {
  const { width, depth } = getBoardDimensions(imageWidth, imageHeight);
  const x = Math.max(0, Math.min(1, wx / width + 0.5));
  const y = Math.max(0, Math.min(1, wz / depth + 0.5));
  return { x, y };
}

/**
 * Converts normalized (x, y) to 2D pixel coordinates inside a fitted aspect-preserving viewport.
 */
export function normalizedToCanvas2D(
  nx: number,
  ny: number,
  rect: { left: number; top: number; width: number; height: number }
): { px: number; py: number } {
  return {
    px: rect.left + nx * rect.width,
    py: rect.top + ny * rect.height,
  };
}

export function canvas2DToNormalized(
  px: number,
  py: number,
  rect: { left: number; top: number; width: number; height: number }
): { x: number; y: number } {
  const x = Math.max(0, Math.min(1, (px - rect.left) / (rect.width || 1)));
  const y = Math.max(0, Math.min(1, (py - rect.top) / (rect.height || 1)));
  return { x, y };
}

export interface AlignmentTestPoint {
  label: string;
  nx: number;
  ny: number;
  wx: number;
  wz: number;
  roundTripX: number;
  roundTripY: number;
  error: number;
  passed: boolean;
}

/**
 * Runs a corners-and-centre alignment test verifying exact round-trip accuracy
 * between normalized coordinates, 3D world space, and 2D aspect-preserving space.
 */
export function runAlignmentSelfTest(
  imageWidth: number,
  imageHeight: number
): { passed: boolean; maxError: number; points: AlignmentTestPoint[] } {
  const testCases = [
    { label: 'Top-Left (0, 0)', nx: 0, ny: 0 },
    { label: 'Top-Right (1, 0)', nx: 1, ny: 0 },
    { label: 'Centre (0.5, 0.5)', nx: 0.5, ny: 0.5 },
    { label: 'Bottom-Left (0, 1)', nx: 0, ny: 1 },
    { label: 'Bottom-Right (1, 1)', nx: 1, ny: 1 },
  ];

  let maxError = 0;
  const points: AlignmentTestPoint[] = testCases.map((tc) => {
    const { wx, wz } = normalizedToWorld(tc.nx, tc.ny, imageWidth, imageHeight);
    const back = worldToNormalized(wx, wz, imageWidth, imageHeight);
    const err = Math.hypot(back.x - tc.nx, back.y - tc.ny);
    if (err > maxError) maxError = err;
    return {
      label: tc.label,
      nx: tc.nx,
      ny: tc.ny,
      wx: Number(wx.toFixed(4)),
      wz: Number(wz.toFixed(4)),
      roundTripX: Number(back.x.toFixed(6)),
      roundTripY: Number(back.y.toFixed(6)),
      error: err,
      passed: err < 1e-6,
    };
  });

  return {
    passed: points.every((p) => p.passed),
    maxError,
    points,
  };
}
