const { app, BrowserWindow, ipcMain, Tray, Menu, nativeImage, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const https = require('https');
const { spawn } = require('child_process');
const mysql = require('mysql2/promise');

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';

let mainWindow = null;
let tray = null;
let isQuitting = false;
let mysqldProc = null;
let phpProc = null;
let activePort = 3307;
let activePhpPort = 8080;
let pool = null;

function getMariaDbPath() {
  const bundled = path.join(process.resourcesPath || __dirname, 'mariadb', 'bin', 'mysqld.exe');
  if (fs.existsSync(bundled)) return bundled;
  const localDev = path.join(__dirname, 'mariadb', 'bin', 'mysqld.exe');
  if (fs.existsSync(localDev)) return localDev;
  const xamppFallback = 'd:\\xamp\\mysql\\bin\\mysqld.exe';
  if (fs.existsSync(xamppFallback)) return xamppFallback;
  return null;
}

function getDataDir() {
  const dir = path.join(app.getPath('userData'), 'mydb-data');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1320,
    height: 840,
    frame: false,
    icon: path.join(__dirname, 'mydb.png'),
    backgroundColor: '#08090c',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  mainWindow.on('close', (e) => {
    if (!isQuitting && mysqldProc) {
      e.preventDefault();
      mainWindow.hide();
    }
  });
}

function updateTrayMenu() {
  if (!tray) return;
  const running = Boolean(mysqldProc);
  tray.setToolTip(running ? `MyDB Server — Running (:${activePort})` : 'MyDB Server — Stopped');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Open App', click: () => { mainWindow?.show(); mainWindow?.focus(); } },
    { type: 'separator' },
    { label: 'Start Server', enabled: !running, click: () => startServerInternal(activePort) },
    { label: 'Stop Server', enabled: running, click: () => stopServerInternal() },
    { type: 'separator' },
    { label: 'Exit', click: async () => { isQuitting = true; await stopServerInternal(); app.quit(); } },
  ]));
}

function createTray() {
  const icon = nativeImage.createFromPath(path.join(__dirname, 'mydb.png')).resize({ width: 16, height: 16 });
  tray = new Tray(icon);
  tray.on('double-click', () => { mainWindow?.show(); mainWindow?.focus(); });
  updateTrayMenu();
}

ipcMain.on('win:min', () => mainWindow?.minimize());
ipcMain.on('win:max', () => (mainWindow?.isMaximized() ? mainWindow.unmaximize() : mainWindow?.maximize()));
ipcMain.on('win:close', () => mainWindow?.close());

app.whenReady().then(() => {
  createWindow();
  createTray();
});
app.on('window-all-closed', () => {
  if (!mysqldProc && process.platform !== 'darwin') app.quit();
});

