/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface SharePosterData {
  cityTitle: string;
  landmarkDesc: string;
  pin1Km: number | null;
  pin2Km: number | null;
  pin3Km: number | null;
  winningPinNum: number | null;
  roundPoints: number;
  totalPoints: number;
  teamName?: string;
  teamLogo?: string;
  isRo?: boolean;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spikes: number,
  outerRadius: number,
  innerRadius: number,
  fillStyle: string
) {
  let rot = (Math.PI / 2) * 3;
  let x = cx;
  let y = cy;
  const step = Math.PI / spikes;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerRadius);
  for (let i = 0; i < spikes; i++) {
    x = cx + Math.cos(rot) * outerRadius;
    y = cy + Math.sin(rot) * outerRadius;
    ctx.lineTo(x, y);
    rot += step;

    x = cx + Math.cos(rot) * innerRadius;
    y = cy + Math.sin(rot) * innerRadius;
    ctx.lineTo(x, y);
    rot += step;
  }
  ctx.lineTo(cx, cy - outerRadius);
  ctx.closePath();
  ctx.fillStyle = fillStyle;
  ctx.fill();
  ctx.restore();
}

/**
 * Generates a 1200x630 high-definition PNG Data URL & Blob representing THE GAME ITSELF:
 * - Interactive-style World Map radar & continent silhouettes on the right with ZAPI's Golden Star,
 *   Pin #1 (Green), Pin #2 (Blue), Pin #3 (Red), dashed trajectory lines, and Trophy on the Winning Pin
 * - ZAPI Fairy illustration, Hiding Spot Location, 3-Pin Scoreboard, and BABEL SEEKER · BABEL.TRAVEL branding on the left
 */
