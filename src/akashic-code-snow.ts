export const AKASHIC_CODE_GRID = { width: 24, height: 18, step: 240 } as const
export const AKASHIC_SNOW_CODES = ['0', '1', '{}', '[]', '<>', ';', '::', '/', '*', '+='] as const
export type AkashicCodeCell = { column: number; row: number; text: string; alpha: number; head: boolean }

/** Terminal cells never drift. A shared clock advances each stream one row;
 * the characters left behind stay in their cells while their intensity fades. */
export function akashicCodeSnow(width: number, height: number, time: number): AkashicCodeCell[] {
  const columns = Math.floor(width / AKASHIC_CODE_GRID.width), rows = Math.floor(height / AKASHIC_CODE_GRID.height)
  const tick = Math.floor(time / AKASHIC_CODE_GRID.step), fraction = time / AKASHIC_CODE_GRID.step - tick
  const cycle = rows + 24, cells: AkashicCodeCell[] = []
  for (let column = 0; column < columns; column++) {
    const head = (tick + column * 11 + Math.floor(column / 7) * 5) % cycle
    const length = 5 + column % 4
    for (let age = 0; age < length; age++) {
      const row = head - age
      if (row < 0 || row >= rows) continue
      cells.push({ column, row, text: AKASHIC_SNOW_CODES[(column * 3 + row * 7) % AKASHIC_SNOW_CODES.length]!, alpha: .5 * (1 - (age + fraction) / length) ** 1.8, head: age === 0 })
    }
  }
  return cells
}
