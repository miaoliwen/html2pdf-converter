const { app, BrowserWindow, ipcMain, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const iconv = require('iconv-lite');
const jschardet = require('jschardet');

// 中文菜单模板
const menuTemplate = [
  {
    label: '文件(&F)',
    submenu: [
      { label: '退出', role: 'quit' }
    ]
  },
  {
    label: '编辑(&E)',
    submenu: [
      { label: '撤销', role: 'undo' },
      { label: '恢复', role: 'redo' },
      { type: 'separator' },
      { label: '剪切', role: 'cut' },
      { label: '复制', role: 'copy' },
      { label: '粘贴', role: 'paste' },
      { label: '删除', role: 'delete' },
      { type: 'separator' },
      { label: '全选', role: 'selectAll' }
    ]
  },
  {
    label: '视图(&V)',
    submenu: [
      { label: '实际大小', role: 'resetZoom' },
      { label: '放大', role: 'zoomIn' },
      { label: '缩小', role: 'zoomOut' },
      { type: 'separator' },
      { label: '全屏', role: 'togglefullscreen' }
    ]
  },
  {
    label: '窗口(&W)',
    submenu: [
      { label: '最小化', role: 'minimize' },
      { label: '关闭', role: 'close' }
    ]
  },
  {
    label: '帮助(&H)',
    submenu: [
      { label: '关于', click: () => { shell.openExternal('https://github.com'); } }
    ]
  }
];

let mainWindow = null;
let isConverting = false;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 600,
    height: 500,
    minWidth: 400,
    minHeight: 400,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    },
    backgroundColor: '#1a1a2e',
    title: 'HTML2PDF Converter',
    icon: path.join(__dirname, 'icon.ico')
  });

  mainWindow.loadFile(path.join(__dirname, 'index.html'));

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  // 设置中文菜单
  const menu = Menu.buildFromTemplate(menuTemplate);
  Menu.setApplicationMenu(menu);

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// 检测文件编码
function detectEncoding(buffer) {
  const result = jschardet.detect(buffer);
  if (result.confidence > 0.7) {
    return result.encoding;
  }
  // 尝试检测BOM
  if (buffer[0] === 0xEF && buffer[1] === 0xBB && buffer[2] === 0xBF) {
    return 'UTF-8';
  }
  if (buffer[0] === 0xFF && buffer[1] === 0xFE) {
    return 'UTF-16LE';
  }
  if (buffer[0] === 0xFE && buffer[1] === 0xFF) {
    return 'UTF-16BE';
  }
  // 默认返回UTF-8
  return 'UTF-8';
}

// 读取HTML文件并处理编码
function readHtmlFile(filePath) {
  const buffer = fs.readFileSync(filePath);
  const encoding = detectEncoding(buffer);
  console.log('检测到的编码:', encoding);

  try {
    const content = iconv.decode(buffer, encoding);
    return { content, encoding };
  } catch (err) {
    console.error('解码失败，尝试UTF-8:', err);
    return { content: buffer.toString('utf-8'), encoding: 'UTF-8' };
  }
}

