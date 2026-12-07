/**
 * Draws The Trading Floor's screens into canvas textures: the big exchange board with a candlestick chart, the LED
 * ticker strip that scrolls across the wall, the side boards' ticker lists and small monitor charts.
 * Up and down are green and red with drawn triangles (no emoji or symbol glyphs); every number comes from marketData.ts.
 * This is the only module that touches a 2D canvas for the arena; it needs a DOM and is checked in the browser.
 */
import * as THREE from 'three';
import { candleRange, type Candle, type TickerEntry } from './marketData';

const BACKGROUND = '#050b16';
const GRID = '#16243a';
const TEXT = '#e8eefc';
const DIM_TEXT = '#8fa3c8';
const UP = '#30d07a';
const DOWN = '#ff4a5a';
const FONT = "'Bungee', 'Arial Black', sans-serif";
const MONO = "'Arial Black', sans-serif";
const HALF = 2;
const GRID_LINES = 4;
/** Board layout in canvas pixels. */
const BOARD_WIDTH = 1024;
const BOARD_HEIGHT = 384;
const BOARD_PAD = 28;
const BOARD_TITLE_SIZE = 44;
const BOARD_INDEX_SIZE = 30;
const CHART_TOP = 110;
const CANDLE_GAP = 0.35;
/** Ticker strip: one texture holds every entry once and repeats along the wall. */
export const TICKER_PIXELS_HIGH = 64;
const TICKER_FONT_SIZE = 34;
const TICKER_ENTRY_GAP = 48;
const TRIANGLE = 14;
/** Side board list. */
const LIST_WIDTH = 384;
const LIST_HEIGHT = 416;
const LIST_ROW = 30;
const LIST_FONT_SIZE = 24;
/** Monitor chart. */
const MONITOR_WIDTH = 256;
const MONITOR_HEIGHT = 160;
const MONITOR_LINE = 4;

/** The board's headline and index line. */
export interface BoardText {
  readonly title: string;
  readonly symbol: string;
  readonly value: string;
  readonly changePercent: number;
}

function canvas(width: number, height: number): { c: HTMLCanvasElement; g: CanvasRenderingContext2D } {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const g = c.getContext('2d');
  if (!g) throw new MarketTextureError('2D canvas unavailable');
  g.fillStyle = BACKGROUND;
  g.fillRect(0, 0, width, height);
  return { c, g };
}

/** Thrown when the browser gives no 2D canvas context. */
export class MarketTextureError extends Error {}

function texture(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = HALF * HALF;
  return t;
}

/** A filled triangle pointing up (change >= 0) or down, with its left edge at x and centred on y. */
function arrow(g: CanvasRenderingContext2D, x: number, y: number, up: boolean): void {
  g.fillStyle = up ? UP : DOWN;
  g.beginPath();
  const tip = up ? y - TRIANGLE / HALF : y + TRIANGLE / HALF;
  const base = up ? y + TRIANGLE / HALF : y - TRIANGLE / HALF;
  g.moveTo(x, base);
  g.lineTo(x + TRIANGLE, base);
  g.lineTo(x + TRIANGLE / HALF, tip);
  g.closePath();
  g.fill();
}

function percent(change: number): string {
  return `${change >= 0 ? '+' : ''}${change.toFixed(1)}%`;
}

function drawCandles(g: CanvasRenderingContext2D, candles: readonly Candle[], x0: number, y0: number, w: number, h: number): void {
  const { low, high } = candleRange(candles);
  const span = high - low || 1;
  const yOf = (price: number): number => y0 + h - ((price - low) / span) * h;
  g.strokeStyle = GRID;
  g.lineWidth = 1;
  for (let i = 0; i <= GRID_LINES; i += 1) {
    const y = y0 + (h * i) / GRID_LINES;
    g.beginPath();
    g.moveTo(x0, y);
    g.lineTo(x0 + w, y);
    g.stroke();
  }
  const step = w / Math.max(1, candles.length);
  candles.forEach((c, i) => {
    const x = x0 + i * step + step / HALF;
    g.strokeStyle = g.fillStyle = c.close >= c.open ? UP : DOWN;
    g.lineWidth = HALF;
    g.beginPath();
    g.moveTo(x, yOf(c.high));
    g.lineTo(x, yOf(c.low));
    g.stroke();
    const top = yOf(Math.max(c.open, c.close));
    const body = Math.max(HALF, yOf(Math.min(c.open, c.close)) - top);
    const bodyWidth = step * (1 - CANDLE_GAP);
    g.fillRect(x - bodyWidth / HALF, top, bodyWidth, body);
  });
}

