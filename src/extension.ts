import * as path from 'path';
import * as vscode from 'vscode';
import { parseDbc } from './parser';
import { getDbcWebviewContent } from './webview';

class DbcSymbolProvider implements vscode.DocumentSymbolProvider {
  public provideDocumentSymbols(document: vscode.TextDocument): vscode.DocumentSymbol[] {
    const symbols: vscode.DocumentSymbol[] = [];
    let curMsg: vscode.DocumentSymbol | null = null;
    for (let i = 0; i < document.lineCount; i++) {
      const line = document.lineAt(i).text;
      const bo = /^BO_\s+(\d+)\s+([A-Za-z_][A-Za-z0-9_]*)/.exec(line);
      if (bo) {
        const r = document.lineAt(i).range;
        curMsg = new vscode.DocumentSymbol(bo[2], `0x${parseInt(bo[1], 10).toString(16)}`, vscode.SymbolKind.Struct, r, r);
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

class DbcViewProvider implements vscode.CustomReadonlyEditorProvider {
  public static readonly viewType = 'canmap.dbcView';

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
        const parsed = parseDbc(Buffer.from(raw).toString('utf8'));
        if (!initialized) {
          initialized = true;
          webviewPanel.webview.html = getDbcWebviewContent(parsed, baseName);
        } else {
          void webviewPanel.webview.postMessage({ type: 'update', payload: { fileName: baseName, ...parsed } });
        }
      } catch (err) {
        initialized = false;
        webviewPanel.webview.html = `<!DOCTYPE html><body style="font-family:sans-serif;padding:16px;color:#f48771">Failed to parse DBC: ${String(err)}</body>`;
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
    vscode.window.registerCustomEditorProvider(DbcViewProvider.viewType, new DbcViewProvider(), { webviewOptions: { retainContextWhenHidden: true } }),
    vscode.commands.registerCommand('canmap.openAnalyzer', async (uri?: vscode.Uri) => {
      const target = uri ?? vscode.window.activeTextEditor?.document.uri;
      if (target) await vscode.commands.executeCommand('vscode.openWith', target, DbcViewProvider.viewType);
    })
  );
}

export function deactivate(): void {}
