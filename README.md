# 商品图换背景 · Product BG Studio

本地运行的电商商品图处理工作台：**AI 抠图 → 换底色 / 渐变 → 改尺寸 → 批量自动导出**，并提供 LeaferJS 自由排版与 three.js 3D 影棚。所有图片与模型均在本机处理，不上传任何服务器。

> 提供两种形态：**零门槛纯网页版**（单文件 HTML，打开即用）与 **macOS Electron 桌面版**（本地模型缓存、原生文件能力、可打包 `.app` / `.dmg`）。

## 界面预览

**单张精修 · 2D 平面**：AI 抠图后换底色、设尺寸与边缘微调，右侧参数实时生效。

![单张精修 2D 平面](screenshots/2d-editor.jpg)

**自由排版（LeaferJS）**：载入抠好的商品图后自由拖拽、缩放、旋转，叠加可编辑卖点文案与 Logo 并一键导出。

![自由排版（LeaferJS）](screenshots/layout-editor.jpg)

**3D 影棚**：渐变背景、立体厚度与按商品轮廓生成的真实阴影，可拖拽旋转视角。

![3D 影棚](screenshots/3d-studio.jpg)

**批量处理**：上传后自动依次抠图，任务列表展示缩略图、耗时与状态，并支持筛选、重试与打包导出。

![批量处理视图](screenshots/batch-processing.jpg)

## 功能特性

### 智能抠图
- **AI 智能抠图**：基于 Transformers.js + `studioludens/birefnet-lite-512` ONNX 模型，支持 WebGPU / WASM 后端，适合复杂背景商品图。
- **纯色快抠**：不下载模型，从四角取样背景色并用边缘连通算法移除同色区域，白底 / 纯色底商品图秒出结果。
- **模型源可选**：自动（Hugging Face → hf-mirror）、hf-mirror 镜像、Hugging Face 原站；加载失败时提供可视化诊断与一键改用纯色快抠。

### 批量自动处理（独立「批量处理」视图）
- 一次拖入多张图片，**自动逐张依次抠图**，无需逐张点击；处理中继续拖入新图会自动接上队列。
- 批量任务列表：结果缩略图、状态徽章（待处理 / 抠图中 / 已完成 + 耗时 / 失败）、总进度条与统计。
- 支持状态筛选、暂停 / 继续、全部重抠、仅重试失败项、单卡重抠 / 精修 / 下载 / 移除。
- 一键打包导出 ZIP（无第三方依赖的纯前端 ZIP 生成），导出前自动补跑未完成的图片。

### 背景、尺寸与精细微调
- 纯色（16 色色板 + 自定义取色）、透明背景、渐变背景（16 款网络热门渐变预设 + 双色与角度自定义）。
- 常见电商尺寸预设与主图 / 详情页自定义宽高，支持适配方式、缩放、留白与 XY 偏移。
- 边缘微调：阈值、收缩 / 扩张、羽化、去白边 / 去色溢、投影、手动保留 / 擦除画笔、按住看原图。
- 导出 PNG（支持透明）/ JPG / WebP 与压缩质量控制。

### 自由排版（LeaferJS）
- 基于 `leafer-editor` 的画布编辑器，进入时自动载入当前抠好的商品图。
- 支持自由拖拽、缩放、旋转，叠加 Logo / 贴纸 / 其它商品图与可双击编辑的卖点文案，调整不透明度、角度、字号与颜色，按设定尺寸高清导出。

### 3D 影棚（three.js）
- 完整棚拍场景：无缝影棚、PMREM 环境光、四种布光预设（柔光棚拍 / 侧光质感 / 暖调电商 / 冷调科技）、四种展台与四种底座材质（哑光 / 缎面 / 亚克力 / 金属）、按商品 Alpha 生成的真实轮廓阴影、自动构图与拖拽旋转视角。
- **商品照片模式**：多层 Alpha 轮廓堆叠出与商品轮廓一致的立体厚度，避免「矩形立牌」穿帮。
- **GLB 3D 模型模式**：导入 `.glb` / `.gltf` 后自动归一化尺寸并置于展台，支持 360° 旋转与 PBR 材质光影。

## 下载安装（macOS · Apple Silicon）

