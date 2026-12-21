const { app, BrowserWindow, ipcMain, dialog, Menu, session, shell } = require('electron');
const http = require('http');
const fs = require('fs');
const path = require('path');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml'
};
const IMG_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp', '.bmp', '.gif', '.avif']);

let mainWindow = null;
let server = null;
let serverPort = 0;
let pendingFiles = [];

function appRoot() {
  return app.isPackaged ? app.getAppPath() : __dirname;
}

function leaferEntry(pkgDir) {
  const pkgJson = path.join(pkgDir, 'package.json');
  if (!fs.existsSync(pkgJson)) return null;
  try {
    const meta = JSON.parse(fs.readFileSync(pkgJson, 'utf8'));
    let entry = meta.exports && meta.exports.import;
    if (entry && typeof entry === 'object') entry = entry.default;
    if (!entry || typeof entry !== 'string') entry = meta.module || meta.main;
    if (!entry || typeof entry !== 'string') return null;
    const rel = entry.replace(/^\.\//, '').replace(/^\/+/, '');
    if (!/\.(m?js)$/.test(rel)) return null;
    return fs.existsSync(path.join(pkgDir, rel)) ? rel : null;
  } catch (e) {
    return null;
  }
}

function leaferImportMap(vendorRoot) {
  const imports = {
    'three': '/vendor/three.module.js',
    'three/addons/': '/vendor/three-addons/'
  };
  const addPkg = (pkgName, pkgDir) => {
    const rel = leaferEntry(pkgDir);
    if (rel) imports[pkgName] = '/vendor/leafer/' + pkgName + '/' + rel;
  };
  for (const scope of ['@leafer', '@leafer-ui', '@leafer-in', '@leafer-editor']) {
    const scopeDir = path.join(vendorRoot, scope);
    if (!fs.existsSync(scopeDir)) continue;
    for (const name of fs.readdirSync(scopeDir)) {
      const pkgDir = path.join(scopeDir, name);
      if (fs.statSync(pkgDir).isDirectory()) addPkg(scope + '/' + name, pkgDir);
    }
  }
  for (const name of fs.readdirSync(vendorRoot)) {
    if (!name.startsWith('leafer')) continue;
    const pkgDir = path.join(vendorRoot, name);
    if (fs.statSync(pkgDir).isDirectory()) addPkg(name, pkgDir);
  }
  return '<script type="importmap">\n' + JSON.stringify({ imports }) + '\n</script>';
}

function startLocalServer() {
  const rendererRoot = path.join(appRoot(), 'renderer');
  const vendorRoot = path.join(appRoot(), 'node_modules');
  server = http.createServer((req, res) => {
    let urlPath;
    try { urlPath = decodeURIComponent((req.url || '/').split('?')[0]); }
    catch (e) { res.writeHead(400); res.end('Bad request'); return; }

    let filePath;
    if (urlPath.startsWith('/vendor/leafer/')) {
      const rest = urlPath.slice('/vendor/leafer/'.length);
      const pkg = rest.split('/')[0];
      if (!/^(@leafer(-ui|-in|-editor)?\/[\w-]+|leafer[\w-]*)$/.test(pkg)) {
        res.writeHead(403); res.end('Forbidden'); return;
      }
      const sub = rest.slice(pkg.length).replace(/^\/+/, '');
      filePath = path.join(vendorRoot, pkg, sub);
      const allowed = path.join(vendorRoot, pkg);
      if (!filePath.startsWith(allowed)) { res.writeHead(403); res.end('Forbidden'); return; }
    } else if (urlPath.startsWith('/vendor/ort/')) {
      const name = path.basename(urlPath);
      filePath = path.join(vendorRoot, 'onnxruntime-web', 'dist', name);
    } else if (urlPath === '/vendor/transformers.min.js' || urlPath === '/vendor/transformers.web.js') {
      filePath = path.join(vendorRoot, '@huggingface', 'transformers', 'dist', 'transformers.min.js');
    } else if (urlPath === '/vendor/three.module.js' || urlPath === '/vendor/three.core.js') {
      filePath = path.join(vendorRoot, 'three', 'build', path.basename(urlPath));
    } else if (urlPath.startsWith('/vendor/three-addons/')) {
      const sub = urlPath.slice('/vendor/three-addons/'.length);
      filePath = path.join(vendorRoot, 'three', 'examples', 'jsm', sub);
      if (!filePath.startsWith(path.join(vendorRoot, 'three', 'examples', 'jsm'))) {
        res.writeHead(403); res.end('Forbidden'); return;
      }
    } else {
      const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
      filePath = path.join(rendererRoot, rel);
      if (!filePath.startsWith(rendererRoot)) { res.writeHead(403); res.end('Forbidden'); return; }
    }

    fs.readFile(filePath, (err, data) => {
      if (err) { res.writeHead(404); res.end('Not found'); return; }
      let out = data;
      if (urlPath === '/' || urlPath === '/index.html') {
        out = Buffer.from(
          data.toString('utf8').replace(
            /<script type="importmap">[\s\S]*?<\/script>/,
            leaferImportMap(vendorRoot)
          ),
          'utf8'
        );
      }
      res.writeHead(200, {
        'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
        'Cache-Control': 'no-cache'
      });
      res.end(out);
    });
  });
  return new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => {
      serverPort = server.address().port;
      resolve(serverPort);
    });
  });
}

