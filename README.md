**Languages:** **English** | [简体中文](./README.zh-CN.md) | [Русский](./README.ru.md) | [Español](./README.es.md) | [Português (Brasil)](./README.pt-BR.md) | [हिन्दी](./README.hi.md) | [Bahasa Indonesia](./README.id.md) | [العربية](./README.ar.md)

[![Official Website](https://img.shields.io/badge/Website-goodexts.com%2Ftg--cloud--drive-06a7ff?style=flat-square&labelColor=0b1116)](https://goodexts.com/tg-cloud-drive) [![Blog Tutorial](https://img.shields.io/badge/Blog-Setup%20%26%20Media%20Guide-10b981?style=flat-square&labelColor=0b1116)](https://goodexts.com/blog/tg-cloud-drive-web-media-library) [![Chrome Web Store](https://img.shields.io/badge/Chrome%20Web%20Store-Install-16803e?style=flat-square&labelColor=0b1116&logo=googlechrome&logoColor=white)](https://chromewebstore.google.com/detail/okalilfakkdecbfnginggkbgnobdkgbe) [![Manifest V3](https://img.shields.io/badge/Manifest-V3-06a7ff?style=flat-square&labelColor=0b1116)](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3) [![MIT License](https://img.shields.io/badge/License-MIT-06a7ff?style=flat-square&labelColor=0b1116)](./LICENSE)

# TGCloud (GoodExts TGCloud) · v0.11.0

> **Official Website & Interactive Tutorials:** Visit **[GoodExts TGCloud Official Page](https://goodexts.com/tg-cloud-drive)** for the full product overview, or read the **[Step-by-Step Web Media Library & Bot Setup Tutorial](https://goodexts.com/blog/tg-cloud-drive-web-media-library)** ([Privacy Policy](./PRIVACY.md) · [Online Privacy](https://goodexts.com/tg-cloud-drive/privacy)).  
> **[Install TGCloud from the Chrome Web Store](https://chromewebstore.google.com/detail/okalilfakkdecbfnginggkbgnobdkgbe)** · Chrome distributes new versions after review.

**Save images, videos and documents from the web to your own private Telegram channel. Organize them in folders, preview files and edit supported documents in your browser.**

---

## Visual Showcase

| Grid View · Light Mode | Grid View · Dark Mode |
| --- | --- |
| ![TGCloud Grid View Light](./docs/screenshots/en/tgcloud-grid-light.png) | ![TGCloud Grid View Dark](./docs/screenshots/en/tgcloud-grid-dark.png) |

| List View · Virtual Folders & Operations | System Settings · Multi-Cloud Storage Architecture |
| --- | --- |
| ![TGCloud List View](./docs/screenshots/en/tgcloud-list-light.png) | ![TGCloud System Settings Storage](./docs/screenshots/en/tgcloud-settings-storage.png) |

| System Settings · Pagination & Default View |
| --- |
| ![TGCloud System Settings Pagination](./docs/screenshots/en/tgcloud-settings-pagination.png) |

---

## Key Features (`v0.11.0`)

- **100% Free, Unlimited & Zero-Server Privacy**: Connect your own Telegram Bot and Private Channel. All files and credentials stay strictly between your browser and your own Telegram channel — zero speed caps, zero third-party storage servers.
- **One-Click Web Sniffer & Context Menu (Popup + Content Script)**: Automatically detects images, videos, PDFs, Office files, and archives across DOM and network requests; save single items or batch-upload straight into any target folder.
- **Range-Based Telegram Web Video Saves & Native Covers**: Reads stream, progressive, and blob videos in bounded HTTP ranges (bypassing the 24 MiB single-request limit), extracts non-black video covers, and stages large files into resumable 18 MiB chunks.
- **Online Preview & Save-Back Editing**:
  - Edit and save **Excel (`.xlsx`)**, **Word (`.docx`)**, **Markdown (`.md`)**, and **TXT** directly back to Telegram cloud without re-downloading;
  - Built-in **PDF** viewer + **Image viewer** with zoom, drag, keyboard arrow navigation, and local IndexedDB preview cache.
- **Desktop-Class Drive Experience (Element Plus + Light/Dark Mode)**:
  - Grid & List views, persistent top-right Light/Dark mode toggle, browser-style navigation history (`Back` / `Forward` / `Refresh` / `Search`), left-aligned Grid Select-All bar, drag-and-drop folder sorting, multi-select right-click Move modal, and inline click-to-rename (`Enter` / blur auto-save);
  - **System Settings Modal**: IndexedDB local data inspection, JSON index snapshot backup/restore, multi-cloud engine hub, configurable page size (`10/20/50/100`), 5,000-entry FIFO execution & error logs, version history, and Dexie schema upgrade logs.
- **Interface language** follows Chrome. TGCloud supports English, Simplified Chinese, Indonesian, Brazilian Portuguese and Russian. Other languages default to English. The extension name, description and toolbar title are available in eight languages.

---

## Multi-Cloud & Sharing Roadmap

- **Phase 1 (Live)**: Telegram Bot chunked storage + web media/document sniffing + online Office/Markdown preview & editing + complete Drive UI + JSON snapshot backup.
- **Phase 2**: OAuth aggregation across free cloud quotas (Google Drive, OneDrive, Cloudflare R2, WebDAV/AList) inside a unified storage pool.
- **Phase 3**: User-owned Cloudflare Workers sharing relay (`*.workers.dev` / custom domain) deployed directly on the user's own Cloudflare account.

See architectural & business notes in [docs/产品规划/1. TG聚合云盘插件产品方案与商业战略规划_20261210_1456_wangsen.md](./docs/产品规划/1.%20TG聚合云盘插件产品方案与商业战略规划_20261210_1456_wangsen.md).

---

## Quick Start (Local Build)

```bash
npm install
npm run typecheck
npm test
npm run build
```

1. Open `chrome://extensions/` (or `edge://extensions/`) and enable **Developer mode**.
2. Click **Load unpacked** and select this repository's `dist/` directory.
3. Follow the built-in 4-step **Onboarding Wizard** (or open [guide.html](https://goodexts.com/blog/tg-cloud-drive-web-media-library)) to bind your Telegram Bot and private channel.

---

## License

[MIT](./LICENSE)
