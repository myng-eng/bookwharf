// The icons at 32px, drawn with the kit in iconkit.ts. Their 16px versions are in icons.tsx, with less in them.
import { type Icon32, icon } from './iconkit'

const window95 = (i: Icon32, x: number, y: number, w: number, h: number) => i.slab(x, y, w, h, 'metal').fill(x + 2, y + 2, w - 4, 3, 'N').fill(x + w - 4, y + 3, 1, 1, 'W').fill(x + 2, y + 5, w - 4, h - 7, 'W')
/** The netting of Dragnet: cord crossing on the dark inside its ring. */
const mesh = (i: Icon32) => {
  for (let y = 8; y < 27; y++) for (let x = 7; x < 26; x++) if (((x + y) % 4 === 0 || (x - y + 32) % 4 === 0) && (x - 15.5) ** 2 + (y - 16.5) ** 2 < 90) i.dot(x, y, 'G')
  return i
}
const chest = (i: Icon32) => i.slab(3, 15, 26, 14, 'wood').slab(6, 15, 4, 14, 'brass').slab(22, 15, 4, 14, 'brass').fill(10, 21, 12, 1, 'M')
const star = ['.....Y.....', '....YYY....', '....YWY....', 'OYYYYYYYYYO', '.OYYWWYYYO.', '..OYYYYYO..', '..YYYOYYY..', '.OYYO.OYYO.', '.OO.....OO.']

