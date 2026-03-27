# HTML2PDF Converter

一个简洁高效的 HTML 和图片转 PDF 桌面应用，基于 Electron 构建。

## 功能特性

- 支持 HTML 文件转 PDF（自动检测编码：UTF-8、GBK、GB2312、Big5）
- 支持图片转 PDF（PNG、JPG、JPEG、GIF、BMP、WebP）
- 拖拽文件即可转换，操作简单
- 转换记录历史，方便查看
- 一键打开文件所在位置
- 深色主题界面

## 安装

### 下载

从 [Releases](https://github.com/miaoliwen/html2pdf-converter/releases) 页面下载最新版本的 exe 文件。

### 从源码运行

```bash
# 克隆仓库
git clone https://github.com/miaoliwen/html2pdf-converter.git

# 进入项目目录
cd html2pdf-converter

# 安装依赖
npm install

# 运行
npm start
```

## 打包

```bash
# 打包为 Windows 可执行文件
npx electron-packager . HTML2PDF-Converter --platform=win32 --arch=x64 --out=dist --asar --icon=src/icon.ico
```

## 使用方法

1. 启动应用
2. 将 HTML 或图片文件拖入窗口
3. 等待转换完成
4. 点击「打开」按钮查看生成的 PDF 文件

## 技术栈

- Electron
- Node.js
- iconv-lite（编码转换）
- jschardet（编码检测）

## 许可证

MIT
