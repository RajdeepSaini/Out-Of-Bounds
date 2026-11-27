import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { deflateSync } from 'node:zlib';

export const PALETTE = [
  [0, 0, 0],       // 0 '.' transparent
  [20, 16, 28],    // 1 'K' #14101C outline, eyes, boots
  [252, 252, 252], // 2 'W' #FCFCFC white gloves, sclera, cloud highlight, laser core
  [216, 228, 252], // 3 'H' #D8E4FC cloud shadow, cool sheen
  [92, 148, 252],  // 4 'S' #5C94FC flat Mario overworld sky
  [228, 52, 40],   // 5 'R' #E43428 Pip cap/shirt red, spring bumper, pennant
  [168, 24, 24],   // 6 'r' #A81818 red shade
  [252, 196, 148], // 7 'P' #FCC494 warm peach skin
  [224, 152, 96],  // 8 'p' #E09860 skin contour / chin shadow
  [44, 92, 212],   // 9 'B' #2C5CD4 denim overalls royal blue
  [28, 56, 148],   // 10 'b' #1C3894 denim shadow
  [252, 208, 44],  // 11 'Y' #FCD02C coins, buttons, gold block, finial
  [216, 144, 16],  // 12 'y' #D89010 gold shadow
  [140, 80, 16],   // 13 'N' #8C5010 boots / hair / mustache
  [208, 112, 48],  // 14 'T' #D07030 terracotta brick face
  [148, 64, 24],   // 15 't' #944018 brick mortar & shadow
  [240, 156, 96],  // 16 'u' #F09C60 brick bevel highlight
  [64, 184, 56],   // 17 'G' #40B838 grass turf & distant hills
  [32, 128, 40],   // 18 'g' #208028 grass lip shadow & hill shading
  [120, 224, 80],  // 19 'l' #78E050 grass sunlit rim
  [148, 160, 184], // 20 'M' #94A0B8 steel girder, mast, spring coil
  [84, 96, 120],   // 21 'm' #546078 steel web shadow
  [216, 224, 236], // 22 'C' #D8E0EC steel specular / stone highlight
  [255, 64, 120],  // 23 'L' #FF4078 laser outer beam glow
  [255, 164, 56],  // 24 'O' #FFA438 laser inner pulse
];

const CHAR_TO_INDEX = {
  '.': 0,
  K: 1,
  W: 2,
  H: 3,
  S: 4,
  R: 5,
  r: 6,
  P: 7,
  p: 8,
  B: 9,
  b: 10,
  Y: 11,
  y: 12,
  N: 13,
  T: 14,
  t: 15,
  u: 16,
  G: 17,
  g: 18,
  l: 19,
  M: 20,
  m: 21,
  C: 22,
  L: 23,
  O: 24,
};

