const { app, BrowserWindow, dialog, ipcMain, shell } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');

let mainWindow;
let scanCancelled = false;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200, height: 780, minWidth: 920, minHeight: 620,
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    backgroundColor: '#0b1020',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false }
  });
  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

ipcMain.handle('pick-folder', async () => {
  const result = await dialog.showOpenDialog(mainWindow, { properties: ['openDirectory', 'createDirectory'] });
  return result.canceled ? null : result.filePaths[0];
});
ipcMain.handle('system-root', () => path.parse(app.getPath('home')).root);
ipcMain.handle('cancel-scan', () => { scanCancelled = true; });
ipcMain.handle('open-permissions', async () => {
  if (process.platform === 'darwin') {
    // Opens System Settings > Privacy & Security. macOS may ignore the final pane hint on older releases.
    await shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_AllFiles');
  }
});
ipcMain.handle('scan-folder', async (_event, rootPath) => {
  scanCancelled = false;
  let visited = 0, inaccessible = 0;
  // A complete disk can contain tens of millions of entries. Keep an accurate
  // aggregate for every entry, but retain only a bounded, useful tree for UI.
  const maxVisibleDepth = 4;
  const maxChildrenPerFolder = 120;

  function keepLargest(items, node) {
    if (items.length < maxChildrenPerFolder) { items.push(node); return; }
    let smallestIndex = 0;
    for (let index = 1; index < items.length; index++) {
      if (items[index].size < items[smallestIndex].size) smallestIndex = index;
    }
    if (node.size > items[smallestIndex].size) items[smallestIndex] = node;
  }

  async function walk(target, depth = 0) {
    if (scanCancelled) throw new Error('SCAN_CANCELLED');
    let stat;
    try { stat = await fs.lstat(target); } catch { inaccessible++; return null; }
    if (stat.isSymbolicLink()) return null;
    visited++;
    if (visited % 5000 === 0) mainWindow?.webContents.send('scan-progress', visited);
    const name = path.basename(target) || target;
    if (!stat.isDirectory()) {
      const node = depth <= maxVisibleDepth
        ? { id: target, name, path: target, directory: false, size: stat.size, files: 1, children: [] }
        : null;
      return { node, size: stat.size, files: 1 };
    }
    let directory;
    try { directory = await fs.opendir(target); } catch {
      inaccessible++;
      const node = depth <= maxVisibleDepth
        ? { id: target, name, path: target, directory: true, size: 0, files: 0, children: [] }
        : null;
      return { node, size: 0, files: 0 };
    }
    const children = [];
    let size = 0, files = 0;
    for await (const entry of directory) {
      const child = await walk(path.join(target, entry.name), depth + 1);
      if (!child) continue;
      size += child.size;
      files += child.files;
      if (depth < maxVisibleDepth && child.node) keepLargest(children, child.node);
    }
    children.sort((a, b) => b.size - a.size);
    const node = depth <= maxVisibleDepth
      ? { id: target, name, path: target, directory: true, size, files, children }
      : null;
    return { node, size, files };
  }
  try {
    const result = await walk(rootPath);
    mainWindow?.webContents.send('scan-progress', visited);
    if (!result?.node) {
      return { error: { code: 'ROOT_UNREADABLE', message: 'O macOS não permitiu abrir a pasta escolhida.' }, inaccessible };
    }
    return { root: result.node, inaccessible, visited };
  } catch (error) {
    if (error.message === 'SCAN_CANCELLED') return { cancelled: true };
    console.error('[Diskora] Scan failed:', error);
    return { error: { code: error.code || 'SCAN_FAILED', message: error.message || 'Erro desconhecido.' }, inaccessible };
  }
});
