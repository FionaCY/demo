/**
 * Ray-casting algorithm to determine if point (px, py) is inside a polygon.
 * Vertices are expected as a flat array of [x1, y1, x2, y2, ...].
 */
export function pointInPolygon(px: number, py: number, vertices: number[]): boolean {
  const n = vertices.length / 2
  if (n < 3) {
    return false
  }
  let inside = false
  let j = n - 1
  for (let i = 0; i < n; i += 1) {
    const xi = vertices[i * 2]!
    const yi = vertices[i * 2 + 1]!
    const xj = vertices[j * 2]!
    const yj = vertices[j * 2 + 1]!
    if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) {
      inside = !inside
    }
    j = i
  }
  return inside
}
