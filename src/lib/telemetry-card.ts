export interface TelemetryCardKpi {
  label: string;
  value: string;
  subtext?: string;
  accent?: 'red' | 'blue' | 'emerald' | 'amber' | 'neutral';
}

export interface TelemetryCardPayload {
  filename: string;
  moduleTitle: string;
  vehicleTitle: string;
  vehicleSubtitle: string;
  kpis: TelemetryCardKpi[];
  conditions: string[];
  footerNote?: string;
}

const TURKISH_CHAR_MAP: Record<string, string> = {
  ç: 'c',
  Ç: 'c',
  ğ: 'g',
  Ğ: 'g',
  ı: 'i',
  İ: 'i',
  ö: 'o',
  Ö: 'o',
  ş: 's',
  Ş: 's',
  ü: 'u',
  Ü: 'u',
};

/**
 * Converts a vehicle name into a clean, ASCII-safe filename slug
 * (e.g., "Golf 1.5 eTSI" -> "golf-1-5-etsi").
 */
export function slugifyFilenamePart(input: string): string {
  const normalized = input
    .replace(/[çÇğĞıİöÖşŞüÜ]/g, (ch) => TURKISH_CHAR_MAP[ch] ?? ch)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/g, '');
  return normalized || 'vehicle';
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
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let clipped = text;
  while (clipped.length > 3 && ctx.measureText(`${clipped}…`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return `${clipped}…`;
}

const ACCENT_HEX: Record<NonNullable<TelemetryCardKpi['accent']>, string> = {
  red: '#DC2626',
  blue: '#38BDF8',
  emerald: '#34D399',
  amber: '#F59E0B',
  neutral: '#71717A',
};

/**
 * Renders a crisp 1200x630 dark AutoDriveLab telemetry card onto an offscreen
 * HTML5 Canvas and triggers an instant PNG download (zero external dependencies).
 */
export function downloadTelemetryCardPng(payload: TelemetryCardPayload): void {
  if (typeof document === 'undefined') return;

  const W = 1200;
  const H = 630;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // 1. Deep Carbon Background
  ctx.fillStyle = '#0B0B0D';
  ctx.fillRect(0, 0, W, H);

  // Subtle radial glow behind top-right
  const glow = ctx.createRadialGradient(W * 0.82, 80, 20, W * 0.82, 80, 460);
  glow.addColorStop(0, 'rgba(220, 38, 38, 0.14)');
  glow.addColorStop(1, 'rgba(220, 38, 38, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // 2. Micro Telemetry Grid
  ctx.strokeStyle = 'rgba(161, 161, 170, 0.06)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= W; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 0; y <= H; y += 48) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // Top Racing Red Accent Strip
  ctx.fillStyle = '#DC2626';
  ctx.fillRect(0, 0, W, 5);

  // Outer Frame Border
  ctx.strokeStyle = 'rgba(161, 161, 170, 0.18)';
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, 24, 24, W - 48, H - 48, 16);
  ctx.stroke();

  // 3. Header: AUTODRIVE [LAB] + Module Pill
  const padX = 56;
  ctx.fillStyle = '#FAFAFA';
  ctx.font = '700 22px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText('AUTODRIVE', padX, 74);
  const autoW = ctx.measureText('AUTODRIVE').width;

  drawRoundedRect(ctx, padX + autoW + 10, 52, 62, 28, 5);
  ctx.fillStyle = 'rgba(220, 38, 38, 0.16)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(220, 38, 38, 0.65)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = '#DC2626';
  ctx.font = '700 17px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText('LAB', padX + autoW + 24, 72);

  // Module Badge (top-right)
  ctx.font = '600 13px "JetBrains Mono", ui-monospace, monospace';
  const modText = payload.moduleTitle.toUpperCase();
  const modW = ctx.measureText(modText).width + 32;
  drawRoundedRect(ctx, W - padX - modW, 50, modW, 30, 6);
  ctx.fillStyle = '#18181B';
  ctx.fill();
  ctx.strokeStyle = 'rgba(161, 161, 170, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#E4E4E7';
  ctx.fillText(modText, W - padX - modW + 16, 70);

  // Divider below header
  ctx.strokeStyle = 'rgba(161, 161, 170, 0.15)';
  ctx.beginPath();
  ctx.moveTo(padX, 102);
  ctx.lineTo(W - padX, 102);
  ctx.stroke();

  // 4. Vehicle Title & Specs Subtitle
  ctx.fillStyle = '#FAFAFA';
  ctx.font = '700 40px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillText(truncateText(ctx, payload.vehicleTitle, W - padX * 2), padX, 162);

  ctx.fillStyle = '#A1A1AA';
  ctx.font = '500 18px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(
    truncateText(ctx, payload.vehicleSubtitle, W - padX * 2),
    padX,
    198
  );

  // 5. KPI Grid (4 crisp cards)
  const kpis = payload.kpis.slice(0, 4);
  const gap = 20;
  const gridY = 236;
  const cardH = 216;
  const totalW = W - padX * 2;
  const cardW = (totalW - gap * (kpis.length - 1)) / Math.max(1, kpis.length);

  kpis.forEach((kpi, idx) => {
    const cx = padX + idx * (cardW + gap);
    drawRoundedRect(ctx, cx, gridY, cardW, cardH, 12);
    ctx.fillStyle = '#18181B';
    ctx.fill();
    ctx.strokeStyle = 'rgba(161, 161, 170, 0.2)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Accent bar on top of card
    const accentColor = ACCENT_HEX[kpi.accent ?? 'red'];
    ctx.fillStyle = accentColor;
    drawRoundedRect(ctx, cx + 18, gridY + 18, 34, 4, 2);
    ctx.fill();

    // Label
    ctx.fillStyle = '#A1A1AA';
    ctx.font = '600 13px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(
      truncateText(ctx, kpi.label.toUpperCase(), cardW - 36),
      cx + 18,
      gridY + 52
    );

    // Primary Value
    ctx.fillStyle = '#FAFAFA';
    ctx.font = '700 36px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(
      truncateText(ctx, kpi.value, cardW - 36),
      cx + 18,
      gridY + 122
    );

    // Optional Subtext
    if (kpi.subtext) {
      ctx.fillStyle = '#A1A1AA';
      ctx.font = '500 14px "JetBrains Mono", ui-monospace, monospace';
      ctx.fillText(
        truncateText(ctx, kpi.subtext, cardW - 36),
        cx + 18,
        gridY + 178
      );
    }
  });

  // 6. Active Test Conditions Strip
  const condY = 486;
  drawRoundedRect(ctx, padX, condY, totalW, 52, 10);
  ctx.fillStyle = 'rgba(24, 24, 27, 0.9)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(161, 161, 170, 0.16)';
  ctx.lineWidth = 1;
  ctx.stroke();

  const condLine = payload.conditions.filter(Boolean).join('   ·   ');
  ctx.fillStyle = '#E4E4E7';
  ctx.font = '500 14px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(truncateText(ctx, condLine, totalW - 36), padX + 18, condY + 31);

  // 7. Footer Watermark
  ctx.fillStyle = '#71717A';
  ctx.font = '500 13px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(
    payload.footerNote ?? 'PHYSICS-BASED TELEMETRY SIMULATION',
    padX,
    H - 44
  );

  const domain = 'autodrivelab.vercel.app';
  const domainW = ctx.measureText(domain).width;
  ctx.fillStyle = '#A1A1AA';
  ctx.fillText(domain, W - padX - domainW, H - 44);

  // Trigger PNG download
  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = payload.filename.endsWith('.png')
    ? payload.filename
    : `${payload.filename}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
