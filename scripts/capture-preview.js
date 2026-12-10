const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

app.whenReady().then(async () => {
  const window = new BrowserWindow({ width: 1600, height: 960, show: false, webPreferences: { sandbox: false } });
  await window.loadFile(path.join(__dirname, '..', 'docs', 'preview.html'));
  const image = await window.webContents.capturePage({ x: 0, y: 0, width: 1600, height: 960 });
  const output = path.join(__dirname, '..', 'docs', 'images', 'product-preview.png');
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, image.toPNG());
  app.quit();
});
