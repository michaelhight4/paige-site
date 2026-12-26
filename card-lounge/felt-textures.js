// felt-textures.js — procedural casino felt, drawn at 3000x1800 so printed paytables stay crisp (vault note 05).
// Original art. Reference photos are layout guides only; no casino names or logos are copied.
// Also exports the seat spot layout (texture pixels) so the 3D scene can place click targets and chips.

export const FELT_W = 3000;
export const FELT_H = 1800;
// Table plane size in world units (x = width, z = depth). Texture u maps to x, v maps to z.
export const TABLE_W = 15;
export const TABLE_D = 9;

export function texToWorld(px, py) {
  return { x: (px / FELT_W - 0.5) * TABLE_W, z: (py / FELT_H - 0.5) * TABLE_D };
}

// Seat anchors along the player arc. angle in degrees, 90 = bottom center (local player).
export const SEATS = [
  { id: 0, angle: 90, human: true },
  { id: 1, angle: 146, human: false },
  { id: 2, angle: 34, human: false },
];
const ARC = { cx: 1500, cy: 330, rx: 1130, ry: 1010 };

function seatFrame(angleDeg) {
  const a = angleDeg * Math.PI / 180;
  const x = ARC.cx + ARC.rx * Math.cos(a);
  const y = ARC.cy + ARC.ry * Math.sin(a);
  // local axes: up = toward dealer (table center arc origin), right = perpendicular
  let ux = ARC.cx - x, uy = ARC.cy - y;
  const len = Math.hypot(ux, uy); ux /= len; uy /= len;
  const rx = -uy, ry = ux; // rotate up by -90deg -> right, keeps text upright for side seats
  return { x, y, ux, uy, rx, ry, rot: Math.atan2(uy, ux) + Math.PI / 2 };
}
function at(f, lx, ly) { return { x: f.x + f.rx * lx + f.ux * ly, y: f.y + f.ry * lx + f.uy * ly }; }

// Spot layout in seat-local pixels: lx right, ly toward dealer.
export const SPOT_LOCAL = {
  main: { lx: 0, ly: 0, r: 92 },
  lucky7: { lx: 0, ly: -150, r: 50 },
  triple: { lx: -178, ly: -62, r: 64 },
  bust: { lx: 178, ly: -62, r: 64 },
};

export function seatSpots(seatId) {
  const s = SEATS.find(q => q.id === seatId);
  const f = seatFrame(s.angle);
  const out = {};
  for (const [k, v] of Object.entries(SPOT_LOCAL)) {
    const p = at(f, v.lx, -v.ly); // seat-local ly is canvas-down; drawing frame's up axis is canvas-up
    out[k] = { ...p, r: v.r, world: texToWorld(p.x, p.y), worldR: v.r / FELT_W * TABLE_W };
  }
  out.frame = f;
  return out;
}

function withSeat(ctx, f, fn) {
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.rotate(f.rot);
  fn();
  ctx.restore();
}

function ring(ctx, x, y, r, stroke, width, fill) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  ctx.lineWidth = width; ctx.strokeStyle = stroke; ctx.stroke();
}

