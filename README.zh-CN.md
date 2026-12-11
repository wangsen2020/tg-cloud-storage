**语言选择：** [English](./README.md) | **简体中文** | [Русский](./README.ru.md) | [Español](./README.es.md) | [Português (Brasil)](./README.pt-BR.md) | [हिन्दी](./README.hi.md) | [Bahasa Indonesia](./README.id.md) | [العربية](./README.ar.md)

[![官网介绍](https://img.shields.io/badge/GoodExts%20官网-goodexts.com%2Fzh%2Ftg--cloud--drive-06a7ff?style=flat-square&labelColor=0b1116)](https://goodexts.com/zh/tg-cloud-drive) [![博客教程](https://img.shields.io/badge/使用教程-图文详解与配置指南-10b981?style=flat-square&labelColor=0b1116)](https://goodexts.com/zh/blog/tg-cloud-drive-web-media-library) [![Chrome Web Store](https://img.shields.io/badge/Chrome%20商店-审核中%20(v0.9.3)-f59e0b?style=flat-square&labelColor=0b1116&logo=googlechrome&logoColor=white)](https://github.com/wangsen2020/tg-cloud-storage/releases) [![Manifest V3](https://img.shields.io/badge/Manifest-V3-06a7ff?style=flat-square&labelColor=0b1116)](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3) [![MIT License](https://img.shields.io/badge/License-MIT-06a7ff?style=flat-square&labelColor=0b1116)](./LICENSE)

# TGCloud（GoodExts TGCloud）· v0.9.3

> **官网介绍与教程入口：** 完整功能介绍请访问 **[GoodExts TGCloud 中文官网](https://goodexts.com/zh/tg-cloud-drive)**，配置上手请查看 **[Telegram 云盘与网页媒体库图文博客教程](https://goodexts.com/zh/blog/tg-cloud-drive-web-media-library)**（[隐私政策](./PRIVACY.md) · [在线隐私声明](https://goodexts.com/zh/tg-cloud-drive/privacy)）。  
> **Chrome 应用商店审核状态：** `v0.9.3` 当前正在商店审核中（扩展 ID：`okalilfakkdecbfnginggkbgnobdkgbe`），过审后将在本栏第一时间补充 Chrome Web Store 一键安装详情链接；在此期间可从 [GitHub Releases](https://github.com/wangsen2020/tg-cloud-storage/releases) 下载或本地构建 `dist/` 加载使用。

**把 Telegram 私有频道变成完全免费、无限容量、不限速的浏览器私人云盘。**  
无需命令行、无需购买服务器或部署 Docker，在 Chrome / Edge 中安装即可一键嗅探并转存网页图片、视频与 Office/PDF 文档。

---

## 界面实景展示

| 网格视图 · 浅色模式 | 网格视图 · 暗黑模式 |
| --- | --- |
| ![TGCloud 网格浅色模式](./docs/screenshots/tgcloud-grid-light.png) | ![TGCloud 网格暗黑模式](./docs/screenshots/tgcloud-grid-dark.png) |

| 列表视图 · 虚拟目录与批量操作 | 系统设置 · 多云存储架构与绑定 |
| --- | --- |
| ![TGCloud 列表视图](./docs/screenshots/tgcloud-list-light.png) | ![TGCloud 系统设置存储配置](./docs/screenshots/tgcloud-settings-storage.png) |

| 系统设置 · 列表分页与默认视图（Element Plus） |
| --- |
| ![TGCloud 系统设置列表分页](./docs/screenshots/tgcloud-settings-pagination.png) |

---

## 核心特性（`v0.9.3`）

- **完全免费 · 无限容量 · 数据私有**：只需绑定你自己的 Telegram Bot 与私有频道，所有文件与配置仅存于你的浏览器与私人频道，不经过任何开发者存储服务器。
- **网页资源嗅探与右键一键转存（Popup + 右键菜单）**：自动识别当前网页 DOM 与网络媒体流中的图片、视频、PDF/Word/Excel/压缩包，支持分类筛选与批量转存至指定目录。
- **Telegram 网页视频分段转存与封面修复**：通过 Range 分段读取突破单次 24 MiB 限制，自动跳过开头黑场截取高清封面，按默认 18 MiB 自动切片并支持断点续传。
- **Office / Markdown / PDF / 图片在线预览与直接编辑回传**：
  - 支持 **Excel（`.xlsx`）**、**Word（`.docx`）**、**Markdown（`.md`）** 与 **TXT** 在线预览及编辑后直接保存回云盘；
  - 内置 **PDF** 预览与大图浏览（滚轮缩放、鼠标拖拽、键盘左右切换、本地缓存秒开）。
- **桌面级网盘体验（Element Plus + 浅色/暗黑双主题）**：
  - 支持列表 / 网格双视图、右上角一键切换并持久化暗黑模式、顶部栏浏览器式导航历史（后退 / 前进 / 刷新 / 搜索）、网格顶部左对齐「全选」、拖拽移入文件夹、多选右键「移动到」、点击原位内联重命名（失焦/回车自动保存）；
  - **系统设置弹窗**：提供本地数据概览、JSON 索引备份与恢复、多云存储引擎管理、自定义分页条数（`10/20/50/100`）、5000 条 FIFO 执行/异常日志、版本历史与 Dexie 升级记录。
- **国际化多语言支持**：默认回退英文（`en`），内置简体中文（`zh_CN`）及 Telegram 全球前 6 语种（`ru`、`es`、`pt_BR`、`hi`、`id`、`ar`）。

---

## 多云聚合与分享演进路线

- **Phase 1（已上线）**：Telegram Bot 分片存储 + 网页媒体/文档嗅探 + 在线 Office 预览编辑 + 完整网盘 UI + 索引备份恢复。
- **Phase 2**：一键聚合免费云端空间（Google Drive、OneDrive、Cloudflare R2、WebDAV/AList），形成统一多云存储池。
- **Phase 3**：支持用户在自己的 Cloudflare 账号部署个人 Workers 分享中转节点，开发者不托管任何用户数据。

详细产品设计与架构文档见 [docs/产品规划/1. TG聚合云盘插件产品方案与商业战略规划_20261210_1456_wangsen.md](./docs/产品规划/1.%20TG聚合云盘插件产品方案与商业战略规划_20261210_1456_wangsen.md)。

---

## 本地构建与安装

```bash
npm install
npm run typecheck
npm test
npm run build
```

1. 打开 Chrome / Edge 的 `chrome://extensions/`，开启右上角「开发者模式」。
2. 点击「加载已解压的扩展程序」，选择本项目生成的 `dist/` 目录即可。
3. 首次打开会启动 4 步新手引导，或直接对照 [GoodExts 图文教程](https://goodexts.com/zh/blog/tg-cloud-drive-web-media-library) 完成 Bot 与私有频道绑定。

---

## 开源协议

[MIT](./LICENSE)
