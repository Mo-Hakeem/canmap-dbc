import * as path from 'path';
import * as vscode from 'vscode';
import { diffDbc, parseDbc } from './parser';
import { decodeFrames, parseTrace } from './trace';
import { getDbcWebviewContent } from './webview';
import { getTraceWebviewContent } from './traceWebview';

class DbcSymbolProvider implements vscode.DocumentSymbolProvider {
  public provideDocumentSymbols(document: vscode.TextDocument): vscode.DocumentSymbol[] {
    const symbols: vscode.DocumentSymbol[] = [];
    let curMsg: vscode.DocumentSymbol | null = null;
    for (let i = 0; i < document.lineCount; i++) {
      const line = document.lineAt(i).text;
      const bo = /^BO_\s+(-?\d+)\s+([A-Za-z_][A-Za-z0-9_]*)/.exec(line);
      if (bo) {
        const r = document.lineAt(i).range;
        const rawId = parseInt(bo[1], 10);
        const isExt = (rawId & 0x80000000) !== 0;
        const id = isExt ? (rawId & 0x1fffffff) >>> 0 : rawId;
        const detail = '0x' + id.toString(16).toUpperCase().padStart(isExt ? 8 : 3, '0') + (isExt ? ' (Ext)' : '');
        curMsg = new vscode.DocumentSymbol(bo[2], detail, vscode.SymbolKind.Struct, r, r);
        symbols.push(curMsg);
        continue;
      }
      const sg = /^\s+SG_\s+([A-Za-z_][A-Za-z0-9_]*)/.exec(line);
      if (sg && curMsg) {
        const r = document.lineAt(i).range;
        curMsg.children.push(new vscode.DocumentSymbol(sg[1], '', vscode.SymbolKind.Field, r, r));
      }
    }
    return symbols;
  }
}

class DbcHoverProvider implements vscode.HoverProvider {
  public provideHover(document: vscode.TextDocument, position: vscode.Position): vscode.Hover | undefined {
    const line = document.lineAt(position.line).text;
    const trimmed = line.trim();
    const md = new vscode.MarkdownString();

    const bo = /^BO_\s+(-?\d+)\s+([A-Za-z_][A-Za-z0-9_]*)\s*:\s*(\d+)\s+(\S+)/.exec(trimmed);
    if (bo) {
      const rawId = parseInt(bo[1], 10);
      const isExt = (rawId & 0x80000000) !== 0;
      const id = isExt ? (rawId & 0x1fffffff) >>> 0 : rawId;
      const idHex = '0x' + id.toString(16).toUpperCase().padStart(isExt ? 8 : 3, '0');
      md.appendMarkdown(`**Message** \`${bo[2]}\`\n\n- ID: \`${idHex}\`${isExt ? ' (extended)' : ''}\n- DLC: ${bo[3]} bytes\n- Transmitter: \`${bo[4]}\`\n`);
      return new vscode.Hover(md);
    }

    const sg = /^\s*SG_\s+([A-Za-z_][A-Za-z0-9_]*)\s*(?:(M|m\d+M?)\s+)?:\s*(\d+)\|(\d+)@([01])([+-])\s*\(([^,]+),([^)]+)\)\s*\[([^|]*)\|([^\]]*)\]\s*"([^"]*)"\s*(.*)$/.exec(line);
    if (sg) {
      let msgName = '';
      let msgIdHex = '';
      for (let i = position.line; i >= 0; i--) {
        const l = document.lineAt(i).text.trim();
        const m = /^BO_\s+(-?\d+)\s+([A-Za-z_][A-Za-z0-9_]*)\s*:/.exec(l);
        if (m) {
          const rawId = parseInt(m[1], 10);
          const isExt = (rawId & 0x80000000) !== 0;
          const id = isExt ? (rawId & 0x1fffffff) >>> 0 : rawId;
          msgIdHex = '0x' + id.toString(16).toUpperCase().padStart(isExt ? 8 : 3, '0');
          msgName = m[2];
          break;
        }
      }
      md.appendMarkdown(`**Signal** \`${sg[1]}\` in \`${msgName || '?'}\` (${msgIdHex})\n\n`);
      md.appendMarkdown(`- Start bit: ${sg[3]} | Length: ${sg[4]}\n`);
      md.appendMarkdown(`- Byte order: ${sg[5] === '0' ? 'Motorola (big-endian)' : 'Intel (little-endian)'} | ${sg[6] === '-' ? 'signed' : 'unsigned'}\n`);
      md.appendMarkdown(`- Factor: ${sg[7]} | Offset: ${sg[8]}\n`);
      md.appendMarkdown(`- Range: [${sg[9]} | ${sg[10]}]${sg[11] ? ` | Unit: ${sg[11]}` : ''}\n`);
      const receivers = sg[12].split(',').map((s) => s.trim()).filter(Boolean);
      if (receivers.length) md.appendMarkdown(`- Receivers: ${receivers.map((r) => '`' + r + '`').join(', ')}\n`);
      if (sg[2]) md.appendMarkdown(`- Multiplexer: \`${sg[2]}\`\n`);
      return new vscode.Hover(md);
    }

    const val = /^VAL_\s+(-?\d+)\s+([A-Za-z_][A-Za-z0-9_]*)\s+(.+?)\s*;/.exec(trimmed);
    if (val) {
      const entries: string[] = [];
      const re = /(-?\d+)\s+"((?:[^"\\]|\\.)*)"/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(val[3])) !== null) entries.push(`${m[1]} = ${m[2]}`);
      md.appendMarkdown(`**Value table** for \`${val[2]}\` (message id ${val[1]})\n\n` +
        entries.slice(0, 20).map((e) => '`' + e + '`').join('<br>') +
        (entries.length > 20 ? `<br>… ${entries.length - 20} more` : ''));
      return new vscode.Hover(md);
    }

    const cm = /^CM_\s+(BO_|SG_)\s+(-?\d+)(?:\s+([A-Za-z_][A-Za-z0-9_]*))?\s+"((?:[^"\\]|\\.)*)"/.exec(trimmed);
    if (cm) {
      const kind = cm[1] === 'BO_' ? 'Message' : 'Signal';
      const name = cm[3] ? `\`${cm[3]}\`` : `id ${cm[2]}`;
      md.appendMarkdown(`**Comment** (${kind} ${name})\n\n${cm[4].replace(/\\"/g, '"')}`);
      return new vscode.Hover(md);
    }

    return undefined;
  }
}