function safeFileName(name) {
  return String(name).replace(/[\\/:*?"<>|]/g, '_').replace(/^\.+/, '_').slice(0, 180) || 'image.png';
}

function uniquePath(dir, name) {
  let target = path.join(dir, name);
  if (!fs.existsSync(target)) return target;
  const ext = path.extname(name);
  const base = name.slice(0, name.length - ext.length);
  let i = 2;
  while (fs.existsSync(target)) {
    target = path.join(dir, base + '_' + i + ext);
    i++;
  }
  return target;
}

function sendFilesToRenderer(filePaths) {
  if (!mainWindow || !mainWindow.webContents) return;
  mainWindow.webContents.send('desktop:open-files', filePaths);
}

function buildMenu() {
  const template = [
    ...(process.platform === 'darwin' ? [{
      label: app.name,
      submenu: [
        { role: 'about' },
        { type: 'separator' },
        { role: 'services' },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit' }
      ]
    }] : []),
    {
      label: '文件',
      submenu: [
        {
          label: '打开图片…',
          accelerator: 'CmdOrCtrl+O',
          click: async () => {
            const r = await dialog.showOpenDialog(mainWindow, {
              properties: ['openFile', 'multiSelections'],
              filters: [{ name: '图片', extensions: ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif', 'avif'] }]
            });
            if (!r.canceled) sendFilesToRenderer(r.filePaths);
          }
        },
        {
          label: '导入整个文件夹…',
          accelerator: 'CmdOrCtrl+Shift+O',
          click: async () => {
            const r = await dialog.showOpenDialog(mainWindow, { properties: ['openDirectory'] });
            if (!r.canceled) sendFilesToRenderer(r.filePaths);
          }
        },
        { type: 'separator' },
        { role: 'close' }
      ]
    },
    {
      label: '编辑',
      submenu: [
        { role: 'undo' }, { role: 'redo' }, { type: 'separator' },
        { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }
      ]
    },
    {
      label: '视图',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' }
      ]
    },
    {
      label: '模型',
      submenu: [
        {
          label: '清除已缓存的 AI 模型…',
          click: async () => {
            const r = await dialog.showMessageBox(mainWindow, {
              type: 'question',
              buttons: ['取消', '清除并重启'],
              defaultId: 1,
              cancelId: 0,
              message: '清除已下载的 AI 模型缓存？',
              detail: '下次使用 AI 抠图时将重新下载约 94MB 模型。此操作只清理模型缓存，不影响你的图片。'
            });
            if (r.response === 1) {
              await session.defaultSession.clearStorageData({ storages: ['cachestorage'] });
              mainWindow.reload();
            }
          }
        },
        {
          label: '打开模型缓存目录',
          click: () => shell.openPath(path.join(app.getPath('userData'), 'Cache'))
        }
      ]
    },
    { role: 'window', submenu: [{ role: 'minimize' }, { role: 'zoom' }, { role: 'front' }] },
    { role: 'help', submenu: [{ role: 'about' }] }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function registerIpc() {
  ipcMain.handle('desktop:info', () => ({
    version: app.getVersion(),
    cacheDir: path.join(app.getPath('userData'), 'Cache'),
    isPackaged: app.isPackaged
  }));

  ipcMain.handle('desktop:is-directory', async (_, target) => {
    try { return fs.statSync(target).isDirectory(); } catch (e) { return false; }
  });

  ipcMain.handle('desktop:list-folder-images', async (_, folder) => {
    const entries = fs.readdirSync(folder, { withFileTypes: true });
    return entries
      .filter(e => e.isFile() && IMG_EXT.has(path.extname(e.name).toLowerCase()))
      .map(e => ({ name: e.name, path: path.join(folder, e.name) }))
      .sort((a, b) => a.name.localeCompare(b.name, 'zh', { numeric: true }));
  });

  ipcMain.handle('desktop:read-image', async (_, filePath) => {
    const ext = path.extname(filePath).toLowerCase();
    const data = fs.readFileSync(filePath);
    const mime = MIME[ext] || 'image/png';
    return { name: path.basename(filePath), dataUrl: 'data:' + mime + ';base64,' + data.toString('base64') };
  });

  ipcMain.handle('desktop:choose-export-dir', async () => {
    const r = await dialog.showOpenDialog(mainWindow, {
      title: '选择导出文件夹',
      properties: ['openDirectory', 'createDirectory']
    });
    return r.canceled ? null : r.filePaths[0];
  });

  ipcMain.handle('desktop:save-files', async (_, { dir, files }) => {
    if (!dir || !Array.isArray(files)) return 0;
    for (const f of files) {
      const target = uniquePath(dir, safeFileName(f.name));
      fs.writeFileSync(target, Buffer.from(f.data));
    }
    shell.showItemInFolder(path.join(dir, safeFileName(files[0].name)));
    return files.length;
  });

  ipcMain.handle('desktop:open-cache-dir', async () => {
    await shell.openPath(path.join(app.getPath('userData'), 'Cache'));
  });
}

async function createWindow() {
  buildMenu();
  registerIpc();
  await startLocalServer();
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1080,
    minHeight: 700,
    title: '商品图换背景',
    backgroundColor: '#f6f7f9',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true
    }
  });
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    if (pendingFiles.length) {
      sendFilesToRenderer(pendingFiles);
      pendingFiles = [];
    }
  });
  mainWindow.on('closed', () => { mainWindow = null; });
  await mainWindow.loadURL('http://127.0.0.1:' + serverPort + '/index.html');
}

app.whenReady().then(createWindow);

app.on('open-file', (event, filePath) => {
  event.preventDefault();
  if (mainWindow) sendFilesToRenderer([filePath]);
  else pendingFiles.push(filePath);
});

app.on('window-all-closed', () => {
  if (server) server.close();
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (!mainWindow) createWindow();
});
