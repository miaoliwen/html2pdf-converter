const dropZone = document.getElementById('drop-zone');
const fileList = document.getElementById('file-list');
const historyList = document.getElementById('history-list');
const historyCount = document.getElementById('history-count');
const clearHistoryBtn = document.getElementById('clear-history');
const status = document.getElementById('status');

const statusCache = new Map();
const conversionHistory = [];
let rafId = null;

function raf(callback) {
  if (rafId) cancelAnimationFrame(rafId);
  rafId = requestAnimationFrame(() => {
    callback();
    rafId = null;
  });
}

dropZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  e.stopPropagation();
  dropZone.classList.add('drag-over');
});

dropZone.addEventListener('dragleave', (e) => {
  e.preventDefault();
  e.stopPropagation();
  dropZone.classList.remove('drag-over');
});

dropZone.addEventListener('drop', async (e) => {
  e.preventDefault();
  e.stopPropagation();
  dropZone.classList.remove('drag-over');

  const files = e.dataTransfer.files;
  if (files.length === 0) return;

  const filePaths = Array.from(files).map(f => f.path);
  convertFiles(filePaths);
});

clearHistoryBtn.addEventListener('click', () => {
  conversionHistory.length = 0;
  renderHistory();
});

async function convertFiles(filePaths) {
  const supportedFiles = filePaths.filter(p => /\.(html?|png|jpe?g|gif|bmp|webp)$/i.test(p));

  if (supportedFiles.length === 0) {
    setStatus('请拖入 HTML 或图片文件 (PNG/JPG/GIF/BMP/WebP)', 'error');
    return;
  }

  const fragment = document.createDocumentFragment();
  const items = [];

  for (const filePath of supportedFiles) {
    const fileName = filePath.split(/[/\\]/).pop();
    const item = createFileItem(fileName, 'pending');
    items.push({ item, filePath, fileName });
    fragment.appendChild(item);
  }

  fileList.appendChild(fragment);

  for (const { item, filePath, fileName } of items) {
    updateFileStatusImmediate(item, 'converting');
    setStatus(`正在转换: ${fileName}`);

    try {
      const results = await window.electronAPI.convertFiles([filePath]);

      if (results[0]?.success) {
        updateFileStatusImmediate(item, 'success', results[0].pdfPath);
        setStatus('转换完成，点击 "打开文件夹" 查看', 'success');
        addHistoryRecord(fileName, results[0].pdfPath);
      } else {
        updateFileStatusImmediate(item, 'error', results[0]?.error || '转换失败');
        setStatus(results[0]?.error || '转换失败', 'error');
      }
    } catch (err) {
      updateFileStatusImmediate(item, 'error', err.message);
      setStatus(`错误: ${err.message}`, 'error');
    }
  }
}

function addHistoryRecord(sourceName, pdfPath) {
  const record = {
    id: Date.now(),
    sourceName,
    pdfPath,
    time: new Date().toLocaleString('zh-CN')
  };
  conversionHistory.unshift(record);
  renderHistory();
}

function deleteHistoryRecord(id) {
  const index = conversionHistory.findIndex(r => r.id === id);
  if (index !== -1) {
    conversionHistory.splice(index, 1);
    renderHistory();
  }
}

function renderHistory() {
  historyCount.textContent = conversionHistory.length;
  
  if (conversionHistory.length === 0) {
    historyList.innerHTML = '<div class="history-empty">暂无转换记录</div>';
    return;
  }

  const fragment = document.createDocumentFragment();
  
  for (const record of conversionHistory) {
    const item = document.createElement('div');
    item.className = 'history-item';
    item.innerHTML = `
      <div class="history-info">
        <span class="history-name" title="${record.sourceName}">${record.sourceName}</span>
        <span class="history-time">${record.time}</span>
      </div>
      <div class="history-actions">
        <button class="history-open-btn" title="打开文件所在位置">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
            <line x1="12" y1="11" x2="12" y2="17"></line>
            <polyline points="9 14 12 11 15 14"></polyline>
          </svg>
        </button>
        <button class="history-delete-btn" title="删除记录">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>
      </div>
    `;
    
    item.querySelector('.history-open-btn').addEventListener('click', () => {
      window.electronAPI.openFolder(record.pdfPath);
    });
    
    item.querySelector('.history-delete-btn').addEventListener('click', () => {
      item.classList.add('removing');
      setTimeout(() => deleteHistoryRecord(record.id), 200);
    });
    
    fragment.appendChild(item);
  }
  
  historyList.innerHTML = '';
  historyList.appendChild(fragment);
}

function createFileItem(fileName, statusType, extra = '') {
  const item = document.createElement('div');
  item.className = 'file-item';
  
  if (statusType === 'success') {
    item.innerHTML = `
      <span class="file-name" title="${fileName}">${fileName}</span>
      <div class="file-actions">
        <span class="file-status status-${statusType}">${getStatusText(statusType, extra)}</span>
        <button class="open-folder-btn" title="打开文件所在位置">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
            <line x1="12" y1="11" x2="12" y2="17"></line>
            <polyline points="9 14 12 11 15 14"></polyline>
          </svg>
          打开
        </button>
      </div>
    `;
    item.querySelector('.open-folder-btn').addEventListener('click', () => {
      window.electronAPI.openFolder(extra);
    });
  } else {
    item.innerHTML = `
      <span class="file-name" title="${fileName}">${fileName}</span>
      <span class="file-status status-${statusType}">${getStatusText(statusType, extra)}</span>
    `;
  }

  return item;
}

function updateFileStatusImmediate(item, statusType, extra = '') {
  const statusEl = item.querySelector('.file-status');
  
  if (statusType === 'success' && !statusCache.has(item)) {
    statusCache.set(item, true);
    
    const actionsDiv = document.createElement('div');
    actionsDiv.className = 'file-actions';
    actionsDiv.innerHTML = `
      <span class="file-status status-${statusType}">${getStatusText(statusType, extra)}</span>
      <button class="open-folder-btn" title="打开文件所在位置">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
          <line x1="12" y1="11" x2="12" y2="17"></line>
          <polyline points="9 14 12 11 15 14"></polyline>
        </svg>
        打开
      </button>
    `;
    
    statusEl.parentElement.replaceWith(actionsDiv);
    
    actionsDiv.querySelector('.open-folder-btn').addEventListener('click', () => {
      window.electronAPI.openFolder(extra);
    });
  } else {
    statusEl.className = `file-status status-${statusType}`;
    statusEl.textContent = getStatusText(statusType, extra);
  }
}

function getStatusText(type, extra) {
  switch (type) {
    case 'pending': return '等待中';
    case 'converting': return '转换中...';
    case 'success': return '✓ 成功';
    case 'error': return extra || '失败';
    default: return '';
  }
}

function setStatus(text, type = 'normal') {
  raf(() => {
    status.textContent = text;
    status.className = 'status';
    if (type === 'error') {
      status.style.color = '#f87171';
    } else if (type === 'success') {
      status.style.color = '#22c55e';
    } else {
      status.style.color = '';
    }
  });
}

window.electronAPI.onConversionStart((filename) => {
  setStatus(`正在转换: ${filename}`);
});

renderHistory();