function text(ctx, str, x, y, font, fill, align = 'center') {
  ctx.font = font; ctx.fillStyle = fill; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function drawSeat(ctx, seat, theme) {
  const f = seatFrame(seat.angle);
  const gold = theme.line;
  withSeat(ctx, f, () => {
    const S = SPOT_LOCAL;
    // Triple Match (left)
    ring(ctx, S.triple.lx, S.triple.ly, S.triple.r, '#f4efe2', 6, 'rgba(255,255,255,0.05)');
    text(ctx, 'TRIPLE', S.triple.lx, S.triple.ly - 12, 'bold 24px Georgia, serif', '#ffffff');
    text(ctx, 'MATCH', S.triple.lx, S.triple.ly + 14, 'bold 24px Georgia, serif', '#ffffff');
    // Dealer Bust (right)
    ring(ctx, S.bust.lx, S.bust.ly, S.bust.r, '#f4efe2', 6, 'rgba(255,255,255,0.05)');
    text(ctx, 'DEALER', S.bust.lx, S.bust.ly - 12, 'bold 23px Georgia, serif', '#ffffff');
    text(ctx, 'BUST', S.bust.lx, S.bust.ly + 14, 'bold 23px Georgia, serif', '#ffffff');
    // Lucky 7s puck (above main ring)
    ring(ctx, S.lucky7.lx, S.lucky7.ly, S.lucky7.r + 7, gold, 5);
    ring(ctx, S.lucky7.lx, S.lucky7.ly, S.lucky7.r, '#ffd2d2', 4, '#b3121f');
    text(ctx, 'LUCKY', S.lucky7.lx, S.lucky7.ly - 12, 'bold 21px Georgia, serif', '#ffffff');
    text(ctx, '7s', S.lucky7.lx, S.lucky7.ly + 13, 'bold 27px Georgia, serif', '#ffe27a');
    // Main ring
    ring(ctx, S.main.lx, S.main.ly, S.main.r, gold, 9, 'rgba(0,0,0,0.10)');
    ring(ctx, S.main.lx, S.main.ly, S.main.r - 14, gold, 3);
    text(ctx, seat.human ? 'MAIN BET' : 'BET', S.main.lx, S.main.ly - 8, 'bold 26px Georgia, serif', gold);
    text(ctx, '100 – 1,000', S.main.lx, S.main.ly + 22, 'bold 20px Georgia, serif', '#f6e7b8');

    // Paytables printed beside the seat, facing the seat.
    const left = [
      ['TRIPLE MATCH', gold, true],
      ['STRAIGHT FLUSH   9:1', '#fff'],
      ['THREE OF A KIND  9:1', '#fff'],
      ['STRAIGHT         9:1', '#fff'],
      ['FLUSH            9:1', '#fff'],
      ['SUITED PAIR     25:1', '#fff'],
      ['COLORED PAIR    12:1', '#fff'],
      ['MIXED PAIR       6:1', '#fff'],
      ['BEST ONE RESULT ONLY', '#f6e7b8'],
    ];
    const right = [
      ['LUCKY 7s', gold, true],
      ['ONE 7            2:1', '#fff'],
      ['TWO 7s          25:1', '#fff'],
      ['THREE 7s       200:1', '#fff'],
      ['THREE SUITED   500:1', '#fff'],
      ['DEALER BUST', gold, true],
      ['3 CARDS    1:1   4 CARDS   2:1', '#fff'],
      ['5 CARDS    9:1   6 CARDS  50:1', '#fff'],
      ['7+ CARDS 100:1', '#fff'],
    ];
    const drawBlock = (lines, x0, align) => {
      lines.forEach((ln, i) => {
        const y = -150 + i * 31;
        if (ln[2]) text(ctx, ln[0], x0, y, 'bold 25px Georgia, serif', ln[1], align);
        else text(ctx, ln[0], x0, y, 'bold 21px "Courier New", monospace', ln[1], align);
      });
    };
    if (seat.human) {
      drawBlock(left, -560, 'left');
      drawBlock(right, 262, 'left');
    } else {
      // Side seats: stack both paytables on the outer side, clear of the neighbouring seat and the center arc.
      const outer = seat.angle > 90 ? -1 : 1; // left seat -> outer is local left
      const x0 = outer < 0 ? -270 : 270;
      const align = outer < 0 ? 'right' : 'left';
      const compact = [
        ['TRIPLE MATCH', gold, true],
        ['STR FLUSH / TRIPS  9:1', '#fff'],
        ['STRAIGHT / FLUSH   9:1', '#fff'],
        ['SUITED PAIR       25:1', '#fff'],
        ['COLORED PAIR      12:1', '#fff'],
        ['MIXED PAIR         6:1', '#fff'],
        ['LUCKY 7s', gold, true],
        ['ONE 7 / TWO 7s   2:1 / 25:1', '#fff'],
        ['THREE 7s              200:1', '#fff'],
        ['THREE SUITED 7s       500:1', '#fff'],
        ['DEALER BUST', gold, true],
        ['3 / 4 CARDS      1:1 / 2:1', '#fff'],
        ['5 / 6 CARDS     9:1 / 50:1', '#fff'],
        ['7+ CARDS             100:1', '#fff'],
      ];
      compact.forEach((ln, i) => {
        const y = -200 + i * 30;
        if (ln[2]) text(ctx, ln[0], x0, y, 'bold 24px Georgia, serif', ln[1], align);
        else text(ctx, ln[0], x0, y, 'bold 20px "Courier New", monospace', ln[1], align);
      });
    }
  });
}

function arcText(ctx, str, cx, cy, radius, font, fill, spacing = 1.0) {
  // Text centered on the bottom of a circle around (cx, cy) — curves upward at the ends like a smile? 
  // We want a frown arc (ends lower) matching casino felt: draw along the top of a circle centered below.
  ctx.save();
  ctx.font = font; ctx.fillStyle = fill; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const widths = [...str].map(ch => ctx.measureText(ch).width * spacing);
  const total = widths.reduce((a, b) => a + b, 0);
  let run = -total / 2;
  for (let i = 0; i < str.length; i++) {
    const mid = run + widths[i] / 2;
    const theta = mid / radius; // radians from vertical
    ctx.save();
    ctx.translate(cx + Math.sin(theta) * radius, cy - Math.cos(theta) * radius);
    ctx.rotate(theta);
    ctx.fillText(str[i], 0, 0);
    ctx.restore();
    run += widths[i];
  }
  ctx.restore();
}

export function drawBlackjackFelt(canvas, theme) {
  canvas.width = FELT_W; canvas.height = FELT_H;
  const ctx = canvas.getContext('2d');
  // base felt with soft vignette
  const g = ctx.createRadialGradient(1500, 700, 200, 1500, 900, 1900);
  g.addColorStop(0, theme.base);
  g.addColorStop(1, theme.dark);
  ctx.fillStyle = g; ctx.fillRect(0, 0, FELT_W, FELT_H);
  // subtle felt grain
  ctx.save();
  for (let i = 0; i < 26000; i++) {
    const x = Math.random() * FELT_W, y = Math.random() * FELT_H;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.035)';
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.restore();

  // dealer area: insurance arc
  ctx.strokeStyle = theme.line; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.ellipse(1500, 300, 760, 250, 0, 0.12 * Math.PI, 0.88 * Math.PI); ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(1500, 300, 720, 226, 0, 0.14 * Math.PI, 0.86 * Math.PI); ctx.stroke();

  // center arc text
  arcText(ctx, 'BLACKJACK PAYS 3 TO 2', 1500, 1560, 1010, 'bold 92px Georgia, serif', '#f8f1dc', 1.08);
  arcText(ctx, 'Dealer Stands on Soft 17', 1500, 1560, 880, 'bold 58px Georgia, serif', theme.line, 1.05);
  arcText(ctx, 'INSURANCE PAYS 2 TO 1', 1500, 1560, 770, 'bold 50px Georgia, serif', '#f8f1dc', 1.08);

  // branding
  text(ctx, 'PAIGE GAMES  ·  CARD LOUNGE', 1500, 1700, 'bold 40px Georgia, serif', 'rgba(248,241,220,0.55)');

  for (const s of SEATS) drawSeat(ctx, s, theme);
  return canvas;
}

export function drawCardBack(canvas, back) {
  canvas.width = 256; canvas.height = 358;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f7f4ec'; ctx.fillRect(0, 0, 256, 358);
  ctx.fillStyle = back.a; roundRect(ctx, 12, 12, 232, 334, 16); ctx.fill();
  ctx.strokeStyle = back.b; ctx.lineWidth = 4; roundRect(ctx, 24, 24, 208, 310, 12); ctx.stroke();
  ctx.save();
  roundRect(ctx, 28, 28, 200, 302, 10); ctx.clip();
  ctx.strokeStyle = back.b; ctx.globalAlpha = 0.55; ctx.lineWidth = 2;
  for (let i = -358; i < 358; i += 22) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 358, 358); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i + 358, 0); ctx.lineTo(i, 358); ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = back.a; ctx.beginPath(); ctx.ellipse(128, 179, 62, 78, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = back.b; ctx.lineWidth = 4; ctx.stroke();
  text(ctx, 'PG', 128, 180, 'bold 54px Georgia, serif', back.b);
  return canvas;
}

