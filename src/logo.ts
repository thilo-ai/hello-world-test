/** The Thilo-AI logo: circles in an 800 × 800 box, taken from the logo SVG. */
export const LOGO_SIZE = 800

export const WHITE = '#F0F0F0'
export const YELLOW = '#FADB14'

export interface Circle {
  x: number
  y: number
  r: number
  color: string
}

const SMALL = 36.3636

const row = (y: number, xs: number[]): Circle[] =>
  xs.map((x) => ({ x, y, r: SMALL, color: WHITE }))

const outer = [149.091, 316.364, 483.636, 650.909]
const middle = [54.545, 200, 600, 745.455]

export const LOGO: Circle[] = [
  ...row(36.364, outer),
  ...row(181.818, [36.364, 181.818, 327.273, 472.727, 618.182, 763.636]),
  ...row(327.273, middle),
  { x: 400, y: 400, r: 90.909, color: WHITE },
  ...row(472.727, middle),
  ...row(618.182, [36.364, 181.818, 327.273, 472.727, 763.636]),
  { x: 618.182, y: 618.182, r: SMALL, color: YELLOW },
  ...row(763.636, outer),
]
