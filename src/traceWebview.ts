import { DecodedFrame } from './trace';

export function getTraceWebviewContent(traceName: string, dbcName: string,
                                       frames: DecodedFrame[], limit = 500): string {
  const esc = (s: string) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const rows = frames.slice(0, limit).map((f) => {
    const idHex = f.id.toString(16).toUpperCase().padStart(f.isExtended ? 8 : 3, '0');
    const pay = f.data.map((b) => b.toString(16).padStart(2, '0')).join(' ');
    const sigs = f.signals.map((s) =>
      `<span class="sig"><b>${esc(s.name)}</b> ${esc(s.display)}${s.unit ? ' ' + esc(s.unit) : ''}</span>`).join('');
    const cls = f.message ? '' : 'nomatch';
    return `<tr class="${cls}"><td class="mono">${esc(f.timestamp || '')}</td>` +
      `<td>${esc(f.channel || '')}</td><td class="mono">${idHex}${f.isExtended ? 'x' : ''}</td>` +
      `<td>${esc(f.message || '—')}</td><td class="mono pay">${pay}</td>` +
      `<td class="sigs">${sigs || '<span class="muted">no matching DBC message</span>'}</td></tr>`;
  }).join('\n');

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>
body{font-family:var(--vscode-font-family);color:var(--vscode-foreground);background:var(--vscode-editor-background);margin:0;padding:12px;font-size:12px}
h1{font-size:15px;margin:0 0 4px}
.sub{color:var(--vscode-descriptionForeground);margin-bottom:10px}
table{border-collapse:collapse;width:100%}
th,td{border-bottom:1px solid var(--vscode-panel-border);padding:4px 8px;text-align:left;vertical-align:top}
th{position:sticky;top:0;background:var(--vscode-editor-background);color:var(--vscode-descriptionForeground);font-weight:600}
.mono{font-family:var(--vscode-editor-font-family,monospace)}
.pay{white-space:pre}
.sigs{max-width:520px}
.sig{display:inline-block;margin:1px 6px 1px 0;padding:1px 6px;border-radius:8px;background:var(--vscode-badge-background);color:var(--vscode-badge-foreground)}
.nomatch td{opacity:.55}
.muted{color:var(--vscode-descriptionForeground)}
.warn{color:var(--vscode-charts-orange,#cca700);margin:6px 0}
</style></head><body>
<h1>Trace decode: ${esc(traceName)}</h1>
<div class="sub">DBC: ${esc(dbcName)} &bull; ${frames.length} frames${frames.length > limit ? ' (showing first ' + limit + ')' : ''}</div>
${frames.length > limit ? '<div class="warn">Truncated at ' + limit + ' frames.</div>' : ''}
<table><thead><tr><th>Time</th><th>Ch</th><th>ID</th><th>Message</th><th>Payload</th><th>Signals</th></tr></thead>
<tbody>${rows}</tbody></table>
</body></html>`;
}