const SUIT_GLYPH = { S: '♠', H: '♥', D: '♦', C: '♣' };
export function drawCardFace(canvas, c) {
  canvas.width = 256; canvas.height = 358;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fbfaf6'; roundRect(ctx, 0, 0, 256, 358, 18); ctx.fill();
  ctx.strokeStyle = '#c9c2b2'; ctx.lineWidth = 3; roundRect(ctx, 2, 2, 252, 354, 18); ctx.stroke();
  const red = c.suit === 'H' || c.suit === 'D';
  const col = red ? '#c4162a' : '#151515';
  const glyph = SUIT_GLYPH[c.suit];
  text(ctx, c.rank, 34, 44, 'bold 52px Georgia, serif', col);
  text(ctx, glyph, 34, 96, '46px Georgia, serif', col);
  ctx.save(); ctx.translate(222, 314); ctx.rotate(Math.PI);
  text(ctx, c.rank, 0, 0, 'bold 52px Georgia, serif', col);
  text(ctx, glyph, 0, 52, '46px Georgia, serif', col);
  ctx.restore();
  if (['J', 'Q', 'K'].includes(c.rank)) {
    ctx.strokeStyle = col; ctx.lineWidth = 4; roundRect(ctx, 78, 92, 100, 174, 10); ctx.stroke();
    text(ctx, c.rank, 128, 170, 'bold 96px Georgia, serif', col);
    text(ctx, glyph, 128, 236, '40px Georgia, serif', col);
  } else if (c.rank === 'A') {
    text(ctx, glyph, 128, 184, '150px Georgia, serif', col);
  } else {
    text(ctx, glyph, 128, 180, '120px Georgia, serif', col);
    text(ctx, c.rank, 128, 262, 'bold 44px Georgia, serif', col);
  }
  return canvas;
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Chip face texture for a denomination.
export const CHIP_COLORS = { 100: ['#1d1d1f', '#f2f2f2'], 500: ['#5b2a86', '#f3e8ff'], 1000: ['#c58a12', '#fff4cf'] };
export function drawChip(canvas, value) {
  canvas.width = 256; canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const [base, edge] = CHIP_COLORS[value] || CHIP_COLORS[100];
  ctx.fillStyle = base; ctx.beginPath(); ctx.arc(128, 128, 126, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = edge;
  for (let i = 0; i < 8; i++) {
    ctx.save(); ctx.translate(128, 128); ctx.rotate(i * Math.PI / 4);
    ctx.fillRect(-13, -126, 26, 30); ctx.restore();
  }
  ctx.strokeStyle = edge; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(128, 128, 86, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  text(ctx, value >= 1000 ? '1K' : String(value), 128, 130, 'bold 70px Arial, sans-serif', '#ffffff');
  return canvas;
}
