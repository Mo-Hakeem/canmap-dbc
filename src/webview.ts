import { ParsedDbc } from './parser';

export function getDbcWebviewContent(parsed: ParsedDbc, fileName: string, baselineDiff?: unknown): string {
  const payload = JSON.stringify({ fileName, ...parsed, baselineDiff }).replace(/<\//g, '<\\/');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline';">
<style>
  :root { color-scheme: dark light; }
  * { box-sizing: border-box; }
  html, body { height: 100%; margin: 0; }
  body {
    font-family: var(--vscode-font-family, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif);
    font-size: 12px;
    background: var(--vscode-editor-background, #1e1e1e);
    color: var(--vscode-editor-foreground, #d4d4d4);
    display: flex; flex-direction: column; overflow: hidden;
  }
  .mono { font-family: var(--vscode-editor-font-family, 'Cascadia Code', Consolas, monospace); }
  #toolbar {
    display: flex; gap: 8px; align-items: center; flex-wrap: wrap;
    padding: 8px 12px; background: var(--vscode-editorWidget-background, #252526);
    border-bottom: 1px solid var(--vscode-panel-border, #3c3c3c); flex: 0 0 auto;
  }
  #title { font-weight: 600; font-size: 13px; margin-right: 4px; }
  input[type="text"], button {
    background: var(--vscode-input-background, #3c3c3c); color: var(--vscode-input-foreground, #d4d4d4);
    border: 1px solid var(--vscode-input-border, #555); padding: 3px 8px; border-radius: 3px; font: inherit;
  }
  input[type="text"] { width: 220px; }
  button { cursor: pointer; }
  button:hover { filter: brightness(1.15); }
  .right { margin-left: auto; display: inline-flex; gap: 6px; align-items: center; }
  #tabs {
    display: flex; gap: 2px; padding: 6px 12px 0;
    background: var(--vscode-editorWidget-background, #252526);
    border-bottom: 1px solid var(--vscode-panel-border, #3c3c3c); flex: 0 0 auto;
  }
  .tab {
    padding: 6px 12px; border: 1px solid transparent; border-bottom: none;
    border-radius: 4px 4px 0 0; background: transparent;
    color: var(--vscode-descriptionForeground, #999); cursor: pointer;
  }
  .tab.active {
    background: var(--vscode-editor-background, #1e1e1e); color: #fff;
    border-color: var(--vscode-panel-border, #3c3c3c); font-weight: 600;
  }
  .badge { display: inline-block; margin-left: 5px; padding: 0 5px; border-radius: 8px; font-size: 10px; background: rgba(128,128,128,0.22); }
  #content { flex: 1 1 auto; overflow: auto; padding: 12px; }
  .card {
    background: var(--vscode-editorWidget-background, #252526);
    border: 1px solid var(--vscode-panel-border, #3c3c3c);
    border-radius: 5px; padding: 10px 12px; margin-bottom: 10px;
  }
  table { width: 100%; border-collapse: collapse; }
  th, td { text-align: left; padding: 5px 8px; border-bottom: 1px solid var(--vscode-panel-border, #2d2d2d); vertical-align: top; }
  th { position: sticky; top: 0; background: var(--vscode-editorWidget-background, #252526); color: #aaa; font-size: 11px; }
  .num { text-align: center; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .sec-name { color: var(--vscode-symbolIcon-structForeground, #c586c0); font-weight: 600; }
  .val-hex { color: var(--vscode-textLink-foreground, #569cd6); }
  .val-num { color: var(--vscode-debugTokenExpression-number, #b5cea8); }
  .pill { display: inline-block; padding: 1px 6px; border-radius: 3px; font-size: 10px; background: rgba(86,156,214,0.16); color: #9cdcfe; }
  .bit-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(78px, 1fr)); gap: 2px; margin-top: 6px; }
  .bit-cell { padding: 3px 4px; border-radius: 3px; font-size: 10px; text-align: center; background: rgba(86,156,214,0.16); border: 1px solid rgba(86,156,214,0.4); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .bit-empty { background: rgba(128,128,128,0.08); border: 1px dashed rgba(128,128,128,0.25); color: #777; }
  .can-codec { margin-top:8px; display:flex; gap:6px; align-items:center; flex-wrap:wrap; }
  .can-codec input.can-pay { width:280px; }
  .can-out { width:100%; display:flex; flex-wrap:wrap; gap:8px; margin-top:6px; }
  .can-sv { display:inline-flex; gap:4px; align-items:center; }
  .can-sv input { width:70px; }
  .copyable { cursor: pointer; }
  .copyable:hover { text-decoration: underline; }
  .muted { color: var(--vscode-descriptionForeground, #888); }
  #toast {
    position: fixed; bottom: 18px; right: 18px; padding: 4px 10px;
    background: var(--vscode-notifications-background, #333); color: #fff;
    border: 1px solid var(--vscode-focusBorder, #007fd4); border-radius: 3px;
    font-size: 11px; opacity: 0; pointer-events: none; transition: opacity 0.15s;
  }
  #toast.show { opacity: 1; }
  .warn-banner { background: rgba(216, 160, 40, 0.12); border: 1px solid rgba(216, 160, 40, 0.45); border-radius: 4px; padding: 8px 10px; margin-bottom: 10px; }
  .warn-banner ul { margin: 6px 0 0; padding-left: 18px; }
  .warn-banner li { margin: 2px 0; }
</style>
</head>
<body>
<div id="toolbar">
  <span id="title" class="mono"></span>
  <input id="search" type="text" placeholder="Filter messages, signals, ECUs...">
  <span class="right">
    <button id="expHeaderBtn" type="button">Export C Header</button>
    <button id="expCsvBtn" type="button">Export CSV</button>
    <button id="openRawBtn" type="button">Open Raw Text</button>
  </span>
</div>
<div id="tabs"></div>
<div id="content"></div>
<div id="toast"></div>

<script>
const vscode = typeof acquireVsCodeApi === 'function' ? acquireVsCodeApi() : null;
let DATA = ${payload};
let activeTab = 'messages';
let collapsedMsgs = new Set();
const msgSigCache = {};

const titleEl = document.getElementById('title');
const searchEl = document.getElementById('search');
const tabsEl = document.getElementById('tabs');
const contentEl = document.getElementById('content');
const toastEl = document.getElementById('toast');

function esc(s) { return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function showToast(msg) {
  toastEl.textContent = msg; toastEl.classList.add('show');
  clearTimeout(showToast._t); showToast._t = setTimeout(() => toastEl.classList.remove('show'), 1400);
}

function signalBitPositions(s) {
  const bits = [];
  if (s.endian === 'Intel') {
    for (let i = 0; i < s.bitLen; i++) bits.push(s.startBit + i);
  } else {
    // Motorola: startBit is the MSB; walk produces MSB->LSB, reverse so index 0 is LSB
    let bit = s.startBit;
    for (let i = 0; i < s.bitLen; i++) {
      bits.push(bit);
      bit = (bit % 8 === 0) ? bit + 15 : bit - 1;
    }
    bits.reverse();
  }
  return bits;
}
function signalBytes(s, limit) {
  const set = new Set();
  for (const b of signalBitPositions(s)) {
    const byte = Math.floor(b / 8);
    if (byte >= 0 && byte < limit && byte < 64) set.add(byte);
  }
  return Array.from(set).sort((a, b) => a - b);
}

function renderTabs() {
  const sigCount = DATA.messages.reduce((a, m) => a + m.signals.length, 0);
  const muxMsgs = DATA.messages.filter(m => m.signals.some(s => s.multiplexer)).length;
  const tabs = [
    { id: 'messages', label: 'Messages', count: DATA.messages.length },
    { id: 'signals', label: 'All Signals', count: sigCount },
    { id: 'mux', label: 'Mux', count: muxMsgs },
    { id: 'busload', label: 'Bus Load', count: DATA.messages.length },
    { id: 'ecus', label: 'ECUs', count: DATA.ecus.length },
  ];
  tabsEl.innerHTML = tabs.map(t =>
    '<button class="tab' + (activeTab === t.id ? ' active' : '') + '" data-tab="' + t.id + '">' +
      esc(t.label) + '<span class="badge">' + t.count + '</span>' +
    '</button>'
  ).join('');
}

function renderMessages(q) {
  const rows = DATA.messages.filter(m =>
    !q || m.name.toLowerCase().includes(q) || m.transmitter.toLowerCase().includes(q) ||
    ('0x' + m.id.toString(16)).toLowerCase().includes(q) ||
    m.signals.some(s => s.name.toLowerCase().includes(q))
  );
  let html = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">' +
    '<span class="muted">CAN Messages (' + rows.length + ')</span>' +
    '<span style="display:inline-flex;gap:6px;"><button id="expAllBtn" type="button">Expand All</button><button id="colAllBtn" type="button">Collapse All</button></span>' +
  '</div>';
  for (const m of rows.slice(0, 250)) {
    const idHex = '0x' + m.id.toString(16).toUpperCase().padStart(m.isExtended ? 8 : 3, '0');
    const isCol = collapsedMsgs.has(m.id + ':' + m.name);
    msgSigCache[m.name] = m.signals;
    const maxBytes = Math.min(Math.max(m.dlc, 0), 64);
    const byteSlots = Array.from({ length: maxBytes }, () => []);
    for (const s of m.signals) {
      for (const b of signalBytes(s, maxBytes)) byteSlots[b].push(s.name);
    }
    html += '<div class="card">' +
      '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;' + (isCol ? '' : 'margin-bottom:6px;') + '">' +
        '<button data-togglemsg="' + esc(m.id + ':' + m.name) + '" type="button" style="padding:1px 6px;">' + (isCol ? '&#9656;' : '&#9662;') + '</button>' +
        '<span class="mono sec-name" style="font-size:13px;">' + esc(m.name) + '</span>' +
        '<span class="pill mono copyable" data-copy="' + idHex + '">' + idHex + (m.isExtended ? ' (Ext)' : '') + '</span>' +
        '<span class="mono">TX: <strong>' + esc(m.transmitter) + '</strong></span>' +
        '<span class="mono muted">DLC: ' + m.dlc + ' B &bull; ' + m.signals.length + ' signals</span>' +
      '</div>';
    if (m.comment) {
      html += '<div class="muted" style="margin:2px 0 6px;white-space:pre-wrap;">' + esc(m.comment) + '</div>';
    }
    if (m.attrs && Object.keys(m.attrs).length) {
      html += '<div class="muted mono" style="margin:2px 0 6px;font-size:11px;">' +
        Object.keys(m.attrs).map(k => '<span class="pill" style="margin:2px;">' + esc(k) + ': ' + esc(m.attrs[k]) + '</span>').join('') + '</div>';
    }
    if (m.sigGroups && m.sigGroups.length) {
      html += '<div class="muted" style="margin:2px 0 6px;font-size:11px;">Groups: ' +
        m.sigGroups.map(g => '<span class="pill" style="margin:2px;">' + esc(g.name) + ' (' + g.signals.length + ')</span>').join('') + '</div>';
    }
    if (!isCol) {
      html += '<div class="bit-grid">' + byteSlots.map((names, bi) =>
        '<div class="bit-cell mono' + (names.length ? '' : ' bit-empty') + '" title="' + esc(names.join(', ') || 'unused') + '">B' + bi + (names.length ? ': ' + esc(names.slice(0, 2).join(', ') + (names.length > 2 ? ' +' + (names.length - 2) : '')) : '') + '</div>'
      ).join('') + '</div>';
      html += canCodecHtml(m);
      if (m.signals.length) {
        html += '<table style="margin-top:8px;"><thead><tr><th>Signal</th><th class="num">Start</th><th class="num">Len</th><th>Endian/Sign</th><th>Scale / Offset</th><th>Range</th><th>Unit</th><th>Values</th></tr></thead><tbody>';
        for (const s of m.signals) {
          const vals = s.values ? s.values.slice(0, 6).map(v => v.val + '=' + v.label).join(', ') + (s.values.length > 6 ? '...' : '') : '-';
          html += '<tr>' +
            '<td class="mono copyable" data-copy="' + esc(s.name) + '"><strong>' + esc(s.name) + '</strong>' + (s.comment ? '<div class="muted" style="font-size:10px;white-space:pre-wrap;">' + esc(s.comment) + '</div>' : '') + '</td>' +
            '<td class="num mono val-num">' + s.startBit + '</td>' +
            '<td class="num mono val-num">' + s.bitLen + '</td>' +
            '<td class="mono muted">' + s.endian + ' ' + (s.signed ? 'i' : 'u') + (s.valueType && s.valueType !== 'integer' ? ' ' + s.valueType : '') + '</td>' +
            '<td class="mono val-num">' + s.scale + ' / ' + s.offset + '</td>' +
            '<td class="mono muted">[' + s.min + '..' + s.max + ']</td>' +
            '<td class="mono val-hex">' + esc(s.unit || '-') + '</td>' +
            '<td class="mono muted">' + esc(vals) + '</td>' +
          '</tr>';
        }
        html += '</tbody></table>';
      }
    }
    html += '</div>';
  }
  if (rows.length > 250) html += '<div class="muted" style="margin-top:8px;">Showing first 250 of ' + rows.length + ' messages. Refine the search to narrow results.</div>';
  return html;
}

function renderSignals(q) {
  const rows = [];
  for (const m of DATA.messages) {
    for (const s of m.signals) {
      if (!q || s.name.toLowerCase().includes(q) || m.name.toLowerCase().includes(q) || (s.unit || '').toLowerCase().includes(q)) {
        rows.push({ m, s });
      }
    }
  }
  let html = '<table><thead><tr><th>Message</th><th>Signal</th><th class="num">Start</th><th class="num">Len</th><th>Scale/Offset</th><th>Unit</th><th>Receivers</th></tr></thead><tbody>';
  for (const { m, s } of rows.slice(0, 1000)) {
    html += '<tr>' +
      '<td class="mono sec-name">' + esc(m.name) + '</td>' +
      '<td class="mono copyable" data-copy="' + esc(s.name) + '"><strong>' + esc(s.name) + '</strong>' + (s.comment ? '<div class="muted" style="font-size:10px;white-space:pre-wrap;">' + esc(s.comment) + '</div>' : '') + '</td>' +
      '<td class="num mono val-num">' + s.startBit + '</td>' +
      '<td class="num mono val-num">' + s.bitLen + '</td>' +
      '<td class="mono val-num">' + s.scale + ' / ' + s.offset + '</td>' +
      '<td class="mono val-hex">' + esc(s.unit || '-') + '</td>' +
      '<td class="mono muted">' + esc(s.receivers.join(', ')) + '</td>' +
    '</tr>';
  }
  html += '</tbody></table>';
  if (rows.length > 1000) html += '<div class="muted" style="margin-top:8px;">Showing first 1000 of ' + rows.length + ' signals. Refine the search to narrow results.</div>';
  return html;
}

function muxValueOf(s) {
  if (!s.multiplexer) return null;
  const m = /^m(\\d+)M?$/.exec(s.multiplexer);
  return m ? parseInt(m[1], 10) : null;
}

function renderMux(q) {
  const msgs = DATA.messages.filter(m => m.signals.some(s => s.multiplexer));
  let html = '<div class="muted" style="margin-bottom:8px;">Multiplexed messages: ' + msgs.length +
    '. Muxor signals marked <span class="pill">M</span>; branches grouped by mux value.</div>';
  for (const m of msgs) {
    if (q && !(m.name.toLowerCase().includes(q) || m.signals.some(s => s.name.toLowerCase().includes(q)))) continue;
    const muxors = m.signals.filter(s => s.multiplexer === 'M' || /M$/.test(s.multiplexer || ''));
    const always = m.signals.filter(s => !s.multiplexer);
    const groups = new Map();
    for (const s of m.signals) {
      const v = muxValueOf(s);
      if (v === null) continue;
      if (!groups.has(v)) groups.set(v, []);
      groups.get(v).push(s);
    }
    const keys = Array.from(groups.keys()).sort((a, b) => a - b);
    html += '<div class="card"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">' +
      '<span class="mono sec-name" style="font-size:13px;">' + esc(m.name) + '</span>' +
      '<span class="mono muted">ID ' + '0x' + m.id.toString(16).toUpperCase() + ' &bull; ' + keys.length + ' mux branches</span>' +
      '</div>';
    if (muxors.length) {
      html += '<div style="margin:6px 0;">' + muxors.map(s =>
        '<span class="pill mono" title="Multiplexor">M: ' + esc(s.name) + '</span>').join(' ') + '</div>';
    }
    if (always.length) {
      html += '<div class="muted" style="margin:4px 0;">Always present: ' +
        always.map(s => '<span class="mono">' + esc(s.name) + '</span>').join(', ') + '</div>';
    }
    for (const k of keys) {
      html += '<div style="margin-top:8px;"><span class="pill" style="background:rgba(78,201,176,0.16);color:#4ec9b0;">mux = ' + k + '</span>' +
        '<table style="margin-top:4px;"><tbody>';
      for (const s of groups.get(k)) {
        html += '<tr><td class="mono">' + esc(s.name) + '</td>' +
          '<td class="num mono muted">' + s.startBit + '|' + s.bitLen + '</td>' +
          '<td class="mono muted">' + s.endian + ' ' + (s.signed ? 'i' : 'u') + '</td>' +
          '<td class="mono val-num">' + s.scale + ' / ' + s.offset + '</td>' +
          '<td class="mono val-hex">' + esc(s.unit || '-') + '</td></tr>';
      }
      html += '</tbody></table></div>';
    }
    html += '</div>';
  }
  return html;
}

function renderBusLoad(q) {
  const BITRATE = 500000;
  const OVERHEAD = 47;
  const rows = DATA.messages
    .map(m => {
      const cycle = m.cycleTimeMs || 0;
      const bits = m.dlc * 8 + OVERHEAD;
      const load = cycle > 0 ? bits * (1000 / cycle) / BITRATE * 100 : 0;
      return { m, cycle, bits, load };
    })
    .filter(r => !q || r.m.name.toLowerCase().includes(q) || r.m.sendType?.toLowerCase().includes(q))
    .sort((a, b) => b.load - a.load);
  const total = rows.reduce((a, r) => a + r.load, 0);
  let html = '<div class="card"><div class="card-title">CAN Bus Load @ 500 kbit/s (overhead ' + OVERHEAD + ' bits/frame)</div>' +
    '<div class="mono" style="font-size:15px;font-weight:600;margin:4px 0 8px;">Total: ' + total.toFixed(1) + '% of bus capacity</div>' +
    '<table><thead><tr><th>Message</th><th class="num">ID</th><th class="num">DLC</th><th class="num">Cycle (ms)</th><th>Send Type</th><th class="num">Frame bits</th><th class="num">Load %</th></tr></thead><tbody>';
  for (const r of rows.slice(0, 500)) {
    const idHex = '0x' + r.m.id.toString(16).toUpperCase().padStart(r.m.isExtended ? 8 : 3, '0');
    html += '<tr>' +
      '<td class="mono sec-name">' + esc(r.m.name) + '</td>' +
      '<td class="num mono val-hex copyable" data-copy="' + idHex + '">' + idHex + '</td>' +
      '<td class="num mono val-num">' + r.m.dlc + '</td>' +
      '<td class="num mono val-num">' + (r.cycle || '-') + '</td>' +
      '<td class="mono muted">' + esc(r.m.sendType || '-') + '</td>' +
      '<td class="num mono val-num">' + r.bits + '</td>' +
      '<td class="num mono" style="color:' + (r.load > 5 ? '#f48771' : r.load > 2 ? '#dcdcaa' : '#4ec9b0') + ';">' + r.load.toFixed(2) + '%</td>' +
    '</tr>';
  }
  html += '</tbody></table>' + (rows.length > 500 ? '<div class="muted" style="margin-top:6px;">Showing 500 of ' + rows.length.toLocaleString() + '</div>' : '') + '</div>';
  return html;
}

function renderEcus(q) {
  const ecus = DATA.ecus.filter(e => !q || e.toLowerCase().includes(q));
  return '<div class="card"><div class="mono">' +
    ecus.map(e => '<span class="pill" style="margin:3px;">' + esc(e) + '</span>').join('') +
  '</div></div>';
}

function generateCHeader() {
  const lines = [
    '/* Auto-generated by CanMap from ' + DATA.fileName + ' */',
    '#pragma once',
    '#include <stdint.h>',
    '',
    '#define CAN_ENDIAN_INTEL 1',
    '#define CAN_ENDIAN_MOTOROLA 0',
    '',
  ];
  const cIdent = (s) => String(s).toUpperCase().replace(/[^A-Z0-9_]/g, '_');
  const cComment = (s) => '/* ' + String(s).replace(/\\*\\//g, '* /').replace(/\\s+/g, ' ').trim() + ' */';
  for (const m of DATA.messages) {
    const up = cIdent(m.name);
    const idHex = '0x' + m.id.toString(16).toUpperCase().padStart(m.isExtended ? 8 : 3, '0');
    lines.push('/* Message ' + m.name + ' */');
    lines.push('#define CAN_' + up + '_ID ' + idHex + 'u' + (m.isExtended ? ' /* extended */' : ''));
    lines.push('#define CAN_' + up + '_DLC ' + m.dlc + 'u');
    lines.push('#define CAN_' + up + '_EXTENDED ' + (m.isExtended ? '1' : '0'));
    if (m.comment) lines.push(cComment(m.comment));
    for (const s of m.signals) {
      const sup = cIdent(s.name);
      const p = 'CAN_' + up + '_' + sup;
      lines.push('#define ' + p + '_START ' + s.startBit + 'u');
      lines.push('#define ' + p + '_LEN ' + s.bitLen + 'u');
      lines.push('#define ' + p + '_ENDIAN ' + (s.endian === 'Intel' ? 'CAN_ENDIAN_INTEL' : 'CAN_ENDIAN_MOTOROLA'));
      lines.push('#define ' + p + '_SIGNED ' + (s.signed ? '1' : '0'));
      lines.push('#define ' + p + '_SCALE ' + s.scale);
      lines.push('#define ' + p + '_OFFSET ' + s.offset);
      if (s.unit) lines.push('#define ' + p + '_UNIT "' + String(s.unit).replace(/"/g, '\\"') + '"');
      if (s.values && s.values.length) {
        lines.push('typedef enum {');
        for (const v of s.values) {
          const vn = v.val < 0 ? 'NEG' + (-v.val) : String(v.val);
          lines.push('  ' + p + '_VAL_' + vn + ' = ' + v.val + ', ' + cComment(v.label));
        }
        lines.push('} ' + p + '_Val_t;');
      }
      if (s.comment) lines.push(cComment(s.comment));
    }
    lines.push('');
  }
  return lines.join('\\n');
}

function diagBanner() {
  const d = DATA.diagnostics || [];
  if (!d.length) return '';
  return '<div class="warn-banner"><strong>' + d.length + ' DBC diagnostic(s)</strong><ul>' +
    d.slice(0, 50).map(x => '<li>' + esc(x) + '</li>').join('') +
    (d.length > 50 ? '<li class="muted">... ' + (d.length - 50) + ' more</li>' : '') +
    '</ul></div>';
}

function diffBannerHtml() {
  const d = DATA.baselineDiff;
  if (!d) return '';
  const list = (label, items, color) => items && items.length ? '<span style="color:' + color + ';">' + label + ' ' + items.length + '</span> ' + esc(items.slice(0, 6).join(', ')) + (items.length > 6 ? '…' : '') : '';
  const parts = [
    list('+msg', d.addedMessages, '#6a9955'),
    list('-msg', d.removedMessages, '#f48771'),
    list('~msg', (d.changedMessages || []).map(c => c.name), '#dcdcaa'),
    list('+ecu', d.addedEcus, '#6a9955'),
    list('-ecu', d.removedEcus, '#f48771'),
  ].filter(Boolean);
  const txt = parts.join(' &nbsp;|&nbsp; ');
  return '<div class="warn-banner" style="margin-bottom:8px;"><strong>DBC baseline diff:</strong> ' + (txt || 'No differences vs baseline.') + '</div>';
}

function render() {
  titleEl.textContent = DATA.fileName;
  renderTabs();
  const q = searchEl.value.trim().toLowerCase();
  let html;
  if (activeTab === 'messages') html = renderMessages(q);
  else if (activeTab === 'signals') html = renderSignals(q);
  else if (activeTab === 'mux') html = renderMux(q);
  else if (activeTab === 'busload') html = renderBusLoad(q);
  else html = renderEcus(q);
  contentEl.innerHTML = diagBanner() + diffBannerHtml() + html;
}

tabsEl.addEventListener('click', (e) => {
  const b = e.target.closest('[data-tab]');
  if (b) { activeTab = b.dataset.tab; render(); }
});
contentEl.addEventListener('click', (e) => {
  const tm = e.target.closest('[data-togglemsg]');
  if (tm) {
    const k = tm.dataset.togglemsg;
    if (collapsedMsgs.has(k)) collapsedMsgs.delete(k); else collapsedMsgs.add(k);
    render(); return;
  }
  if (e.target.id === 'expAllBtn') { collapsedMsgs.clear(); render(); return; }
  if (e.target.id === 'colAllBtn') { DATA.messages.forEach(m => collapsedMsgs.add(m.id + ':' + m.name)); render(); return; }
});
document.addEventListener('click', (e) => {
  const cp = e.target.closest('[data-copy]');
  if (cp && cp.dataset.copy) {
    if (vscode) vscode.postMessage({ type: 'copy', text: cp.dataset.copy });
    showToast('Copied ' + cp.dataset.copy);
  }
});
document.getElementById('expHeaderBtn').addEventListener('click', () => {
  if (vscode) vscode.postMessage({ type: 'exportFile', ext: 'h', content: generateCHeader() });
});
document.getElementById('expCsvBtn').addEventListener('click', () => {
  const lines = ['Message,ID,DLC,Signal,StartBit,BitLen,Endian,Scale,Offset,Unit'];
  for (const m of DATA.messages) {
    for (const s of m.signals) lines.push([JSON.stringify(m.name), '0x' + m.id.toString(16), m.dlc, JSON.stringify(s.name), s.startBit, s.bitLen, s.endian, s.scale, s.offset, JSON.stringify(s.unit)].join(','));
  }
  if (vscode) vscode.postMessage({ type: 'exportFile', ext: 'csv', content: lines.join('\\n') });
});

function canCodecHtml(m) {
  if (!m.signals.length) return '';
  return '<div class="can-codec" data-mname="' + esc(m.name) + '">' +
    '<input class="can-pay" type="text" placeholder="CAN payload hex">' +
    '<button class="can-dec" type="button">Decode</button>' +
    '<button class="can-enc" type="button">Encode</button>' +
    '<div class="can-out"></div></div>';
}
function canBitGet(bytes, pos) { return (bytes[pos >> 3] >> (pos & 7)) & 1; }
function canBitsGet(bytes, positions) { let v = 0; for (let i = 0; i < positions.length; i++) v |= canBitGet(bytes, positions[i]) << i; return v >>> 0; }
function canParseHex(s) { let h = String(s || '').replace(/[^0-9a-fA-F]/g, ''); if (h.length % 2) h += '0'; const o = []; for (let i = 0; i < h.length; i += 2) o.push(parseInt(h.substr(i, 2), 16)); return o; }
function canDecode(panel) {
  const sigs = msgSigCache[panel.dataset.mname] || [];
  const bytes = canParseHex(panel.querySelector('.can-pay').value);
  panel.querySelector('.can-out').innerHTML = sigs.map(s => {
    const pos = signalBitPositions(s);
    const raw = canBitsGet(bytes, pos);
    let val = raw;
    if (s.signed) {
      const signBit = s.bitLen >= 31 ? (raw >>> 31) & 1 : (raw & (1 << (s.bitLen - 1))) !== 0 ? 1 : 0;
      if (signBit) val = raw - Math.pow(2, s.bitLen);
    }
    const scale = s.scale === 0 ? 0 : (s.scale || 1);
    const phys = val * scale + (s.offset || 0);
    return '<span class="can-sv"><span class="muted">' + esc(s.name) + '</span><input class="can-svin" data-o="' + pos.join(',') + '" data-z="' + s.bitLen + '" data-signed="' + (s.signed ? 1 : 0) + '" data-scale="' + scale + '" data-off="' + (s.offset || 0) + '" value="' + phys + '"></span>';
  }).join('');
}
function canEncode(panel) {
  const sigs = msgSigCache[panel.dataset.mname] || [];
  const bytes = new Array(64).fill(0);
  for (const inp of panel.querySelectorAll('.can-svin')) {
    const pos = inp.dataset.o.split(',').map(Number);
    const scale = parseFloat(inp.dataset.scale);
    const sc = Number.isFinite(scale) && scale !== 0 ? scale : 1;
    const off = parseFloat(inp.dataset.off) || 0;
    const physVal = parseFloat(inp.value);
    let raw = Math.round(((Number.isFinite(physVal) ? physVal : 0) - off) / sc);
    raw = raw >>> 0;
    for (let i = 0; i < pos.length; i++) {
      const p = pos[i]; if (p >= bytes.length * 8) break;
      if ((raw >>> i) & 1) bytes[p >> 3] |= (1 << (p & 7)); else bytes[p >> 3] &= ~(1 << (p & 7));
    }
  }
  let used = 0;
  for (const s of sigs) for (const p of signalBitPositions(s)) if (p + 1 > used) used = p + 1;
  const nbytes = Math.min(64, Math.max(1, Math.ceil(used / 8)));
  panel.querySelector('.can-pay').value = bytes.slice(0, nbytes).map(b => b.toString(16).padStart(2, '0')).join(' ').toUpperCase();
}
document.addEventListener('click', (e) => {
  const d = e.target.closest('.can-dec'); const n = e.target.closest('.can-enc');
  if (d) { const p = d.closest('.can-codec'); if (p) canDecode(p); }
  if (n) { const p = n.closest('.can-codec'); if (p) canEncode(p); }
});
document.getElementById('openRawBtn').addEventListener('click', () => { if (vscode) vscode.postMessage({ type: 'openRaw' }); });
searchEl.addEventListener('input', render);
window.addEventListener('message', (e) => {
  if (e.data && e.data.type === 'update' && e.data.payload) { DATA = e.data.payload; render(); }
});
render();
</script>
</body>
</html>`;
}