class DbcViewProvider implements vscode.CustomReadonlyEditorProvider {
  public static readonly viewType = 'canmap.dbcView';

  constructor(private context: vscode.ExtensionContext) {}

  private async computeBaselineDiff(parsed: ReturnType<typeof parseDbc>) {
    const bp = this.context.workspaceState.get<string>('canmap.baselineDbc');
    if (!bp) return undefined;
    try {
      const raw = await vscode.workspace.fs.readFile(vscode.Uri.file(bp));
      return diffDbc(parsed, parseDbc(Buffer.from(raw).toString('utf8')));
    } catch {
      return undefined;
    }
  }

  public openCustomDocument(uri: vscode.Uri): vscode.CustomDocument {
    return { uri, dispose: () => {} };
  }

  public async resolveCustomEditor(document: vscode.CustomDocument, webviewPanel: vscode.WebviewPanel): Promise<void> {
    webviewPanel.webview.options = { enableScripts: true };
    const fsPath = document.uri.fsPath;
    const baseName = path.basename(fsPath) || fsPath;
    webviewPanel.title = `${baseName} (dbc)`;

    let initialized = false;
    const load = async () => {
      try {
        const raw = await vscode.workspace.fs.readFile(document.uri);
        let text = Buffer.from(raw).toString('utf8');
        if (text.includes('�')) {
          try { text = new TextDecoder('windows-1252').decode(raw); } catch { /* keep utf8 */ }
        }
        const parsed = parseDbc(text);
        const baselineDiff = await this.computeBaselineDiff(parsed);
        if (!initialized) {
          initialized = true;
          webviewPanel.webview.html = getDbcWebviewContent(parsed, baseName, baselineDiff);
        } else {
          void webviewPanel.webview.postMessage({ type: 'update', payload: { fileName: baseName, ...parsed, baselineDiff } });
        }
      } catch (err) {
        initialized = false;
        webviewPanel.webview.html = `<!DOCTYPE html><body style="font-family:sans-serif;padding:16px;color:#f48771">Failed to parse DBC: ${String(err).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</body>`;
      }
    };
    await load();

    const msgSub = webviewPanel.webview.onDidReceiveMessage(async (msg) => {
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'openRaw') {
        await vscode.commands.executeCommand('vscode.openWith', document.uri, 'default');
      } else if (msg.type === 'copy' && typeof msg.text === 'string') {
        await vscode.env.clipboard.writeText(msg.text);
      } else if (msg.type === 'exportFile' && typeof msg.content === 'string') {
        const ext = msg.ext === 'h' ? 'h' : 'csv';
        const target = await vscode.window.showSaveDialog({ defaultUri: vscode.Uri.file(fsPath + '.' + ext), filters: { [ext.toUpperCase()]: [ext] } });
        if (target) {
          await vscode.workspace.fs.writeFile(target, Buffer.from(msg.content, 'utf8'));
          void vscode.window.showInformationMessage(`Exported ${target.fsPath}`);
        }
      }
    });