export async function generateGameSharePoster(
  data: SharePosterData
): Promise<{ dataUrl: string; blob: Blob | null }> {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { dataUrl: '', blob: null };
  }

  const isRo = data.isRo ?? true;

  // 1. Deep Cartographic Night Background
  const bgGrad = ctx.createLinearGradient(0, 0, 1200, 630);
  bgGrad.addColorStop(0, '#020617');
  bgGrad.addColorStop(0.55, '#0F172A');
  bgGrad.addColorStop(1, '#064E3B');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 1200, 630);

  // 2. Cartographic Latitude / Longitude Grid Lines
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.10)';
  ctx.lineWidth = 1;
  for (let x = 60; x < 1200; x += 60) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 630);
    ctx.stroke();
  }
  for (let y = 60; y < 630; y += 60) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1200, y);
    ctx.stroke();
  }

  // 3. Right Side: Simulated Interactive Game Map Window (x: 650..1160, y: 36..594)
  ctx.save();
  drawRoundedRect(ctx, 650, 36, 514, 558, 28);
  const mapBg = ctx.createLinearGradient(650, 36, 1164, 594);
  mapBg.addColorStop(0, '#0B2545');
  mapBg.addColorStop(1, '#134E4A');
  ctx.fillStyle = mapBg;
  ctx.fill();
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.clip();

  // Stylized landmasses / map contours inside the map card
  ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
  ctx.beginPath();
  ctx.ellipse(820, 190, 130, 85, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(980, 360, 145, 105, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(760, 430, 95, 70, 0.1, 0, Math.PI * 2);
  ctx.fill();

  // Radar rings centered around ZAPI's Hiding Spot on the Map (cx: 910, cy: 330)
  const zapiMapX = 915;
  const zapiMapY = 340;
  [190, 130, 72].forEach((radius, rIdx) => {
    ctx.beginPath();
    ctx.arc(zapiMapX, zapiMapY, radius, 0, Math.PI * 2);
    ctx.strokeStyle =
      rIdx === 2
        ? 'rgba(251, 191, 36, 0.45)'
        : 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
  });

  // Coordinates of the 3 Pins on the visual map canvas
  const pinCoords = [
    {
      num: 1,
      x: 745,
      y: 155,
      color: '#10B981',
      km: data.pin1Km,
    },
    {
      num: 2,
      x: 1065,
      y: 195,
      color: '#3B82F6',
      km: data.pin2Km,
    },
    {
      num: 3,
      x: 805,
      y: 475,
      color: '#EF4444',
      km: data.pin3Km,
    },
  ];

  // Draw dashed trajectory lines from each placed Pin to ZAPI's exact spot
  pinCoords.forEach((p) => {
    if (p.km === null) return;
    const isWin = data.winningPinNum === p.num;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(zapiMapX, zapiMapY);
    ctx.strokeStyle = isWin ? '#FBBF24' : p.color;
    ctx.lineWidth = isWin ? 5 : 3.5;
    if (!isWin) {
      ctx.setLineDash([10, 7]);
    }
    ctx.stroke();
    ctx.restore();
  });

  // Draw ZAPI's Golden Target Star on the Map
  ctx.save();
  ctx.beginPath();
  ctx.arc(zapiMapX, zapiMapY, 28, 0, Math.PI * 2);
  ctx.fillStyle = '#F59E0B';
  ctx.shadowColor = 'rgba(245, 158, 11, 0.95)';
  ctx.shadowBlur = 24;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#FFFFFF';
  ctx.stroke();
  ctx.restore();
  drawStar(ctx, zapiMapX, zapiMapY, 5, 14, 6.5, '#0F172A');

  // ZAPI Map Label Pill below the Star
  ctx.save();
  const shortCity =
    data.cityTitle.length > 28
      ? data.cityTitle.slice(0, 26) + '…'
      : data.cityTitle;
  ctx.font = '900 15px Inter, system-ui, sans-serif';
  const zLabelW = Math.min(460, ctx.measureText(`★ ZAPI: ${shortCity}`).width + 28);
  drawRoundedRect(ctx, zapiMapX - zLabelW / 2, zapiMapY + 36, zLabelW, 32, 10);
  ctx.fillStyle = '#FEF3C7';
  ctx.fill();
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#0F172A';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`★ ZAPI: ${shortCity}`, zapiMapX, zapiMapY + 52);
  ctx.restore();

  // Draw the 3 Pins (#1 Green, #2 Blue, #3 Red) + Distance Tooltips on the Map
  pinCoords.forEach((p) => {
    if (p.km === null) return;
    const isWin = data.winningPinNum === p.num;

    // Pin Circle
    ctx.save();
    ctx.beginPath();
    ctx.arc(p.x, p.y, isWin ? 24 : 20, 0, Math.PI * 2);
    ctx.fillStyle = p.color;
    ctx.shadowColor = isWin ? 'rgba(251, 191, 36, 0.95)' : 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = isWin ? 20 : 10;
    ctx.fill();
    ctx.lineWidth = isWin ? 4 : 3;
    ctx.strokeStyle = isWin ? '#FDE047' : '#FFFFFF';
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 18px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), p.x, p.y + 1);
    ctx.restore();

    // Pin Distance Tag above the Pin
    ctx.save();
    const tagText = `${isWin ? '🏆 ' : ''}Pin #${p.num}: ${Math.round(p.km).toLocaleString()} km`;
    ctx.font = '800 13px monospace';
    const tagW = ctx.measureText(tagText).width + 20;
    drawRoundedRect(ctx, p.x - tagW / 2, p.y - 54, tagW, 24, 8);
    ctx.fillStyle = isWin ? '#451A03' : '#0F172A';
    ctx.fill();
    ctx.strokeStyle = isWin ? '#FBBF24' : '#475569';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = isWin ? '#FDE047' : '#F8FAFC';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tagText, p.x, p.y - 42);
    ctx.restore();
  });

  // Top Header inside Map Window: Comet & ZAPI Fairy Badge
  drawRoundedRect(ctx, 672, 54, 470, 42, 12);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#6EE7B7';
  ctx.font = '800 15px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    isRo
      ? '🗺️ HARTA RUNDEI · TRAIECTORIA PINURILOR #1, #2, #3'
      : '🗺️ ROUND MAP · PINS #1, #2, #3 TRAJECTORY',
    907,
    75
  );

  ctx.restore(); // End Right Map Window

  // 4. Left Side: Game Branding, ZAPI Mascot, Hiding Spot Details, 3-Pin Comparison & Total Score
  // Top Brand Pill
  drawRoundedRect(ctx, 42, 36, 580, 68, 20);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(59, 130, 246, 0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#38BDF8';
  ctx.font = '900 28px Inter, system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('🌍 BABEL SEEKER', 64, 70);

  ctx.fillStyle = '#FBBF24';
  ctx.font = '800 16px monospace';
  ctx.textAlign = 'right';
  ctx.fillText('by BABEL.TRAVEL', 598, 70);

  // Location & Score Hero Card (y: 122..312)
  drawRoundedRect(ctx, 42, 122, 580, 190, 24);
  const cardGrad = ctx.createLinearGradient(42, 122, 622, 312);
  cardGrad.addColorStop(0, 'rgba(15, 23, 42, 0.96)');
  cardGrad.addColorStop(1, 'rgba(6, 78, 59, 0.85)');
  ctx.fillStyle = cardGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#FBBF24';
  ctx.font = '900 22px Inter, system-ui, sans-serif';
  ctx.textAlign = 'left';
  const displayLoc =
    data.cityTitle.length > 38
      ? data.cityTitle.slice(0, 36) + '…'
      : data.cityTitle;
  ctx.fillText(`★ ${displayLoc}`, 64, 158);

  // Winning Pin & Round Points Row
  const winPinLabel = data.winningPinNum
    ? isRo
      ? `🏆 PINUL #${data.winningPinNum} A CÂȘTIGAT`
      : `🏆 PIN #${data.winningPinNum} WON`
    : '🏆 SCOR RUNDĂ';
  drawRoundedRect(ctx, 64, 182, 275, 42, 12);
  ctx.fillStyle = '#F59E0B';
  ctx.fill();
  ctx.fillStyle = '#0F172A';
  ctx.font = '900 17px monospace';
  ctx.fillText(winPinLabel, 80, 203);

  drawRoundedRect(ctx, 352, 182, 248, 42, 12);
  ctx.fillStyle = 'rgba(16, 185, 129, 0.25)';
  ctx.fill();
  ctx.strokeStyle = '#10B981';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#6EE7B7';
  ctx.font = '900 19px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`+${data.roundPoints.toLocaleString()} PTS`, 476, 203);

  // Landmark description snippet
  ctx.textAlign = 'left';
  ctx.fillStyle = '#E2E8F0';
  ctx.font = '600 15px Inter, system-ui, sans-serif';
  const cleanDesc = (data.landmarkDesc || '').trim();
  const line1 = cleanDesc.slice(0, 62);
  const line2 = cleanDesc.length > 62 ? cleanDesc.slice(62, 120) + (cleanDesc.length > 120 ? '…' : '') : '';
  if (line1) ctx.fillText(line1, 64, 254);
  if (line2) ctx.fillText(line2, 64, 278);

  // 3-Pin Breakdown Cards (y: 330..478)
  const boxes = [
    {
      num: 1,
      label: 'PIN #1',
      km: data.pin1Km,
      bg: 'rgba(16, 185, 129, 0.22)',
      border: '#10B981',
      textCol: '#6EE7B7',
    },
    {
      num: 2,
      label: 'PIN #2',
      km: data.pin2Km,
      bg: 'rgba(59, 130, 246, 0.22)',
      border: '#3B82F6',
      textCol: '#93C5FD',
    },
    {
      num: 3,
      label: 'PIN #3',
      km: data.pin3Km,
      bg: 'rgba(239, 68, 68, 0.22)',
      border: '#EF4444',
      textCol: '#FCA5A5',
    },
  ];

  boxes.forEach((b, idx) => {
    const bx = 42 + idx * 198;
    const by = 330;
    const bw = 184;
    const bh = 136;
    const isWin = data.winningPinNum === b.num;

    drawRoundedRect(ctx, bx, by, bw, bh, 20);
    ctx.fillStyle = isWin ? 'rgba(245, 158, 11, 0.28)' : b.bg;
    ctx.fill();
    ctx.strokeStyle = isWin ? '#FDE047' : b.border;
    ctx.lineWidth = isWin ? 3.5 : 2;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = isWin ? '#FDE047' : b.textCol;
    ctx.font = '900 16px monospace';
    ctx.fillText(isWin ? `🏆 ${b.label} ★` : b.label, bx + bw / 2, by + 34);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 24px monospace';
    ctx.fillText(
      b.km !== null ? `${Math.round(b.km).toLocaleString()} km` : '—',
      bx + bw / 2,
      by + 76
    );

    ctx.fillStyle = isWin ? '#6EE7B7' : '#94A3B8';
    ctx.font = '800 13px Inter, system-ui, sans-serif';
    ctx.fillText(
      isWin
        ? isRo
          ? 'CEL MAI APROAPE!'
          : 'CLOSEST PIN!'
        : isRo
        ? 'Distanță până la ZAPI'
        : 'Distance to ZAPI',
      bx + bw / 2,
      by + 110
    );
  });

  // Bottom Cumulative Score & Call-To-Action Banner (y: 486..594)
  drawRoundedRect(ctx, 42, 486, 580, 108, 22);
  const ctaGrad = ctx.createLinearGradient(42, 486, 622, 594);
  ctaGrad.addColorStop(0, '#F59E0B');
  ctaGrad.addColorStop(1, '#EA580C');
  ctx.fillStyle = ctaGrad;
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#0F172A';
  ctx.font = '900 22px Inter, system-ui, sans-serif';
  ctx.fillText(
    isRo
      ? `🏆 SCOR TOTAL: ${data.totalPoints.toLocaleString()} PUNCTE`
      : `🏆 TOTAL SCORE: ${data.totalPoints.toLocaleString()} POINTS`,
    66,
    525
  );

  ctx.font = '800 16px Inter, system-ui, sans-serif';
  ctx.fillStyle = '#1E293B';
  ctx.fillText(
    isRo
      ? '✨ Poți să mă învingi? Caut-o pe ZAPI pe BABEL.TRAVEL!'
      : '✨ Can you beat my score? Find ZAPI on BABEL.TRAVEL!',
    66,
    562
  );

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png')
  );
  return { dataUrl, blob };
}