async function startServerInternal(port = 3307) {
  try {
    activePort = Number(port) || 3307;
    const bin = getMariaDbPath();
    if (!bin) {
      return { ok: false, error: 'mysqld.exe not found. Place portable MariaDB in ./mariadb/bin/mysqld.exe' };
    }
    const dataDir = getDataDir();
    const mysqlSysDir = path.join(dataDir, 'mysql');
    const bundledSysDir = path.join(path.dirname(path.dirname(bin)), 'data', 'mysql');
    const srcSysDir = fs.existsSync(bundledSysDir) ? bundledSysDir : 'd:\\xamp\\mysql\\data\\mysql';
    if (!fs.existsSync(mysqlSysDir) && fs.existsSync(srcSysDir)) {
      fs.cpSync(srcSysDir, mysqlSysDir, { recursive: true });
    }
    let stderrLog = '';
    if (!mysqldProc) {
      mysqldProc = spawn(bin, [`--port=${activePort}`, `--datadir=${dataDir}`, '--skip-grant-tables', '--console'], { windowsHide: true });
      mysqldProc.stderr.on('data', (d) => { stderrLog += d.toString(); });
      mysqldProc.on('exit', () => { mysqldProc = null; updateTrayMenu(); });
      updateTrayMenu();
    }
    for (let i = 0; i < 10; i++) {
      await new Promise((r) => setTimeout(r, 500));
      try {
        if (pool) await pool.end().catch(() => {});
        pool = mysql.createPool({ host: '127.0.0.1', port: activePort, user: 'root', password: '', waitForConnections: true, connectionLimit: 5 });
        await pool.query('SELECT 1');
        updateTrayMenu();
        return { ok: true, port: activePort };
      } catch {}
    }
    return { ok: false, error: stderrLog || `Timed out connecting to 127.0.0.1:${activePort}` };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

async function stopServerInternal() {
  if (pool) { await pool.end().catch(() => {}); pool = null; }
  if (mysqldProc) { mysqldProc.kill(); mysqldProc = null; }
  updateTrayMenu();
  return { ok: true };
}

function getPhpPath() {
  const bundled = path.join(process.resourcesPath || __dirname, 'php', 'php.exe');
  if (fs.existsSync(bundled)) return bundled;
  const localDev = path.join(__dirname, 'php', 'php.exe');
  if (fs.existsSync(localDev)) return localDev;
  const xamppFallback = 'd:\\xamp\\php\\php.exe';
  if (fs.existsSync(xamppFallback)) return xamppFallback;
  return null;
}

function getHtdocsDir() {
  const baseDir = app.isPackaged ? path.dirname(process.execPath) : __dirname;
  const dir = path.join(baseDir, 'htdocs');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.php'), `<?php\necho "<h1>Welcome to MyDB Standalone PHP + MySQL Server!</h1>";\nphpinfo();\n`);
  }
  return dir;
}

ipcMain.handle('php:start', async (_e, port = 8080) => {
  try {
    activePhpPort = Number(port) || 8080;
    const bin = getPhpPath();
    if (!bin) return { ok: false, error: 'php.exe not found in ./php/php.exe' };
    const htdocs = getHtdocsDir();
    if (!phpProc) {
      const extDir = path.join(path.dirname(bin), 'ext');
      const routerPath = path.join(app.getPath('userData'), 'mydb-router.php');
      fs.writeFileSync(routerPath, `<?php
$uri = urldecode(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH));
$full = rtrim($_SERVER['DOCUMENT_ROOT'], '/\\\\') . $uri;
if (is_file($full)) return false;
if (is_dir($full)) {
  if (is_file($full . '/index.php') || is_file($full . '/index.html')) return false;
  echo "<h2>Index of " . htmlspecialchars($uri) . "</h2><ul>";
  foreach (scandir($full) as $f) {
    if ($f === '.') continue;
    $href = rtrim($uri, '/') . '/' . rawurlencode($f);
    echo "<li><a href='$href'>" . htmlspecialchars($f) . "</a></li>";
  }
  echo "</ul>";
  return true;
}
return false;
`);
      phpProc = spawn(bin, ['-S', `127.0.0.1:${activePhpPort}`, '-t', htdocs, '-d', `extension_dir=${extDir}`, '-d', 'extension=mysqli', '-d', 'extension=pdo_mysql', routerPath], { windowsHide: true });
      phpProc.on('exit', () => { phpProc = null; });
    }
    return { ok: true, port: activePhpPort, htdocs };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('php:stop', async () => {
  if (phpProc) { phpProc.kill(); phpProc = null; }
  return { ok: true };
});

ipcMain.handle('php:openHtdocs', async () => {
  const dir = getHtdocsDir();
  await shell.openPath(dir);
  return { ok: true, dir };
});

ipcMain.handle('php:listProjects', async () => {
  const dir = getHtdocsDir();
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);
});

ipcMain.handle('php:openUrl', async (_e, url) => {
  await shell.openExternal(url);
  return { ok: true };
});

ipcMain.handle('server:start', async (_e, port = 3307) => startServerInternal(port));
ipcMain.handle('server:stop', async () => stopServerInternal());

ipcMain.handle('db:list', async () => {
  const [rows] = await pool.query('SHOW DATABASES');
  return rows.map((r) => Object.values(r)[0]);
});

ipcMain.handle('db:create', async (_e, name) => {
  await pool.query(`CREATE DATABASE \`${name.replace(/`/g, '')}\``);
  return { ok: true };
});

ipcMain.handle('db:drop', async (_e, name) => {
  await pool.query(`DROP DATABASE \`${name.replace(/`/g, '')}\``);
  return { ok: true };
});