export const SPRITE_ATLAS = {
  player: {
    file: 'public/assets/sprites/player.png',
    width: 144,
    height: 24,
    frameWidth: 16,
    frameHeight: 24,
    frames: {
      idle0: 0,
      idle1: 1,
      run0: 2,
      run1: 3,
      run2: 4,
      jump: 5,
      fall: 6,
      wall: 7,
      clear: 8,
    },
  },
  tiles: {
    file: 'public/assets/sprites/tiles.png',
    width: 112,
    height: 16,
    frameWidth: 16,
    frameHeight: 16,
    frames: {
      brick: 0,
      grass_brick: 1,
      girder: 2,
      laser_emitter: 3,
      laser_beam_a: 4,
      laser_beam_b: 5,
      gold_block: 6,
    },
  },
  items: {
    file: 'public/assets/sprites/items.png',
    width: 144,
    height: 16,
    frameWidth: 16,
    frameHeight: 16,
    frames: {
      coin_0: 0,
      coin_1: 1,
      coin_2: 2,
      coin_3: 3,
      spring_idle: 4,
      spring_compressed: 5,
      flag_base: 6,
      flag_top_0: 7,
      flag_top_1: 8,
    },
  },
  backdrop: {
    file: 'public/assets/sprites/backdrop.png',
    width: 128,
    height: 64,
    frameWidth: 128,
    frameHeight: 64,
    frames: {
      sky: 0,
    },
  },
};

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.allocUnsafe(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.allocUnsafe(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodeIndexedPng({ width, height, palette, pixels, transparentIndex0 = true }) {
  if (pixels.length !== width * height) {
    throw new Error(`Pixel buffer length ${pixels.length} !== ${width * height}`);
  }
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  const ihdr = Buffer.allocUnsafe(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 3; // color type: indexed-color
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const plte = Buffer.allocUnsafe(palette.length * 3);
  for (let i = 0; i < palette.length; i++) {
    plte[i * 3] = palette[i][0];
    plte[i * 3 + 1] = palette[i][1];
    plte[i * 3 + 2] = palette[i][2];
  }

  const raw = Buffer.allocUnsafe(height * (1 + width));
  for (let y = 0; y < height; y++) {
    const rowOffset = y * (1 + width);
    raw[rowOffset] = 0; // filter type 0 (None)
    for (let x = 0; x < width; x++) {
      raw[rowOffset + 1 + x] = pixels[y * width + x];
    }
  }
  const compressed = deflateSync(raw, { level: 9 });

  const chunks = [makeChunk('IHDR', ihdr), makeChunk('PLTE', plte)];
  if (transparentIndex0) {
    chunks.push(makeChunk('tRNS', Buffer.from([0])));
  }
  chunks.push(makeChunk('IDAT', compressed));
  chunks.push(makeChunk('IEND', Buffer.alloc(0)));

  return Buffer.concat([signature, ...chunks]);
}

function compileAsciiGrid(rows, width, height) {
  if (rows.length !== height) {
    throw new Error(`Expected ${height} rows, got ${rows.length}`);
  }
  const out = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    const row = rows[y];
    if (row.length !== width) {
      throw new Error(`Row ${y} expected length ${width}, got ${row.length}: "${row}"`);
    }
    for (let x = 0; x < width; x++) {
      const ch = row[x];
      const idx = CHAR_TO_INDEX[ch];
      if (idx === undefined) {
        throw new Error(`Unknown palette glyph "${ch}" at (${x}, ${y})`);
      }
      out[y * width + x] = idx;
    }
  }
  return out;
}

function stitchHorizontalFrames(frames, frameW, frameH) {
  const totalW = frames.length * frameW;
  const sheet = new Uint8Array(totalW * frameH);
  for (let f = 0; f < frames.length; f++) {
    const framePixels = compileAsciiGrid(frames[f], frameW, frameH);
    for (let y = 0; y < frameH; y++) {
      for (let x = 0; x < frameW; x++) {
        sheet[y * totalW + f * frameW + x] = framePixels[y * frameW + x];
      }
    }
  }
  return sheet;
}

// 9 x 16x24 Pip frames: idle0, idle1, run0, run1, run2, jump, fall, wall, clear
const PLAYER_FRAMES = [
  // 0: idle0
  [
    '................',
    '....KKKKKK......',
    '...KRRRRWWK.....',
    '..KRRRRRWWKK....',
    '..KRRRRrrrrKK...',
    '..KNNKPPPPPK....',
    '.KNPKPPPWKPK....',
    '.KNKKPPPWKPPK...',
    '.KNPKPPPPPPPK...',
    '..KKKPPPNNppK...',
    '...KPPPPpPPK....',
    '...KKrrrrrKK....',
    '..KRKBBBBBBKRK..',
    '.KRRKBBBBBBKRRK.',
    '.KRRKBYBBYBKRRK.',
    '.KWWKBBBBBBKWWK.',
    '.KWWKbBBBBbKWWK.',
    '..KKKBBBBBBKKK..',
    '...KBBBBBBBBK...',
    '...KBBbKKbBBK...',
    '...KBBK..KBBK...',
    '...KNNK..KNNK...',
    '...KNNNK.KNNNK..',
    '...KKKKK.KKKKK..',
  ],
  // 1: idle1 (1px breathing dip)
  [
    '................',
    '................',
    '....KKKKKK......',
    '...KRRRRWWK.....',
    '..KRRRRRWWKK....',
    '..KRRRRrrrrKK...',
    '..KNNKPPPPPK....',
    '.KNPKPPPWKPK....',
    '.KNKKPPPWKPPK...',
    '.KNPKPPPPPPPK...',
    '..KKKPPPNNppK...',
    '...KPPPPpPPK....',
    '...KKrrrrrKK....',
    '..KRKBBBBBBKRK..',
    '.KRRKBYBBYBKRRK.',
    '.KRRKBBBBBBKRRK.',
    '.KWWKbBBBBbKWWK.',
    '.KWWKBBBBBBKWWK.',
    '..KKKBBBBBBKKK..',
    '...KBBbKKbBBK...',
    '...KBBK..KBBK...',
    '...KNNK..KNNK...',
    '...KNNNK.KNNNK..',
    '...KKKKK.KKKKK..',
  ],
  // 2: run0 (wide stride)
  [
    '................',
    '....KKKKKK......',
    '...KRRRRWWK.....',
    '..KRRRRRWWKK....',
    '..KRRRRrrrrKK...',
    '..KNNKPPPPPK....',
    '.KNPKPPPWKPK....',
    '.KNKKPPPWKPPK...',
    '.KNPKPPPPPPPK...',
    '..KKKPPPNNppK...',
    '...KPPPPpPPK....',
    '...KKrrrrrKK....',
    '..KKRBBBBBRKK...',
    '.KWWKBYBBYBKRRK.',
    '.KWWKBBBBBBKWWK.',
    '..KKKBBBBBBKWWK.',
    '...KBBBBBBBBKK..',
    '..KBBbKKKKbBBK..',
    '.KBBK......KBBK.',
    '.KNNK......KNNNK',
    'KNNK........KNNK',
    'KKK.........KKKK',
    '................',
    '................',
  ].map((row, idx, arr) => {
    // Shift legs down 2 rows so feet rest solidly on row 23
    void arr;
    void idx;
    return row;
  }),
];

// Let's write explicit clean 24-row definitions for run0, run1, run2, jump, fall, wall, clear
// so grounded frames always touch row 23 cleanly.
PLAYER_FRAMES[2] = [
  // 2: run0 (wide stride, boots grounded on row 23)
  '................',
  '....KKKKKK......',
  '...KRRRRWWK.....',
  '..KRRRRRWWKK....',
  '..KRRRRrrrrKK...',
  '..KNNKPPPPPK....',
  '.KNPKPPPWKPK....',
  '.KNKKPPPWKPPK...',
  '.KNPKPPPPPPPK...',
  '..KKKPPPNNppK...',
  '...KPPPPpPPK....',
  '...KKrrrrrKK....',
  '...KRBBBBBRK....',
  '..KRRKBYBBYBRK..',
  '.KWWKBBBBBBKWWK.',
  '.KWWKBBBBBBKWWK.',
  '..KKKBBBBBBKKK..',
  '...KBBBBBBBBK...',
  '..KBBbKKKKbBBK..',
  '.KBBK......KBBK.',
  '.KNNK......KNNK.',
  'KNNNK......KNNNK',
  'KNNNK......KNNNK',
  'KKKKK......KKKKK',
];

PLAYER_FRAMES.push(
  // 3: run1 (passing stride, knees passing center, cap at row 1)
  [
    '................',
    '....KKKKKK......',
    '...KRRRRWWK.....',
    '..KRRRRRWWKK....',
    '..KRRRRrrrrKK...',
    '..KNNKPPPPPK....',
    '.KNPKPPPWKPK....',
    '.KNKKPPPWKPPK...',
    '.KNPKPPPPPPPK...',
    '..KKKPPPNNppK...',
    '...KPPPPpPPK....',
    '...KKrrrrrKK....',
    '...KRBBBBBRK....',
    '...KRRBYBBYBK...',
    '...KWWBBBBBBK...',
    '...KWWbBBBBbK...',
    '....KKBBBBBBK...',
    '....KBBBBBBK....',
    '....KBBbKKbK....',
    '....KBBKKBBK....',
    '....KNNKKNNK....',
    '.....KNNNNK.....',
    '.....KNNNNK.....',
    '.....KKKKKK.....',
  ],
  // 4: run2 (opposite stride, front knee forward)
  [
    '................',
    '....KKKKKK......',
    '...KRRRRWWK.....',
    '..KRRRRRWWKK....',
    '..KRRRRrrrrKK...',
    '..KNNKPPPPPK....',
    '.KNPKPPPWKPK....',
    '.KNKKPPPWKPPK...',
    '.KNPKPPPPPPPK...',
    '..KKKPPPNNppK...',
    '...KPPPPpPPK....',
    '...KKrrrrrKK....',
    '..KRRKBBBBBRK...',
    '.KRRKBBBBBYBRWK.',
    '.KWWKBBBBBBKWWK.',
    '..KKKbBBBBbKKK..',
    '...KBBBBBBBBK...',
    '...KBBKKKKBBBK..',
    '..KBBK....KBBK..',
    '.KNNK.....KNNK..',
    '.KNNK.....KNNNK.',
    '.KKKK.....KNNNK.',
    '..........KKKKK.',
    '................',
  ].map((r, i) => r),
);

// Fix run2 so trailing boot also reaches row 23 cleanly
PLAYER_FRAMES[4] = [
  '................',
  '....KKKKKK......',
  '...KRRRRWWK.....',
  '..KRRRRRWWKK....',
  '..KRRRRrrrrKK...',
  '..KNNKPPPPPK....',
  '.KNPKPPPWKPK....',
  '.KNKKPPPWKPPK...',
  '.KNPKPPPPPPPK...',
  '..KKKPPPNNppK...',
  '...KPPPPpPPK....',
  '...KKrrrrrKK....',
  '..KRRKBBBBBRK...',
  '.KRRKBBBBBYBRK..',
  '.KWWKBBBBBBKWWK.',
  '.KWWKbBBBBbKWWK.',
  '..KKKBBBBBBKKK..',
  '...KBBBBBBBBK...',
  '..KBBKKKKBBBK...',
  '.KBBK....KBBK...',
  '.KNNK....KNNNK..',
  '.KNNNK...KNNNK..',
  '.KKKKK...KKKKK..',
  '....KKKKKKKKK...',
].map((r) => r);

// Actually let's make run2 cleanly distinct from run0: back foot pushing off on row 23, front knee raised to row 21!
PLAYER_FRAMES[4] = [
  '................',
  '....KKKKKK......',
  '...KRRRRWWK.....',
  '..KRRRRRWWKK....',
  '..KRRRRrrrrKK...',
  '..KNNKPPPPPK....',
  '.KNPKPPPWKPK....',
  '.KNKKPPPWKPPK...',
  '.KNPKPPPPPPPK...',
  '..KKKPPPNNppK...',
  '...KPPPPpPPK....',
  '...KKrrrrrKK....',
  '...KRBBBBBRRK...',
  '..KRRBYBBYBKRRK.',
  '..KWWBBBBBBKWWK.',
  '...KKbBBBBbKWWK.',
  '...KBBBBBBBBKK..',
  '...KBBKKKKBBBK..',
  '..KBBK....KNNNK.',
  '..KNNK....KNNNK.',
  '.KNNK.....KKKKK.',
  '.KNNNK..........',
  '.KNNNK..........',
  '.KKKKK..........',
];

// 5: jump (front fist punched high, front knee tucked)
PLAYER_FRAMES.push([
  '............KKK.',
  '....KKKKKK.KWWK.',
  '...KRRRRWWKKWWK.',
  '..KRRRRRWWKKRRK.',
  '..KRRRRrrrrKRK..',
  '..KNNKPPPPPKK...',
  '.KNPKPPPWKPK....',
  '.KNKKPPPWKPPK...',
  '.KNPKPPPPPPPK...',
  '..KKKPPPNNppK...',
  '...KPPPPpPPK....',
  '...KKrrrrrKK....',
  '..KRRKBBBBBK....',
  '.KRRKBYBBYBK....',
  '.KWWKBBBBBBK....',
  '.KWWKbBBBBbK....',
  '..KKKBBBBBBKK...',
  '...KBBBBBBBBBK..',
  '..KBBbKKKKBBBK..',
  '.KBBK.....KNNNK.',
  '.KNNK.....KNNNK.',
  'KNNNK.....KKKKK.',
  'KKKKK...........',
  '................',
]);

// 6: fall (arms spread wide, knees slightly parted)
PLAYER_FRAMES.push([
  '................',
  '....KKKKKK......',
  '...KRRRRWWK.....',
  '..KRRRRRWWKK....',
  '..KRRRRrrrrKK...',
  '..KNNKPPPPPK....',
  '.KNPKPPPWKPK....',
  '.KNKKPPPWKPPK...',
  '.KNPKPPPPPPPK...',
  '..KKKPPPNNppK...',
  '.KKKPPPPpPPKKK..',
  'KWWKrrrrrrrKWWK.',
  'KWWKBBBBBBBKWWK.',
  '.KKKBYBBYBBKKK..',
  '...KBBBBBBBK....',
  '...KbBBBBBbK....',
  '...KBBBBBBBK....',
  '...KBBbKKbBBK...',
  '..KBBK....KBBK..',
  '..KNNK....KNNK..',
  '..KNNNK...KNNNK.',
  '..KKKKK...KKKKK.',
  '................',
  '................',
]);

// 7: wall (wall-slide brace against left/back wall, hand braced up)
PLAYER_FRAMES.push([
  '................',
  '.....KKKKKK.....',
  '....KRRRRWWK....',
  '...KRRRRRWWKK...',
  '.KKKRRRRrrrrKK..',
  'KWWKNNKPPPPPK...',
  'KWWKNPKPPPWKPK..',
  'KRRKNKKPPPWKPPK.',
  '.KKKNPKPPPPPPPK.',
  '...KKKPPPNNppK..',
  '....KPPPPpPPK...',
  '....KKrrrrrKK...',
  '....KBBBBBBKRRK.',
  '....KBYBBYBKRRK.',
  '....KBBBBBBKWWK.',
  '....KbBBBBbKWWK.',
  '....KBBBBBBKKK..',
  '....KBBBBBBK....',
  '...KBBbKKbBBK...',
  '...KBBK..KBBK...',
  '..KNNK...KNNNK..',
  '..KNNNK..KNNNK..',
  '..KKKKK..KKKKK..',
  '................',
]);

// 8: clear (victory pose, front-facing, fist raised high)
PLAYER_FRAMES.push([
  '............KKK.',
  '....KKKKKK.KWWK.',
  '...KRRRRWWKKWWK.',
  '..KRRRRRRRRKKRK.',
  '..KrrrrrrrrKKRK.',
  '..KPPPPPPPPPPRK.',
  '..KPPWKPPKWPPKK.',
  '..KPPWKPPKWPPK..',
  '..KPPPNNNNPPPK..',
  '...KPPPPPPPPK...',
  '...KKrrrrrrKK...',
  '..KRRKBBBBBBKK..',
  '.KRRKBYBBBBYBK..',
  '.KWWKBBBBBBBBK..',
  '.KWWKbBBBBBBbK..',
  '..KKKBBBBBBBBK..',
  '...KBBBBBBBBK...',
  '...KBBbKKbBBK...',
  '...KBBK..KBBK...',
  '...KBBK..KBBK...',
  '...KNNK..KNNK...',
  '..KNNNK..KNNNK..',
  '..KKKKK..KKKKK..',
  '................',
]);

// 7 x 16x16 tiles: brick, grass_brick, girder, laser_emitter, laser_beam_a, laser_beam_b, gold_block
const TILE_FRAMES = [
  // 0: brick
  [
    'uuuuuuuuuuuuuuut',
    'uTTTTTTtuTTTTTTt',
    'uTTTTTTtuTTTTTTt',
    'uTTTTTTtuTTTTTTt',
    'uTTTTTTtuTTTTTTt',
    'uTTTTTTtuTTTTTTt',
    'uTTTTTTtuTTTTTTt',
    'tttttttttttttttt',
    'TTTtuuuuuuuutTTT',
    'TTTtuTTTTTTTtTTT',
    'TTTtuTTTTTTTtTTT',
    'TTTtuTTTTTTTtTTT',
    'TTTtuTTTTTTTtTTT',
    'TTTtuTTTTTTTtTTT',
    'TTTtuTTTTTTTtTTT',
    'tttttttttttttttt',
  ],
  // 1: grass_brick
  [
    'llllllllllllllll',
    'lGGGGGGGGGGGGGGg',
    'GGGGGGGGGGGGGGGG',
    'GggGGGGggGGGGggG',
    'g..ggGGg.ggGGg.g',
    'KKK..gg..KK..gg.',
    'uuuTTTTttuuuuTTT',
    'uTTTTTTtuTTTTTTt',
    'uTTTTTTtuTTTTTTt',
    'tttttttttttttttt',
    'TTTtuuuuuuuutTTT',
    'TTTtuTTTTTTTtTTT',
    'TTTtuTTTTTTTtTTT',
    'TTTtuTTTTTTTtTTT',
    'TTTtuTTTTTTTtTTT',
    'tttttttttttttttt',
  ].map((row, idx) => {
    // Replace transparent dots on grass_brick with dark mortar/brick so tile is solid 16x16!
    void idx;
    return row.replaceAll('.', 't');
  }),
  // 2: girder
  [
    'KKKKKKKKKKKKKKKK',
    'CCCCCCCCCCCCCCCC',
    'KMMMMMMMMMMMMMMK',
    'KKKKKKKKKKKKKKKK',
    '.KmMMm....mMMmK.',
    '.KmmMMm..mMMmmK.',
    '.Km.mMMmmMMm.mK.',
    '.Km..mMMMMm..mK.',
    '.Km..mMMMMm..mK.',
    '.Km.mMMmmMMm.mK.',
    '.KmmMMm..mMMmmK.',
    '.KmMMm....mMMmK.',
    'KKKKKKKKKKKKKKKK',
    'KMMMMMMMMMMMMMMK',
    'KmmmmmmmmmmmmmmK',
    'KKKKKKKKKKKKKKKK',
  ].map((r) => r.replaceAll('.', 'm')),
  // 3: laser_emitter
  [
    'KKKKKKKKKKKKKKKK',
    'KCCCCCCCCCCCCCCK',
    'KMRrMRrMMRrMRrMK',
    'KmRrKmRmmRrKmRmK',
    'KMMMMMMMMMMMMMMK',
    'KmCmMMMMMMMMmCmK',
    'KmmmmmmmmmmmmmmK',
    '.KKKKKKKKKKKKKK.',
    '.KmRRmmRRmmRRmK.',
    '.KmmRrRmmRrRmmK.',
    '..KKKKKKKKKKKK..',
    '..KmMLLLLLLMmk..',
    '...KMLWWWWLMK...',
    '...KKLWWWWLKK...',
    '....KLWWWWLK....',
    '....K.LLLL.K....',
  ].map((r) => r.replaceAll('k', 'K')),
  // 4: laser_beam_a
  [
    '..LLOOWWWWOOLL..',
    '...LOWWWWWWOLL..',
    '..LLOWWWWWWOOL..',
    '..LLOOWWWWOOLL..',
    '...LOWWWWWWOLL..',
    '..LLOWWWWWWOOL..',
    '..LLOOWWWWOOLL..',
    '...LOWWWWWWOLL..',
    '..LLOWWWWWWOOL..',
    '..LLOOWWWWOOLL..',
    '...LOWWWWWWOLL..',
    '..LLOWWWWWWOOL..',
    '..LLOOWWWWOOLL..',
    '...LOWWWWWWOLL..',
    '..LLOWWWWWWOOL..',
    '..LLOOWWWWOOLL..',
  ],
  // 5: laser_beam_b
  [
    '..LLOWWWWWWOOL..',
    '..LLOOWWWWOOLL..',
    '...LOWWWWWWOLL..',
    '..LLOWWWWWWOOL..',
    '..LLOOWWWWOOLL..',
    '...LOWWWWWWOLL..',
    '..LLOWWWWWWOOL..',
    '..LLOOWWWWOOLL..',
    '...LOWWWWWWOLL..',
    '..LLOWWWWWWOOL..',
    '..LLOOWWWWOOLL..',
    '...LOWWWWWWOLL..',
    '..LLOWWWWWWOOL..',
    '..LLOOWWWWOOLL..',
    '...LOWWWWWWOLL..',
    '..LLOWWWWWWOOL..',
  ],
  // 6: gold_block (ornate framed block without '?')
  [
    'KKKKKKKKKKKKKKKK',
    'KWWWWWWWWWWWWWWK',
    'KWYYYYYYYYYYYYyK',
    'KWYKYYYYYYYYKYyK',
    'KWYYYYuWWuYYYYyK',
    'KWYYYuWYYWyYYYyk',
    'KWYYuWYYYYWyYYyK',
    'KWYuWYYNNYYWyYyK',
    'KWYuWYYNNYYWyYyK',
    'KWYYyWYYYYWyYYyK',
    'KWYYYyyWWyyYYYyk',
    'KWYYYYyyyyYYYYyK',
    'KWYKYYYYYYYYKYyK',
    'KWYYYYYYYYYYYYyK',
    'KyyyyyyyyyyyyyyK',
    'KKKKKKKKKKKKKKKK',
  ].map((r) => r.replaceAll('k', 'K')),
];

// Clean up grass_brick row 5-6 so there are no odd 'K' pixels in grass shadow
TILE_FRAMES[1] = [
  'llllllllllllllll',
  'lGGGGGGGGGGGGGGg',
  'GGGGGGGGGGGGGGGG',
  'GggGGGGggGGGGggG',
  'gttggGGgtggGGgtg',
  'uttttggttttttggt',
  'uTTTTTTtuTTTTTTt',
  'uTTTTTTtuTTTTTTt',
  'tttttttttttttttt',
  'TTTtuuuuuuuutTTT',
  'TTTtuTTTTTTTtTTT',
  'TTTtuTTTTTTTtTTT',
  'tttttttttttttttt',
  'uTTTTTTtuTTTTTTt',
  'uTTTTTTtuTTTTTTt',
  'tttttttttttttttt',
];

// 9 x 16x16 items: coin_0..3, spring_idle, spring_compressed, flag_base, flag_top_0, flag_top_1
const ITEM_FRAMES = [
  // 0: coin_0
  [
    '................',
    '.....KKKKKK.....',
    '....KWWWWYYK....',
    '...KWWYYYYYYK...',
    '...KWYYKKYYYk...',
    '...KWYKYyKYYK...',
    '...KWYKYyKYYK...',
    '...KWYKYyKYYK...',
    '...KWYKYyKYYK...',
    '...KWYYKKYYyK...',
    '...KYYYYYYYyk...',
    '....KYYYYyyK....',
    '.....KKKKKK.....',
    '................',
    '................',
    '................',
  ].map((r) => r.replaceAll('k', 'K')),
  // 1: coin_1
  [
    '................',
    '......KKKK......',
    '.....KWWYYK.....',
    '....KWYYYYYK....',
    '....KWYKKYYK....',
    '....KWYKyYYK....',
    '....KWYKyYYK....',
    '....KWYKyYYK....',
    '....KWYKyYYK....',
    '....KWYKKYYK....',
    '....KYYYYyyK....',
    '.....KYYyyK.....',
    '......KKKK......',
    '................',
    '................',
    '................',
  ],
  // 2: coin_2
  [
    '................',
    '.......KK.......',
    '......KWWK......',
    '......KWYK......',
    '......KWYK......',
    '......KWYK......',
    '......KWYK......',
    '......KWYK......',
    '......KWYK......',
    '......KYYK......',
    '......KYyK......',
    '......KyyK......',
    '.......KK.......',
    '................',
    '................',
    '................',
  ],
  // 3: coin_3
  [
    '................',
    '......KKKK......',
    '.....KYYWWK.....',
    '....KYYYYWWK....',
    '....KYYKKYWK....',
    '....KYYyKYWK....',
    '....KYYyKYWK....',
    '....KYYyKYWK....',
    '....KYYyKYWK....',
    '....KYYKKYWK....',
    '....KyyYYYYK....',
    '.....KyyYYK.....',
    '......KKKK......',
    '................',
    '................',
    '................',
  ],
  // 4: spring_idle
  [
    '................',
    '.KKKKKKKKKKKKKK.',
    '.KWWYYYYYYYYWWK.',
    '.KRRRRRRRRRRRRK.',
    '.KrrrrrrrrrrrrK.',
    '.KKKKKKKKKKKKKK.',
    '...KCmmmmmmCK...',
    '....KCMMMMCK....',
    '...KCmmmmmmCK...',
    '....KCMMMMCK....',
    '...KCmmmmmmCK...',
    '....KCMMMMCK....',
    '..KKKKKKKKKKKK..',
    '..KCCCCCCCCCCK..',
    '..KmmmmmmmmmmK..',
    '..KKKKKKKKKKKK..',
  ],
  // 5: spring_compressed
  [
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '.KKKKKKKKKKKKKK.',
    '.KWWYYYYYYYYWWK.',
    '.KRRRRRRRRRRRRK.',
    '.KrrrrrrrrrrrrK.',
    '.KKKKKKKKKKKKKK.',
    '..KCMMMmmMMMCK..',
    '..KCCCCCCCCCCK..',
    '..KmmmmmmmmmmK..',
    '..KKKKKKKKKKKK..',
  ],
  // 6: flag_base
  [
    '......KCMK......',
    '......KCMK......',
    '......KCMK......',
    '......KCMK......',
    '......KCMK......',
    '......KCMK......',
    '......KCMK......',
    '......KCMK......',
    '......KCMK......',
    '......KCMK......',
    '......KCMK......',
    '...KKKKKKKKKK...',
    '..KCCCCCCCCCCK..',
    '..KMMMMMMMMMMK..',
    '.KmmmmmmmmmmmmK.',
    '.KKKKKKKKKKKKKK.',
  ],
  // 7: flag_top_0
  [
    '......KKKK......',
    '.....KWYYYK.....',
    '.....KYYyYK.....',
    '......KKKK......',
    '......KCMKKKK...',
    '......KCMKRRRK..',
    '......KCMKRYRRK.',
    '......KCMKRRRrrK',
    '......KCMKRRRRK.',
    '......KCMKrrrK..',
    '......KCMKKKK...',
    '......KCMK......',
    '......KCMK......',
    '......KCMK......',
    '......KCMK......',
    '......KCMK......',
  ],
  // 8: flag_top_1
  [
    '......KKKK......',
    '.....KWYYYK.....',
    '.....KYYyYK.....',
    '......KKKK......',
    '......KCMK......',
    '......KCMKKKK...',
    '......KCMKRRRK..',
    '......KCMKRYRRRK',
    '......KCMKRRRRrK',
    '......KCMKrrrKK.',
    '......KCMKKKK...',
    '......KCMK......',
    '......KCMK......',
    '......KCMK......',
    '......KCMK......',
    '......KCMK......',
  ],
];

function buildBackdropPixels() {
  const width = 128;
  const height = 64;
  const grid = Array.from({ length: height }, () => Array(width).fill(CHAR_TO_INDEX.S));

  const setPx = (x, y, glyph) => {
    const wx = ((x % width) + width) % width;
    if (y >= 0 && y < height) {
      grid[y][wx] = CHAR_TO_INDEX[glyph];
    }
  };

  // Cloud helper: stepped pixel cloud without dark outline
  const drawCloud = (cx, topY, spanW) => {
    const rows = [
      { dy: 0, dxStart: 6, dxEnd: spanW - 6, ch: 'W' },
      { dy: 1, dxStart: 4, dxEnd: spanW - 4, ch: 'W' },
      { dy: 2, dxStart: 2, dxEnd: spanW - 2, ch: 'W' },
      { dy: 3, dxStart: 1, dxEnd: spanW - 1, ch: 'W' },
      { dy: 4, dxStart: 0, dxEnd: spanW, ch: 'W' },
      { dy: 5, dxStart: 0, dxEnd: spanW, ch: 'W' },
      { dy: 6, dxStart: 1, dxEnd: spanW - 1, ch: 'H' },
      { dy: 7, dxStart: 2, dxEnd: spanW - 2, ch: 'H' },
    ];
    for (const r of rows) {
      for (let x = cx + r.dxStart; x < cx + r.dxEnd; x++) {
        setPx(x, topY + r.dy, r.ch);
      }
    }
    // Top puff dome
    for (let x = cx + Math.floor(spanW * 0.25); x < cx + Math.floor(spanW * 0.65); x++) {
      setPx(x, topY - 1, 'W');
      setPx(x, topY - 2, 'W');
    }
    for (let x = cx + Math.floor(spanW * 0.33); x < cx + Math.floor(spanW * 0.57); x++) {
      setPx(x, topY - 3, 'W');
    }
  };

  drawCloud(12, 10, 26);
  drawCloud(74, 18, 30);

  // Seamless distant hills along bottom (y=46..63), identical height at x=0 and x=127
  const hillHeightAt = (x) => {
    // Periodic over 128px using clean stepped cosine-like rounded arches
    const h1 = Math.max(0, Math.round(14 * Math.sin((Math.PI * ((x + 16) % 64)) / 64)));
    const h2 = Math.max(0, Math.round(9 * Math.sin((Math.PI * ((x + 48) % 64)) / 64)));
    return Math.max(2, Math.max(h1, h2));
  };

  for (let x = 0; x < width; x++) {
    const h = hillHeightAt(x);
    const topY = height - h;
    for (let y = topY; y < height; y++) {
      if (y === topY) {
        setPx(x, y, 'l');
      } else if (y <= topY + 1) {
        setPx(x, y, 'G');
      } else if ((x % 13 === 4 || x % 13 === 5) && (y === topY + 4 || y === topY + 5)) {
        setPx(x, y, 'g');
      } else {
        setPx(x, y, 'G');
      }
    }
  }

  const flat = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      flat[y * width + x] = grid[y][x];
    }
  }
  return flat;
}

