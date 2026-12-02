export interface DbcSignal {
  name: string;
  multiplexer?: string;
  startBit: number;
  bitLen: number;
  endian: 'Motorola' | 'Intel';
  signed: boolean;
  scale: number;
  offset: number;
  min: number;
  max: number;
  unit: string;
  receivers: string[];
  valueType?: 'integer' | 'float' | 'double';
  comment?: string;
  values?: { val: number; label: string }[];
}

export interface DbcMessage {
  id: number;
  isExtended: boolean;
  name: string;
  dlc: number;
  transmitter: string;
  comment?: string;
  signals: DbcSignal[];
}

export interface ParsedDbc {
  version?: string;
  ecus: string[];
  messages: DbcMessage[];
}

function parseFloatOrZero(s: string): number {
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : 0;
}

export function parseDbc(text: string): ParsedDbc {
  const lines = text.split(/\r?\n/);
  let version: string | undefined;
  const ecus: string[] = [];
  const messages: DbcMessage[] = [];
  const msgMap = new Map<number, DbcMessage>();
  let curMsg: DbcMessage | null = null;

  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed) continue;

    const verM = /^VERSION\s+"([^"]*)"/.exec(trimmed);
    if (verM) { version = verM[1]; continue; }

    const buM = /^BU_:\s*(.*)$/.exec(trimmed);
    if (buM) {
      for (const n of buM[1].split(/\s+/)) if (n) ecus.push(n);
      continue;
    }

    const boM = /^BO_\s+(\d+)\s+([A-Za-z_][A-Za-z0-9_]*)\s*:\s*(\d+)\s+(\S+)/.exec(trimmed);
    if (boM) {
      const rawId = parseInt(boM[1], 10);
      const isExtended = (rawId & 0x80000000) !== 0;
      const id = isExtended ? (rawId & 0x1fffffff) >>> 0 : rawId;
      curMsg = {
        id,
        isExtended,
        name: boM[2],
        dlc: parseInt(boM[3], 10),
        transmitter: boM[4],
        signals: [],
      };
      messages.push(curMsg);
      msgMap.set(rawId, curMsg);
      continue;
    }

    const sgM = /^SG_\s+([A-Za-z_][A-Za-z0-9_]*)\s*(?:(M|m\d+M?)\s+)?:\s*(\d+)\|(\d+)@([01])([+-])\s*\(([^,]+),([^)]+)\)\s*\[([^|]*)\|([^\]]*)\]\s*"([^"]*)"\s*(.*)$/.exec(trimmed);
    if (sgM && curMsg) {
      curMsg.signals.push({
        name: sgM[1],
        multiplexer: sgM[2] || undefined,
        startBit: parseInt(sgM[3], 10),
        bitLen: parseInt(sgM[4], 10),
        endian: sgM[5] === '0' ? 'Motorola' : 'Intel',
        signed: sgM[6] === '-',
        scale: parseFloatOrZero(sgM[7]),
        offset: parseFloatOrZero(sgM[8]),
        min: parseFloatOrZero(sgM[9]),
        max: parseFloatOrZero(sgM[10]),
        unit: sgM[11],
        receivers: sgM[12].split(',').map((s) => s.trim()).filter(Boolean),
      });
      continue;
    }

    const sigValM = /^SIG_VALTYPE_\s+(\d+)\s+([A-Za-z_][A-Za-z0-9_]*)\s*:\s*(\d+)\s*;/.exec(trimmed);
    if (sigValM) {
      const msg = msgMap.get(parseInt(sigValM[1], 10));
      const sig = msg?.signals.find((s) => s.name === sigValM[2]);
      if (sig) {
        const t = parseInt(sigValM[3], 10);
        sig.valueType = t === 1 ? 'float' : t === 2 ? 'double' : 'integer';
      }
      continue;
    }

    const valM = /^VAL_\s+(\d+)\s+([A-Za-z_][A-Za-z0-9_]*)\s+(.+?)\s*;/.exec(trimmed);
    if (valM) {
      const msg = msgMap.get(parseInt(valM[1], 10));
      const sig = msg?.signals.find((s) => s.name === valM[2]);
      if (sig) {
        const entries: { val: number; label: string }[] = [];
        const re = /(-?\d+)\s+"([^"]*)"/g;
        let m: RegExpExecArray | null;
        while ((m = re.exec(valM[3])) !== null) {
          entries.push({ val: parseInt(m[1], 10), label: m[2] });
        }
        sig.values = entries;
      }
      continue;
    }

  }

  const unescapeDbc = (s: string): string =>
    s.replace(/\\(["\\])/g, '$1').replace(/\\n/g, '\n').replace(/\\r/g, '\r');

  const cmBoRe = /CM_\s+BO_\s+(\d+)\s+"((?:[^"\\]|\\.)*)"\s*;/g;
  let cmM: RegExpExecArray | null;
  while ((cmM = cmBoRe.exec(text)) !== null) {
    const msg = msgMap.get(parseInt(cmM[1], 10));
    if (msg) msg.comment = unescapeDbc(cmM[2]);
  }

  const cmSgRe = /CM_\s+SG_\s+(\d+)\s+([A-Za-z_][A-Za-z0-9_]*)\s+"((?:[^"\\]|\\.)*)"\s*;/g;
  while ((cmM = cmSgRe.exec(text)) !== null) {
    const cm = cmM;
    const msg = msgMap.get(parseInt(cm[1], 10));
    const sig = msg?.signals.find((s) => s.name === cm[2]);
    if (sig) sig.comment = unescapeDbc(cm[3]);
  }

  return { version, ecus, messages };
}