ipcMain.handle('table:list', async (_e, db) => {
  const [rows] = await pool.query(`SHOW TABLES FROM \`${db.replace(/`/g, '')}\``);
  return rows.map((r) => Object.values(r)[0]);
});

ipcMain.handle('table:drop', async (_e, db, table) => {
  await pool.query(`DROP TABLE \`${db.replace(/`/g, '')}\`.\`${table.replace(/`/g, '')}\``);
  return { ok: true };
});

ipcMain.handle('table:data', async (_e, db, table) => {
  const sDb = db.replace(/`/g, '');
  const sTbl = table.replace(/`/g, '');
  const [rows] = await pool.query(`SELECT * FROM \`${sDb}\`.\`${sTbl}\` LIMIT 250`);
  const [cols] = await pool.query(`DESCRIBE \`${sDb}\`.\`${sTbl}\``);
  return { rows, cols };
});

ipcMain.handle('sql:run', async (_e, db, sql) => {
  const conn = await pool.getConnection();
  try {
    if (db) await conn.query(`USE \`${db.replace(/`/g, '')}\``);
    const [res] = await conn.query(sql);
    return { rows: Array.isArray(res) ? res : [{ affectedRows: res.affectedRows, insertId: res.insertId }] };
  } finally {
    conn.release();
  }
});

ipcMain.handle('ai:ask', async (_e, prompt, context) => {
  let schemaInfo = context || '';
  if (pool) {
    try {
      const [dbs] = await pool.query('SHOW DATABASES');
      schemaInfo += `\nAvailable Databases: ${dbs.map((r) => Object.values(r)[0]).join(', ')}`;
    } catch {}
  }

  const aiRes = await new Promise((resolve) => {
    const sysPrompt = `You are MyDB AI, an expert MariaDB/MySQL assistant.
${schemaInfo}
User request (may be in any language): "${prompt}"
If the user wants to create a database, create a table, insert data, select/find data, or analyze a database/table, generate valid MariaDB SQL.
Return ONLY raw JSON (no markdown): {"explanation":"clear helpful answer","sql":"SQL statement(s) or empty string"}`;
    const payload = JSON.stringify({ contents: [{ parts: [{ text: sysPrompt }] }] });
    const req = https.request(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite-preview:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`,
      { method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } },
      (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => {
          try {
            const p = JSON.parse(data);
            if (p.error) return resolve({ explanation: p.error.message, sql: '' });
            const txt = (p?.candidates?.[0]?.content?.parts?.[0]?.text || '').replace(/```json|```/g, '').trim();
            try { resolve(JSON.parse(txt)); } catch { resolve({ explanation: txt, sql: '' }); }
          } catch (e) { resolve({ explanation: e.message, sql: '' }); }
        });
      }
    );
    req.on('error', (e) => resolve({ explanation: e.message, sql: '' }));
    req.write(payload);
    req.end();
  });

  if (aiRes.sql && pool) {
    const conn = await pool.getConnection();
    try {
      const dbMatch = String(context || '').match(/Database:\s*([^,]+)/i);
      const dbName = dbMatch && dbMatch[1].trim();
      if (dbName) await conn.query(`USE \`${dbName.replace(/`/g, '')}\``).catch(() => {});
      const stmts = aiRes.sql.split(';').map((s) => s.trim()).filter(Boolean);
      let lastRows = [];
      for (const s of stmts) {
        const [r] = await conn.query(s);
        if (Array.isArray(r)) lastRows = r;
      }
      aiRes.rows = lastRows;
    } catch (err) {
      aiRes.execError = err.message;
    } finally {
      conn.release();
    }
  }
  return aiRes;
});