    let timer: ReturnType<typeof setTimeout> | undefined;
    const scheduleLoad = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => { void load(); }, 250);
    };
    const watcher = vscode.workspace.createFileSystemWatcher(new vscode.RelativePattern(vscode.Uri.file(path.dirname(fsPath)), baseName));
    watcher.onDidChange(scheduleLoad);
    watcher.onDidCreate(scheduleLoad);
    webviewPanel.onDidDispose(() => { if (timer) clearTimeout(timer); watcher.dispose(); msgSub.dispose(); });
  }
}

export function activate(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.languages.registerDocumentSymbolProvider({ language: 'dbc' }, new DbcSymbolProvider()),
    vscode.languages.registerHoverProvider({ language: 'dbc' }, new DbcHoverProvider()),
    vscode.window.registerCustomEditorProvider(DbcViewProvider.viewType, new DbcViewProvider(context), { webviewOptions: { retainContextWhenHidden: true } }),
    vscode.commands.registerCommand('canmap.openAnalyzer', async (uri?: vscode.Uri) => {
      const target = uri ?? vscode.window.activeTextEditor?.document.uri;
      if (target) await vscode.commands.executeCommand('vscode.openWith', target, DbcViewProvider.viewType);
    }),
    vscode.commands.registerCommand('canmap.setBaseline', async () => {
      const uris = await vscode.window.showOpenDialog({ canSelectMany: false, filters: { 'DBC files': ['dbc'] } });
      if (uris && uris[0]) {
        await context.workspaceState.update('canmap.baselineDbc', uris[0].fsPath);
        vscode.window.showInformationMessage('CanMap baseline set: ' + uris[0].fsPath);
      }
    }),
    vscode.commands.registerCommand('canmap.clearBaseline', async () => {
      await context.workspaceState.update('canmap.baselineDbc', undefined);
      vscode.window.showInformationMessage('CanMap baseline cleared.');
    }),
    vscode.commands.registerCommand('canmap.decodeTrace', async () => {
      const traceUris = await vscode.window.showOpenDialog({
        canSelectMany: false,
        filters: { 'CAN traces': ['log', 'txt', 'asc', 'csv', 'blf'], 'All files': ['*'] },
        title: 'Select CAN trace file (candump / Vector ASC / CSV)',
      });
      if (!traceUris || !traceUris[0]) return;
      const dbcUris = await vscode.window.showOpenDialog({
        canSelectMany: false,
        filters: { 'DBC files': ['dbc'] },
        title: 'Select DBC file for decoding',
      });
      if (!dbcUris || !dbcUris[0]) return;
      try {
        const traceRaw = await vscode.workspace.fs.readFile(traceUris[0]);
        const dbcRaw = await vscode.workspace.fs.readFile(dbcUris[0]);
        let dbcText = Buffer.from(dbcRaw).toString('utf8');
        if (dbcText.includes('�')) {
          try { dbcText = new TextDecoder('windows-1252').decode(dbcRaw); } catch { /* keep */ }
        }
        const { frames, format } = parseTrace(Buffer.from(traceRaw).toString('utf8'));
        if (!frames.length) {
          vscode.window.showWarningMessage('No CAN frames recognized in ' + traceUris[0].fsPath);
          return;
        }
        const decoded = decodeFrames(parseDbc(dbcText), frames);
        const panel = vscode.window.createWebviewPanel(
          'canmap.traceView', 'Trace: ' + path.basename(traceUris[0].fsPath),
          vscode.ViewColumn.Beside, { enableScripts: false });
        panel.webview.html = getTraceWebviewContent(
          path.basename(traceUris[0].fsPath) + ' (' + format + ')',
          path.basename(dbcUris[0].fsPath), decoded);
      } catch (err) {
        vscode.window.showErrorMessage('Trace decode failed: ' + String(err));
      }
    })
  );
}

export function deactivate(): void {}
