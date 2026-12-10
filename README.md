# TG Cloud Drive (TG 聚合云盘) · v0.5.3

[Download v0.5.3](https://github.com/wangsen2020/tg-cloud-storage/releases/tag/v0.5.3) · [Privacy policy](./PRIVACY.md)

[English](#english) | [中文](#中文)

---

## 中文

**把 Telegram 变成你的免费无限私人云盘，只需一个浏览器插件。**  
无需命令行、无需 Docker 自建服务器，装完即可在 Chrome / Edge 中一键嗅探并转存网页上的高清图片、视频与 PDF/文档，配合高颜值网盘管理后台与自动分片传输引擎，零服务器成本实现跨设备存取。

0.5.3 固定商店公开公钥，使离线包与商店版保持同一扩展 ID，便于 XDown 自动识别。

### v0.5.0：Telegram 网页视频自动转存

v0.5.1 修复：生成视频封面时自动跳过开头黑场；预览旧视频会替换已有黑色缓存并同步新封面，网格卡片立即更新。已用真实 26.66 MiB 视频验证，本地与云端封面均为 320 × 180、5,904 字节，原视频分片不变。

- 点击视频旁的云上传图标即可保存，Telegram 的 stream / progressive / blob 视频均按 Range 分段读取，不再受原有 24 MiB 单次传递限制。
- 读取完成后自动写入 IndexedDB 暂存，沿用默认 18 MiB 分片上传和已确认分片的断点恢复；网盘中仍显示为一条视频，预览和下载自动合并。
- 读取期间需保持原视频页面可用。读取阶段尚未完成时不保证跨刷新恢复；上传阶段的分片进度持久保存。
- 9222 真实视频验证：27,954,006 字节，自动上传为 18,874,368 + 9,079,638 字节两片；从频道取回并合并后的 SHA-256 与原视频一致。无需手动下载或重新上传。

### 核心特性

- **仿桌面云盘管理台（Options 页面）**：
  - 左侧按「全部文件 / 图片 / 文档 / 视频 / 音频 / 其它 / 回收站」智能分类与实时统计；
  - 面包屑多级目录、列表 / 网格双视图、分页检索、拖拽批量上传、URL 直链上传；
  - 支持从 Telegram 拉取分片后在线合并预览图片、视频与文本/PDF，支持本地索引 JSON 备份与跨设备恢复。
- **网页资源嗅探 & 一键转存（Popup + 右键菜单）**：
  - 自动扫描当前网页 DOM 与动态媒体请求中的图片、视频、PDF/文档/压缩包链接；
  - 支持在 Popup 弹窗内按分类筛选、选择目标文件夹并一键单条或批量上传；
  - 支持在任意网页图片、视频、链接上右键直接转存到 TG 云盘。
- **Telegram Bot 自动分片引擎**：
  - 只需配置自己的 Bot Token 与私有频道 Chat ID（数据完全保留在你自己的 Telegram 私有频道，不经过任何第三方服务器）；
  - 超过分片阈值（默认 18MB）的大文件自动切片上传，下载时自动拉取合并，内置 `429 retry_after` 限流重试。

### 多云聚合与分享中转路线图

- **Phase 1（当前）**：Telegram Bot 分片存储 + 网页媒体/文档嗅探 + 完整云盘 UI + 索引快照备份。
- **Phase 2**：一键 OAuth 聚合免费云空间（Google Drive 15GB + OneDrive / 教育版 100GB~1TB + Dropbox + Cloudflare R2 10GB + WebDAV/AList），形成统一存储池与智能溢出路由。
- **Phase 3**：支持用户通过自己的 Cloudflare 免费账号一键部署个人分享 Worker（`*.workers.dev` / 自有域名）作为分享展示与直链中转节点；项目方仅提供纯客户端插件本身，不托管、不中转任何用户数据。

> 详细产品设计、商业化分析与架构规划见 [docs/产品规划/1. TG聚合云盘插件产品方案与商业战略规划_20261210_1456_wangsen.md](./docs/产品规划/1.%20TG聚合云盘插件产品方案与商业战略规划_20261210_1456_wangsen.md)。

### 本地开发与安装

```bash
npm install
npm run typecheck
npm test
npm run build
```

构建完成后，在 Chrome / Edge 打开 `chrome://extensions/`，开启「开发者模式」，选择「加载已解压的扩展程序」并指向本项目的 `dist/` 目录即可使用。

---

## English

**Turn Telegram into your free, unlimited personal cloud drive right inside your browser.**  
No CLI, no Docker, no third-party storage server. Sniff and upload web images, videos, and documents with one click, and manage everything in a clean cloud-drive UI powered by automatic file chunking and IndexedDB virtual folders.

### v0.5.0: Automatic Telegram Web video saves

v0.5.1 skips black opening frames when generating covers. Previewing an older video also repairs its black cached cover and syncs the replacement; visible grid cards update immediately. Verified with the real 26.66 MiB video: a 320 × 180, 5,904-byte cover locally and in Telegram, with the original video chunks unchanged.

Click the cloud icon beside a Telegram video to save it directly. Stream, progressive and blob sources are read in bounded HTTP ranges, removing the previous 24 MiB message limit. The completed source is staged in IndexedDB and uploaded through the existing resumable 18 MiB chunk pipeline. The drive presents one video and merges its chunks for playback/download. Keep the original page available during reading; recovery across page refresh is supported after staging, during upload. A real 27,954,006-byte video was saved on Chrome CDP 9222 and verified byte for byte against the reassembled channel copy.

### Features

- **Full-Featured Cloud Drive UI (Options Page)**: Category sidebar (All, Images, Documents, Videos, Audio, Other, Trash), folder breadcrumbs, list/grid view, pagination, drag-and-drop upload, direct URL upload, online merged preview, and JSON/Telegram index backup.
- **Web Media & Document Sniffer (Popup + Context Menu)**: Detects images, videos, and document/archive links across DOM and network responses (`webRequest`) for one-click or batch upload.
- **Automatic Chunked Telegram Bot Adapter**: Splits large files into configurable chunks (default 18 MB) to bypass the Bot API 20 MB/50 MB ceiling, merges chunks seamlessly on download/preview, and handles `429 retry_after` backoff automatically.
- **Privacy First**: All files and credentials stay strictly between your browser and your own Telegram Bot & private channel.

### Quick Start

```bash
npm install
npm run build
```

Load the generated `dist/` directory as an unpacked extension in Chrome or Edge (`chrome://extensions/`).

## License

[MIT](./LICENSE)
