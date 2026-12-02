import { dbcBitPositions, DbcMessage, ParsedDbc } from './parser';

export interface TraceFrame {
  timestamp?: string;
  channel?: string;
  id: number;
  isExtended: boolean;
  direction?: string;
  data: number[];
  raw: string;
}

export interface DecodedSignal {
  name: string;
  raw: number;
  value: number;
  unit: string;
  display: string;
}

export interface DecodedFrame extends TraceFrame {
  message?: string;
  signals: DecodedSignal[];
}

function bitGet(bytes: number[], pos: number): number {
  return bytes[pos >> 3] === undefined ? 0 : (bytes[pos >> 3] >> (pos & 7)) & 1;
}

function bitsGet(bytes: number[], positions: number[]): number {
  let v = 0;
  for (let i = 0; i < positions.length; i++) v |= bitGet(bytes, positions[i]) << i;
  return v >>> 0;
}

function decodeMessage(msg: DbcMessage, data: number[]): DecodedSignal[] {
  const out: DecodedSignal[] = [];
  for (const s of msg.signals) {
    const positions = dbcBitPositions(s);
    const raw = bitsGet(data, positions);
    let val = raw;
    if (s.signed) {
      const signBit = s.bitLen >= 31 ? (raw >>> 31) & 1 : (raw & (1 << (s.bitLen - 1))) !== 0 ? 1 : 0;
      if (signBit) val = raw - Math.pow(2, s.bitLen);
    }
    const scale = s.scale === 0 ? 0 : s.scale || 1;
    const phys = val * scale + (s.offset || 0);
    let display = String(phys);
    if (s.values) {
      const hit = s.values.find((v) => v.val === Math.round(raw));
      if (hit) display = hit.label + ' (' + display + ')';
    }
    out.push({ name: s.name, raw, value: phys, unit: s.unit || '', display });
  }
  return out;
}

function msgLookup(dbc: ParsedDbc): Map<string, DbcMessage> {
  const m = new Map<string, DbcMessage>();
  for (const msg of dbc.messages) {
    const key = msg.isExtended
      ? 'x' + msg.id.toString(16).toUpperCase().padStart(8, '0')
      : msg.id.toString(16).toUpperCase().padStart(3, '0');
    m.set(key, msg);
  }
  return m;
}

export function decodeFrames(dbc: ParsedDbc, frames: TraceFrame[]): DecodedFrame[] {
  const lookup = msgLookup(dbc);
  return frames.map((f) => {
    const key = f.isExtended
      ? 'x' + f.id.toString(16).toUpperCase().padStart(8, '0')
      : f.id.toString(16).toUpperCase().padStart(3, '0');
    const msg = lookup.get(key);
    return { ...f, message: msg?.name, signals: msg ? decodeMessage(msg, f.data) : [] };
  });
}

/** candump / can-utils log format:
 *   (1700000000.123456) can0 123#DEADBEEF
 *   (1700000000.123456) can0 18DAF110#0102...
 *   can0 123 [8] 11 22 ...   (candump -L variant)
 */
export function parseCandump(text: string): TraceFrame[] {
  const frames: TraceFrame[] = [];
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    let m = /^\(([\d.]+)\)\s+(\S+)\s+([0-9A-Fa-f]+)#[0-9A-Fa-f]*\s*$/.exec(t);
    if (m) {
      const idHex = m[3];
      const isExt = idHex.length > 3;
      const id = parseInt(idHex, 16);
      const dataHex = t.slice(t.indexOf('#') + 1).trim();
      frames.push({ timestamp: m[1], channel: m[2], id, isExtended: isExt,
                    data: hexToBytes(dataHex), raw: t });
      continue;
    }
    m = /^\S+\s+(\S+)\s+([0-9A-Fa-f]+)\s*\[\d+\]\s+((?:[0-9A-Fa-f]{2}\s*)+)$/.exec(t);
    if (m) {
      const idHex = m[2];
      frames.push({ channel: m[1], id: parseInt(idHex, 16),
                    isExtended: idHex.length > 3,
                    data: hexToBytes(m[3]), raw: t });
    }
  }
  return frames;
}

/** Vector ASC format:
 *   date time channel id dir dlc data...
 *   2024-01-01 12:00:00.000 1 123 Rx d 8 11 22 ...
 */
export function parseAsc(text: string): TraceFrame[] {
  const frames: TraceFrame[] = [];
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('date') || t.startsWith(';')) continue;
    const m = /^(\d{4}-\d\d-\d\d)\s+(\S+)\s+(\d+)\s+([0-9A-Fa-f]+)\s+(Rx|Tx)\s+\S+\s+\d+\s+((?:[0-9A-Fa-f]{2}\s*)+)$/.exec(t);
    if (!m) continue;
    const idHex = m[4];
    frames.push({ timestamp: m[1] + ' ' + m[2], channel: 'ch' + m[3],
                  id: parseInt(idHex, 16), isExtended: idHex.length > 3,
                  direction: m[5], data: hexToBytes(m[6]), raw: t });
  }
  return frames;
}

/** CANedge / compact CSV: timestamp,id,data_hex */
export function parseCsvTrace(text: string): TraceFrame[] {
  const frames: TraceFrame[] = [];
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || /^timestamp|^time,/i.test(t)) continue;
    const parts = t.split(',');
    if (parts.length < 3) continue;
    const idHex = parts[1].trim().replace(/^0x/i, '');
    if (!/^[0-9A-Fa-f]+$/.test(idHex)) continue;
    frames.push({ timestamp: parts[0].trim(), id: parseInt(idHex, 16),
                  isExtended: idHex.length > 3,
                  data: hexToBytes(parts.slice(2).join('')), raw: t });
  }
  return frames;
}

export function parseTrace(text: string): { frames: TraceFrame[]; format: string } {
  // detect format by content
  const sample = text.slice(0, 4000);
  if (/^\(\d/.test(sample.trim()) || /can\d+\s+[0-9A-Fa-f]+#/.test(sample)) {
    const f = parseCandump(text);
    if (f.length) return { frames: f, format: 'candump' };
  }
  if (/^\d{4}-\d\d-\d\d\s/.test(sample.trim())) {
    const f = parseAsc(text);
    if (f.length) return { frames: f, format: 'asc' };
  }
  const f = parseCsvTrace(text);
  if (f.length) return { frames: f, format: 'csv' };
  return { frames: parseCandump(text), format: 'candump?' };
}

function hexToBytes(hex: string): number[] {
  const clean = hex.replace(/[^0-9a-fA-F]/g, '');
  const out: number[] = [];
  for (let i = 0; i + 1 < clean.length; i += 2) {
    out.push(parseInt(clean.substr(i, 2), 16));
  }
  return out;
}