/** The big exchange board: title, index line and a candlestick chart. */
export function boardTexture(text: Readonly<BoardText>, candles: readonly Candle[]): THREE.CanvasTexture {
  const { c, g } = canvas(BOARD_WIDTH, BOARD_HEIGHT);
  g.textBaseline = 'top';
  g.fillStyle = TEXT;
  g.font = `${BOARD_TITLE_SIZE}px ${FONT}`;
  g.fillText(text.title, BOARD_PAD, BOARD_PAD);
  g.font = `${BOARD_INDEX_SIZE}px ${MONO}`;
  const line = `${text.symbol} ${text.value}`;
  const right = BOARD_WIDTH - BOARD_PAD;
  const change = percent(text.changePercent);
  const changeWidth = g.measureText(change).width;
  const lineWidth = g.measureText(line).width;
  const y = BOARD_PAD + (BOARD_TITLE_SIZE - BOARD_INDEX_SIZE) / HALF;
  g.fillStyle = DIM_TEXT;
  g.fillText(line, right - changeWidth - TRIANGLE * HALF - lineWidth - TICKER_ENTRY_GAP / HALF, y);
  arrow(g, right - changeWidth - TRIANGLE * 1.5, y + BOARD_INDEX_SIZE / HALF, text.changePercent >= 0);
  g.fillStyle = text.changePercent >= 0 ? UP : DOWN;
  g.fillText(change, right - changeWidth, y);
  drawCandles(g, candles, BOARD_PAD, CHART_TOP, BOARD_WIDTH - BOARD_PAD * HALF, BOARD_HEIGHT - CHART_TOP - BOARD_PAD);
  return texture(c);
}

/** One ticker entry drawn at x; returns its width including the gap after it. */
function tickerEntry(g: CanvasRenderingContext2D, e: Readonly<TickerEntry>, x: number, y: number): number {
  const up = e.changePercent >= 0;
  g.fillStyle = TEXT;
  g.fillText(e.symbol, x, y);
  let at = x + g.measureText(e.symbol).width + TRIANGLE;
  arrow(g, at, y, up);
  at += TRIANGLE * 1.5;
  g.fillStyle = up ? UP : DOWN;
  const change = percent(e.changePercent);
  g.fillText(change, at, y);
  return at + g.measureText(change).width + TICKER_ENTRY_GAP - x;
}

/** The scrolling LED strip: every entry once, sized to fit, set to repeat horizontally. */
export function tickerTexture(entries: readonly TickerEntry[]): THREE.CanvasTexture {
  const probe = canvas(1, 1).g;
  probe.font = `${TICKER_FONT_SIZE}px ${MONO}`;
  const width = Math.ceil(entries.reduce((w, e) => w + probe.measureText(`${e.symbol}${percent(e.changePercent)}`).width + TRIANGLE * 2.5 + TICKER_ENTRY_GAP, 0));
  const { c, g } = canvas(width, TICKER_PIXELS_HIGH);
  g.font = probe.font;
  g.textBaseline = 'middle';
  let x = TICKER_ENTRY_GAP / HALF;
  for (const e of entries) x += tickerEntry(g, e, x, TICKER_PIXELS_HIGH / HALF);
  const t = texture(c);
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

/** A side board: a heading and one row per entry with its move. */
export function listTexture(heading: string, entries: readonly TickerEntry[]): THREE.CanvasTexture {
  const { c, g } = canvas(LIST_WIDTH, LIST_HEIGHT);
  g.textBaseline = 'middle';
  g.fillStyle = DIM_TEXT;
  g.font = `${LIST_FONT_SIZE}px ${FONT}`;
  g.fillText(heading, BOARD_PAD, LIST_ROW);
  g.font = `${LIST_FONT_SIZE}px ${MONO}`;
  entries.forEach((e, i) => {
    const y = LIST_ROW * (i + HALF + 1);
    if (y > LIST_HEIGHT - LIST_ROW / HALF) return;
    g.fillStyle = TEXT;
    g.fillText(e.symbol, BOARD_PAD, y);
    const change = percent(e.changePercent);
    const w = g.measureText(change).width;
    g.fillStyle = e.changePercent >= 0 ? UP : DOWN;
    g.fillText(change, LIST_WIDTH - BOARD_PAD - w, y);
    arrow(g, LIST_WIDTH - BOARD_PAD - w - TRIANGLE * 1.5, y, e.changePercent >= 0);
  });
  return texture(c);
}

/** A desk monitor: a single price line over a grid, green when it ends higher than it started. */
export function monitorTexture(candles: readonly Candle[]): THREE.CanvasTexture {
  const { c, g } = canvas(MONITOR_WIDTH, MONITOR_HEIGHT);
  const { low, high } = candleRange(candles);
  const span = high - low || 1;
  const first = candles[0];
  const last = candles[candles.length - 1];
  g.strokeStyle = first && last && last.close >= first.open ? UP : DOWN;
  g.lineWidth = MONITOR_LINE;
  g.beginPath();
  candles.forEach((cd, i) => {
    const x = (i / Math.max(1, candles.length - 1)) * MONITOR_WIDTH;
    const y = MONITOR_HEIGHT - ((cd.close - low) / span) * MONITOR_HEIGHT;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  });
  g.stroke();
  return texture(c);
}

/** Width over height of a texture's canvas, for sizing a screen without stretching it. */
export function aspectOf(t: THREE.CanvasTexture): number {
  const image = t.image as HTMLCanvasElement;
  return image.width / image.height;
}