已提供打包好的桌面应用，前往 [GitHub Releases 最新版](https://github.com/scailyang/product-bg-studio-desktop/releases/latest) 下载：

| 安装包 | 安装方式 |
| --- | --- |
| [Product-BG-Studio-1.0.0-arm64.dmg](https://github.com/scailyang/product-bg-studio-desktop/releases/download/v1.0.0/Product-BG-Studio-1.0.0-arm64.dmg) | 推荐：双击打开，将「商品图换背景」拖入「应用程序」 |
| [Product-BG-Studio-1.0.0-arm64-mac.zip](https://github.com/scailyang/product-bg-studio-desktop/releases/download/v1.0.0/Product-BG-Studio-1.0.0-arm64-mac.zip) | 解压后将「商品图换背景」拖入「应用程序」 |

- 适用 macOS Apple Silicon（M1 / M2 / M3 / M4），安装包约 220MB。
- 未配置 Apple 开发者签名，首次打开若提示「无法验证开发者」，按住 Control 键点击图标 →「打开」即可。
- 运行库与 ONNX Runtime WASM 已随包附带；首次使用「AI 智能抠图」需联网下载约 94MB 模型权重，之后离线可用，「纯色快抠」无需下载模型。
- 不想安装桌面版？可直接用下方的纯网页版。

## 快速开始

### 方式一：纯网页版（推荐，零安装）

macOS 双击根目录的 `启动商品图换背景.command`，它会启动本地服务 `http://127.0.0.1:8765` 并自动打开浏览器；关闭终端窗口即停止服务。

也可以直接在浏览器打开 `product-bg-studio.html`，或使用任意静态服务器：

```bash
python3 -m http.server 8765 --bind 127.0.0.1
# 浏览器访问 http://127.0.0.1:8765/product-bg-studio.html
```

> 说明：在受限沙箱 iframe（如 WorkBuddy 内置预览）中，浏览器会禁用 Cache Storage，导致每次打开都需重新下载模型。用上面的本地启动脚本即可正常缓存模型。

### 方式二：macOS 桌面版（Electron）

需要 Node.js ≥ 22.12：

```bash
cd product-bg-studio-desktop
npm install
npm start
```

打包成 `.app` / `.dmg` / `.zip`：

```bash
npm run dist:mac
# 产物在 product-bg-studio-desktop/dist/
```

桌面版额外提供：运行库与 ONNX Runtime WASM 随应用打包（只需联网下载一次模型权重）、模型缓存在 `~/Library/Application Support/商品图换背景/Cache/`、原生菜单（打开图片 / 导入文件夹 / 清除或打开模型缓存）、拖拽图片或文件夹到 `.app` 图标导入、导出到指定文件夹。已配置国内 npm 镜像（`.npmrc`）以加速 Electron 下载。

## 技术栈

| 层次 | 技术 |
| --- | --- |
| AI 推理 | `@huggingface/transformers` 4.3.2、ONNX Runtime Web（WebGPU / WASM）、BiRefNet_lite-512 |
| 2D 合成 | Canvas 2D、Alpha Matte 后处理、无依赖 ZIP 打包 |
| 自由排版 | `leafer-editor` 2.3.5 |
| 3D 影棚 | `three` 0.187.0、GLTFLoader、PMREM |
| 桌面端 | Electron 45.8.2、electron-builder 26.18.0、Node.js 回环 HTTP 服务 + IPC |

## 目录结构

```text
.
├── README.md                       # 本文件
├── 启动商品图换背景.command          # macOS 双击启动本地网页版
├── screenshots/                    # README 界面截图
├── product-bg-studio.html          # 纯网页版单文件应用（引擎已内联）
├── stage3d.js                      # three.js 3D 影棚模块源码
├── layout.js                       # LeaferJS 自由排版模块源码
└── product-bg-studio-desktop/      # Electron macOS 桌面版工程
    ├── package.json
    ├── main.js                     # 主进程：本地资源服务、菜单、IPC
    ├── preload.js                  # contextBridge 暴露 window.desktop
    ├── README.md                   # 桌面版详细说明
    └── renderer/
        ├── index.html              # 桌面版渲染页（引擎已内联）
        ├── stage3d.js
        └── layout.js
```

## 模型与隐私

- 默认模型为 `studioludens/birefnet-lite-512` fp16，约 94MB，首次使用下载一次后缓存在本地；网页版用浏览器 Cache Storage，桌面版用 `~/Library/Application Support/商品图换背景/Cache/`。
- 图片读取、抠图、合成与导出全部在浏览器 / 本机完成；仅在首次下载模型权重和加载前端 CDN 运行库时访问网络。桌面版运行库已本地化，断网可继续使用。

## 已知限制

- 3D 影棚的「商品照片模式」是基于单张 2D 商品图与立体影棚的合成效果，无法凭空生成未拍摄的产品侧面；需要真正 360° 旋转请导入 GLB 模型，电商主图建议使用 2D 平面模式。
- 无 WebGPU 的旧设备会回退到 WASM 后端，首次抠图速度较慢。
- 未配置 Apple 开发者签名时，首次打开打包的 `.app` 需按住 Control 点击「打开」放行。
- 模型训练集 DIS5K 对商用有限制，正式商用前请自行确认合规，或替换为 RMBG 等允许商用的模型。

## 许可证

Apache-2.0（见 [LICENSE](./LICENSE)）