export function generateAssets(rootDir) {
  const outDir = resolve(rootDir, 'public/assets/sprites');
  mkdirSync(outDir, { recursive: true });

  const playerPixels = stitchHorizontalFrames(PLAYER_FRAMES, 16, 24);
  const tilesPixels = stitchHorizontalFrames(TILE_FRAMES, 16, 16);
  const itemsPixels = stitchHorizontalFrames(ITEM_FRAMES, 16, 16);
  const backdropPixels = buildBackdropPixels();

  const files = [
    {
      name: 'player.png',
      path: resolve(outDir, 'player.png'),
      width: 144,
      height: 24,
      buf: encodeIndexedPng({ width: 144, height: 24, palette: PALETTE, pixels: playerPixels, transparentIndex0: true }),
    },
    {
      name: 'tiles.png',
      path: resolve(outDir, 'tiles.png'),
      width: 112,
      height: 16,
      buf: encodeIndexedPng({ width: 112, height: 16, palette: PALETTE, pixels: tilesPixels, transparentIndex0: true }),
    },
    {
      name: 'items.png',
      path: resolve(outDir, 'items.png'),
      width: 144,
      height: 16,
      buf: encodeIndexedPng({ width: 144, height: 16, palette: PALETTE, pixels: itemsPixels, transparentIndex0: true }),
    },
    {
      name: 'backdrop.png',
      path: resolve(outDir, 'backdrop.png'),
      width: 128,
      height: 64,
      buf: encodeIndexedPng({ width: 128, height: 64, palette: PALETTE, pixels: backdropPixels, transparentIndex0: false }),
    },
  ];

  for (const f of files) {
    writeFileSync(f.path, f.buf);
  }

  return files.map((f) => ({
    name: f.name,
    path: f.path,
    width: f.width,
    height: f.height,
    bytes: f.buf.length,
  }));
}

const isCli = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isCli) {
  const __dirname = dirname(fileURLToPath(import.meta.url));
  const rootDir = resolve(__dirname, '..');
  const results = generateAssets(rootDir);
  for (const r of results) {
    console.log(`${r.name}: ${r.width}x${r.height} (${r.bytes} bytes) -> ${r.path}`);
  }
}