export const LARGE = {
  computer: icon().monitor(5, 1, 22, 18, 'T').fill(9, 5, 5, 1, 'C').fill(9, 6, 1, 3, 'C').slab(11, 19, 10, 3, 'metal').slab(2, 22, 28, 8, 'metal')
    .fill(5, 25, 9, 1, 'D').fill(5, 27, 9, 1, 'D').sunk(18, 24, 8, 3, 'D').fill(27, 25, 1, 1, 'L'),
  display: icon().monitor(3, 2, 26, 21, 'C').fill(7, 13, 18, 6, 'B').stamp(7, 11, ['...BB......BB.....', '.BBBBBB.BBBBBBB.BB']).fill(8, 15, 5, 1, 'C').fill(16, 17, 6, 1, 'C').fill(19, 6, 4, 4, 'Y').fill(20, 7, 1, 1, 'W')
    .slab(13, 23, 6, 3, 'metal').slab(8, 26, 16, 4, 'metal'),
  network: icon().monitor(1, 2, 16, 13, 'T').fill(5, 6, 3, 1, 'C').slab(2, 15, 14, 4, 'metal').fill(12, 16, 1, 1, 'L')
    .fill(7, 19, 2, 8, 'K').fill(7, 25, 8, 2, 'K').fill(7, 19, 1, 7, 'D')
    .monitor(14, 12, 16, 13, 'T').fill(18, 16, 3, 1, 'C').slab(15, 25, 14, 4, 'metal').fill(25, 26, 1, 1, 'L'),
  drive: icon().shape([[6, 8], [26, 8], [30, 14], [2, 14]], 'metal').slab(2, 13, 28, 11, 'metal').sunk(5, 17, 15, 3, 'D').fill(24, 17, 3, 2, 'L').fill(24, 19, 3, 1, 'E'),
  folder: icon().folder(),
  programs: window95(icon().folder(), 12, 13, 19, 16).fill(15, 20, 3, 4, 'R').fill(20, 20, 3, 4, 'E').fill(25, 20, 3, 4, 'B').fill(15, 26, 13, 1, 'G'),
  cpanel: icon().folder().slab(13, 13, 18, 17, 'metal').fill(16, 18, 12, 1, 'D').fill(16, 24, 12, 1, 'D').slab(18, 15, 4, 7, 'red').slab(24, 21, 4, 7, 'sea'),
  settings: icon().slab(2, 4, 28, 24, 'metal').fill(5, 9, 22, 1, 'D').fill(5, 10, 22, 1, 'W').fill(5, 16, 22, 1, 'D').fill(5, 17, 22, 1, 'W').fill(5, 23, 22, 1, 'D').fill(5, 24, 22, 1, 'W')
    .slab(7, 6, 5, 8, 'red').slab(19, 13, 5, 8, 'sea').slab(12, 20, 5, 7, 'leaf'),
  documents: icon().page(10, 1, 19, 24).fill(14, 5, 6, 1, 'D').page(3, 6, 19, 25).fill(6, 15, 12, 1, 'N').fill(6, 18, 12, 1, 'N').fill(6, 21, 12, 1, 'N').fill(6, 24, 12, 1, 'N').fill(6, 27, 7, 1, 'N'),
  bk: icon().page(5, 1, 22, 30).book(9, 9, 14, 18, 'navy').fill(14, 12, 6, 1, 'Y').fill(14, 14, 6, 1, 'Y').fill(15, 18, 4, 3, 'Y').fill(16, 19, 2, 1, 'W'),
  awd: icon().page(5, 1, 22, 30).shape([[11, 17], [16, 19], [14, 29], [12, 26], [9, 27]], 'red').shape([[17, 19], [21, 17], [23, 27], [20, 26], [18, 29]], 'red')
    .disc(16, 15, 7, 'brass').stamp(11, 10, star.map((row) => row.replaceAll('Y', 'R').replaceAll('W', 'Y').replaceAll('O', '.'))),
  help: icon().book(5, 2, 22, 28, 'purple').stamp(12, 7, ['.YYYYYY.', 'YYYYYYYY', 'YYY..YYY', 'YYY..YYY', '....YYYY', '...YYYY.', '...YYY..', '...YYY..', '........', '...YYY..', '...YYY..']),
  ledger: icon().book(4, 2, 24, 28, 'leather').slab(9, 5, 16, 19, 'paper').fill(11, 9, 11, 1, 'B').fill(11, 12, 11, 1, 'B').fill(11, 15, 11, 1, 'B').fill(11, 18, 11, 1, 'B').fill(11, 21, 11, 1, 'B').fill(18, 7, 1, 15, 'R')
    .fill(24, 3, 3, 1, 'Y').fill(26, 3, 1, 3, 'Y').fill(24, 26, 3, 1, 'Y'),
  find: icon().page(2, 3, 20, 26).fill(5, 20, 11, 1, 'D').fill(5, 23, 13, 1, 'D').fill(5, 26, 9, 1, 'D').lens(15, 13, 9),
  inspection: icon().fill(1, 26, 30, 1, 'C').fill(1, 27, 30, 2, 'B').fill(3, 29, 26, 1, 'N').shape([[1, 8], [6, 8], [9, 12], [22, 12], [31, 7], [26, 26], [6, 26]], 'wood').fill(5, 15, 22, 1, 'M').fill(6, 19, 19, 1, 'M').fill(7, 23, 17, 1, 'M')
    .lens(15, 14, 8),
  run: window95(icon(), 1, 9, 22, 19).fill(4, 17, 10, 1, 'D').fill(4, 20, 14, 1, 'D').fill(4, 23, 8, 1, 'D').shape([[13, 7], [21, 7], [21, 2], [31, 11], [21, 20], [21, 15], [13, 15]], 'brass'),
  shutdown: icon().monitor(3, 2, 22, 18, 'N').slab(9, 20, 10, 3, 'metal').slab(1, 23, 26, 6, 'metal').fill(4, 25, 9, 1, 'D').disc(23, 21, 8, 'red').fill(22, 15, 2, 7, 'W')
    .stamp(18, 17, ['.WW....WW.', 'WW......WW', 'WW......WW', 'WW......WW', 'WW......WW', '.WW....WW.', '..WWWWWW..']),
  backup: icon().slab(2, 12, 28, 17, 'metal').sunk(6, 15, 20, 8, 'D').slab(8, 16, 16, 6, 'navy').fill(11, 18, 2, 2, 'W').fill(19, 18, 2, 2, 'W').fill(5, 25, 12, 1, 'D').fill(25, 25, 2, 1, 'L')
    .shape([[12, 1], [20, 1], [20, 7], [25, 7], [16, 15], [7, 7], [12, 7]], 'brass'),
  tip: icon().disc(16, 11, 9.5, 'brass').fill(11, 6, 3, 1, 'W').fill(10, 7, 2, 4, 'W').fill(14, 12, 1, 7, 'O').fill(17, 12, 1, 7, 'O').fill(14, 12, 4, 1, 'O').slab(11, 20, 10, 8, 'metal').fill(12, 22, 8, 1, 'D').fill(12, 24, 8, 1, 'D').fill(13, 28, 6, 2, 'K'),
  courier: icon().disc(13, 19, 12, 'sea')
    .stamp(4, 11, ['....LLLL....', '...LEEEE....', '..LEEEEEE...', '.LEEEEEE....', '.EEEEEE.....', '.EEEEE......', '..EEEE......', '...EEEE.....', '...EEEEE....', '....EEEE....', '....EEE.....', '.....E......'])
    .stamp(16, 18, ['..LLL..', '.LEEEE.', 'LEEEEE.', '.EEEEE.', '..EEE..', '..EE...', '..E....'])
    .stamp(8, 1, ['..KKKK..............', '.KWWWWKK............', '..KGWWWWKK......KKK.', '...KKGWWWWK...KKWWWK', '.....KGWWWWK.KWWWKKK', '......KGWWWWKWWWK...', '.....KKGWWWWWWWK....', '...KKWWWWWWWWWWKKK..', '..KWWWWWWWWWWWWWKWK.', '.KGGWWWWWWWWWWWWWYYY', '..KKKGGGGGGGWWWWKKK.', '.....KKKKKKKKKKK....']),
  bindery: icon().shape([[1, 6], [11, 3], [11, 25], [1, 28]], 'parchment').shape([[11, 3], [21, 6], [21, 28], [11, 25]], 'parchment').shape([[21, 6], [31, 3], [31, 25], [21, 28]], 'parchment')
    .stamp(4, 8, ['EEE..', 'EEEE.', '.EEE.', '..E..']).fill(4, 21, 2, 1, 'K').fill(7, 19, 2, 1, 'K').fill(10, 17, 2, 1, 'K').fill(13, 15, 2, 1, 'K').fill(16, 13, 2, 1, 'K').fill(19, 11, 2, 1, 'K')
    .stamp(22, 7, ['RR..RR', '.RRRR.', '..RR..', '.RRRR.', 'RR..RR']).shape([[11, 28], [20, 19], [23, 22], [14, 31]], 'brass').shape([[19, 19], [26, 13], [30, 17], [23, 23]], 'leather').fill(27, 15, 2, 2, 'C'),
  phrasebook: icon().solid((x, y) => (x + 0.5 - 11) ** 2 + (y + 0.5 - 15) ** 2 <= 90 || (y > 15 && x >= 2 && x < 18 - (y - 15) / 8), 'red')
    .shape([[2, 21], [8, 23], [12, 32], [2, 32]], 'sea').fill(9, 25, 2, 1, 'Y').fill(10, 26, 2, 1, 'Y').disc(12, 14, 4.5, 'paper').fill(12, 13, 2, 3, 'K').fill(12, 13, 1, 1, 'W')
    .shape([[17, 11], [23, 12], [27, 16], [26, 24], [22, 20], [17, 20]], 'brass').fill(18, 17, 6, 1, 'O')
    .slab(17, 1, 14, 8, 'paper').stamp(19, 8, ['KWWK', 'KWK.', 'KK..']).fill(20, 4, 2, 2, 'K').fill(23, 4, 2, 2, 'K').fill(26, 4, 2, 2, 'K'),
  clipper: mesh(icon().disc(16, 17, 14, 'brass').disc(16, 17, 11.5, 'navy')).slab(8, 12, 7, 13, 'red').slab(14, 9, 6, 16, 'leaf').slab(19, 13, 6, 12, 'paper').fill(10, 15, 3, 1, 'Y').fill(16, 12, 2, 1, 'Y').fill(21, 16, 2, 1, 'B')
    .stamp(13, 0, ['.OYYO.', 'OY..YO', 'OY..YO', '.OYYO.']),
  bin: chest(icon()).solid((x, y) => x >= 3 && x < 29 && y >= 6 && y < 16 && (y > 8 || (x >= 3 + (9 - y) && x < 29 - (9 - y))), 'wood')
    .slab(6, 7, 4, 9, 'brass').slab(22, 7, 4, 9, 'brass').fill(4, 15, 24, 1, 'K').slab(13, 13, 6, 7, 'brass').fill(15, 15, 2, 3, 'K'),
  chest: chest(icon().solid((x, y) => x >= 3 && x < 29 && y >= 2 && y < 12 && (y > 4 || (x >= 3 + (5 - y) && x < 29 - (5 - y))), 'wood').slab(6, 3, 4, 9, 'brass').slab(22, 3, 4, 9, 'brass')
    .fill(4, 10, 24, 6, 'K').disc(10, 14, 4, 'brass').disc(21, 14, 4, 'brass').disc(15.5, 13, 4.5, 'brass').fill(18, 9, 2, 2, 'R').fill(24, 12, 2, 2, 'C')).slab(13, 15, 6, 6, 'brass').fill(15, 17, 2, 2, 'K'),
} satisfies Record<string, Icon32>
