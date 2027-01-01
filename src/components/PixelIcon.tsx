// Small pixel pictures, drawn on a 12 by 12 grid. "#" outline ink, "o" the card's colour, "w" a white shine, "f" flame.
// Shown at 24, 36 or 48 px so every cell lands on whole pixels. Decorative: the label beside them says everything.

// The level cards.
export const ART: Record<number, readonly string[]> = {
  // L1 Where am I? A folder with its front flap
  1: ['............', '............', '.####.......', '#oooo######.', '#oooooooooo#', '############', '#oooooooooo#', '#oooooooooo#', '#oooooooooo#', '#oooooooooo#', '############', '............'],
  // L2 Tidy up: a page with a folded corner
  2: ['............', '..#####.....', '..#ooo##....', '..#ooo#o#...', '..#ooo####..', '..#oooooo#..', '..#o####o#..', '..#oooooo#..', '..#o####o#..', '..#oooooo#..', '..#o###oo#..', '..########..'],
  // L3 Save point: a floppy disk
  3: ['............', '.#########..', '.#oo####o##.', '.#oo#ww#oo#.', '.#oo####oo#.', '.#oooooooo#.', '.#o######o#.', '.#o#wwww#o#.', '.#o#wwww#o#.', '.#o#wwww#o#.', '.##########.', '............'],
  // L4 Not that one: two boxes ticked, one left out
  4: ['............', '.###........', '.#o#.######.', '.###........', '............', '.###........', '.#o#.######.', '.###........', '............', '.###........', '.#w#.####...', '.###........'],
  // L5 Side quest: a signpost, the side way in colour
  5: ['.....##.....', '.######.....', '.#ooooo#....', '.#oooooo#...', '.#ooooo#....', '.######.....', '.....######.', '....#wwwww#.', '...#wwwwww#.', '....#wwwww#.', '.....######.', '.....##.....'],
  // L6 Wrong branch: work moving across
  6: ['............', '............', '......#.....', '......##....', '.######o#...', '.#ooooooo#..', '.#oooooooo#.', '.#ooooooo#..', '.######o#...', '......##....', '......#.....', '............'],
  // L7 Ship it: two lines meeting in one commit
  7: ['##........##', '.##......##.', '..##....##..', '...##..##...', '....####....', '...#oooo#...', '..#owoooo#..', '..#oooooo#..', '...#oooo#...', '....####....', '.....##.....', '.....##.....'],
  // L8 Launch day: a rocket
  8: ['.....##.....', '....#oo#....', '...#oooo#...', '...#owwo#...', '...#owwo#...', '...#oooo#...', '..##oooo##..', '.#o#oooo#o#.', '.#o######o#.', '.###.ff.###.', '.....ff.....', '............'],
  // Pro 1 Keep it secret: a key
  9: ['............', '....####....', '...#oooo#...', '..#oo##oo#..', '..#oo##oo#..', '...#oooo#...', '....#oo#....', '....#oo###..', '....#oooo#..', '....#oo##...', '....#oooo#..', '.....####...'],
  // Pro 2 Fresh copy: a page and its copy
  10: ['............', '.#######....', '.#ooooo#....', '.#o########.', '.#o#oooooo#.', '.#o#o####o#.', '.#o#oooooo#.', '.#o#o####o#.', '.###oooooo#.', '...#o###oo#.', '...#oooooo#.', '...########.'],
  // Pro 3 Look first: binoculars
  11: ['............', '..##....##..', '.#oo#..#oo#.', '.#oo####oo#.', '#oooo##oooo#', '#oooo##oooo#', '############', '#oooo##oooo#', '#owoo##owoo#', '#oooo##oooo#', '.####..####.', '............'],
  // Pro 4 Rejected: an arrow pushing up, stopped by a bar
  12: ['............', '############', '#oooooooooo#', '############', '............', '.....##.....', '....#oo#....', '...#oooo#...', '..#oooooo#..', '..###oo###..', '....#oo#....', '....####....'],
  // Pro 5 Both of us: two overlapping blocks, the shared part lit
  13: ['............', '.#######....', '.#ooooo#....', '.#ooooo#....', '.#oo#######.', '.#oo#ww#oo#.', '.#######oo#.', '....#ooooo#.', '....#ooooo#.', '....#######.', '............', '............'],
  // Pro 6 Through the front door: a door with its knob
  14: ['............', '..########..', '..#oooooo#..', '..#o####o#..', '..#o#oo#o#..', '..#o####o#..', '..#oooooo#..', '..#oooowo#..', '..#oooooo#..', '..#oooooo#..', '..########..', '............'],
  // Pro 7 Mia's comment: a speech bubble with a tick
  15: ['............', '.##########.', '.#oooooooo#.', '.#ooooo#oo#.', '.#oooo#ooo#.', '.#o#o#oooo#.', '.#oo#ooooo#.', '.#oooooooo#.', '.####oo#####', '....#oo#....', '.....##.....', '............'],
  // Pro 8 Red cross: a box with a cross, the red check
  16: ['............', '.##########.', '.#oooooooo#.', '.#o#oooo#o#.', '.#oo#oo#oo#.', '.#ooo##ooo#.', '.#ooo##ooo#.', '.#oo#oo#oo#.', '.#o#oooo#o#.', '.#oooooooo#.', '.##########.', '............'],
  // Pro 9 The right commit: a price tag with a hole
  17: ['............', '....####....', '...#oooo#...', '..#oo##oo#..', '.#ooo##ooo#.', '.#oooooooo#.', '.#o######o#.', '.#oooooooo#.', '.#o####ooo#.', '.#oooooooo#.', '.##########.', '............'],
}

/** One path per colour: each run of same cells in a row becomes one rectangle, so a picture is at most four elements. */
export function pixelPaths(rows: readonly string[]) {
  const d: Record<string, string> = {}
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; ) {
      const cell = row[x]
      let end = x + 1
      while (end < row.length && row[end] === cell) end++
      if (cell !== '.') d[cell] = `${d[cell] ?? ''}M${x} ${y}h${end - x}v1h${x - end}z`
      x = end
    }
  })
  return Object.entries(d)
}