// 使用 Electron 的 printToPDF 转换 HTML 为 PDF
async function convertHtmlToPdf(htmlPath, htmlContent) {
  const pdfPath = htmlPath.replace(/\.html?$/i, '') + '.pdf';

  return new Promise((resolve, reject) => {
    const pdfWindow = new BrowserWindow({
      width: 1200,
      height: 800,
      show: false,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true
      }
    });

    // 禁用 CSP 以允许加载资源
    pdfWindow.webContents.session.webRequest.onHeadersReceived((details, callback) => {
      callback({
        responseHeaders: {
          ...details.responseHeaders,
          'Content-Security-Policy': ["default-src * 'unsafe-inline' 'unsafe-eval'; img-src * data:;"]
        }
      });
    });

    pdfWindow.webContents.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(htmlContent)}`)
      .then(() => {
        // 等待页面加载完成
        setTimeout(async () => {
          try {
            const data = await pdfWindow.webContents.printToPDF({
              pageSize: 'A4',
              printBackground: true,
              margins: {
                top: 0.5,
                bottom: 0.5,
                left: 0.5,
                right: 0.5
              }
            });

            fs.writeFileSync(pdfPath, data);
            pdfWindow.close();
            resolve({ success: true, pdfPath });
          } catch (err) {
            pdfWindow.close();
            reject(err);
          }
        }, 1000);
      })
      .catch(err => {
        pdfWindow.close();
        reject(err);
      });
  });
}

// 转换图片为 PDF
async function convertImageToPdf(imagePath) {
  const ext = path.extname(imagePath).toLowerCase();
  const pdfPath = imagePath.replace(new RegExp(`\\${ext}$`, 'i'), '.pdf');

  // 读取图片并转为 base64
  const imageBuffer = fs.readFileSync(imagePath);
  const base64Image = imageBuffer.toString('base64');
  const mimeType = ext === '.png' ? 'image/png' : 
                   ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' :
                   ext === '.gif' ? 'image/gif' :
                   ext === '.bmp' ? 'image/bmp' :
                   ext === '.webp' ? 'image/webp' : 'image/png';

  // 创建包含图片的HTML
  const htmlContent = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    * { margin: 0; padding: 0; }
    body { 
      display: flex; 
      justify-content: center; 
      align-items: center; 
      min-height: 100vh;
      background: white;
    }
    img { 
      max-width: 100%; 
      max-height: 100vh;
      object-fit: contain;
    }
  </style>
</head>
<body>
  <img src="data:${mimeType};base64,${base64Image}" />
</body>
</html>`;

  return new Promise((resolve, reject) => {
    const pdfWindow = new BrowserWindow({
      width: 1200,
      height: 800,
      show: false,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true
      }
    });

    pdfWindow.webContents.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(htmlContent)}`)
      .then(() => {
        setTimeout(async () => {
          try {
            const data = await pdfWindow.webContents.printToPDF({
              pageSize: 'A4',
              printBackground: true,
              margins: {
                top: 0.25,
                bottom: 0.25,
                left: 0.25,
                right: 0.25
              }
            });

            fs.writeFileSync(pdfPath, data);
            pdfWindow.close();
            resolve({ success: true, pdfPath });
          } catch (err) {
            pdfWindow.close();
            reject(err);
          }
        }, 500);
      })
      .catch(err => {
        pdfWindow.close();
        reject(err);
      });
  });
}

// 处理拖入的文件
async function handleFiles(filePaths) {
  if (isConverting) {
    return [{ success: false, error: '正在转换中，请稍候...' }];
  }

  const results = [];
  const htmlFiles = filePaths.filter(p => /\.html?$/i.test(p));
  const imageFiles = filePaths.filter(p => /\.(png|jpe?g|gif|bmp|webp)$/i.test(p));

  if (htmlFiles.length === 0 && imageFiles.length === 0) {
    return [{ success: false, error: '请拖入 HTML 或图片文件 (PNG/JPG/GIF/BMP/WebP)' }];
  }

  // 处理 HTML 文件
  for (const htmlPath of htmlFiles) {
    try {
      isConverting = true;
      mainWindow?.webContents.send('conversion-start', path.basename(htmlPath));

      const { content } = readHtmlFile(htmlPath);
      const result = await convertHtmlToPdf(htmlPath, content);

      results.push({ success: true, file: path.basename(htmlPath), pdfPath: result.pdfPath });
    } catch (err) {
      console.error('转换失败:', err);
      results.push({ success: false, file: path.basename(htmlPath), error: err.message });
    } finally {
      isConverting = false;
    }
  }

  // 处理图片文件
  for (const imagePath of imageFiles) {
    try {
      isConverting = true;
      mainWindow?.webContents.send('conversion-start', path.basename(imagePath));

      const result = await convertImageToPdf(imagePath);

      results.push({ success: true, file: path.basename(imagePath), pdfPath: result.pdfPath });
    } catch (err) {
      console.error('转换失败:', err);
      results.push({ success: false, file: path.basename(imagePath), error: err.message });
    } finally {
      isConverting = false;
    }
  }

  return results;
}

// 打开文件夹
function openFolder(filePath) {
  shell.showItemInFolder(filePath);
}

// IPC处理
ipcMain.handle('convert-files', async (event, filePaths) => {
  return await handleFiles(filePaths);
});

ipcMain.handle('open-folder', async (event, filePath) => {
  openFolder(filePath);
  return true;
});