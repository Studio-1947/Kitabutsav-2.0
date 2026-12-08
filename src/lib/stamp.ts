/**
 * The decorative stamp on an entry pass (Visit page, registration page): a 9 x 9 grid of cells
 * with three corner markers, the same pattern on every build for the same edition slug.
 */
export function stampCells(slug: string): [number, number][] {
  let h = 17;
  const cells: [number, number][] = [];
  for (const ch of slug) h = (h * 31 + ch.charCodeAt(0)) % 99991;
  for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) {
    h = (h * 1103 + 12345) % 99991;
    const corner = (x < 3 && y < 3) || (x > 5 && y < 3) || (x < 3 && y > 5);
    if (corner ? (x % 2 === 0 || y % 2 === 0) && !(x === 1 && y === 1) && !(x === 7 && y === 1) && !(x === 1 && y === 7) : h % 3 === 0) cells.push([x, y]);
  }
  return cells;
}
