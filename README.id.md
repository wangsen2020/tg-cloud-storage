**Bahasa:** [English](./README.md) | [简体中文](./README.zh-CN.md) | [Русский](./README.ru.md) | [Español](./README.es.md) | [Português (Brasil)](./README.pt-BR.md) | [हिन्दी](./README.hi.md) | **Bahasa Indonesia** | [العربية](./README.ar.md)

[![Situs Resmi](https://img.shields.io/badge/Website-goodexts.com%2Ftg--cloud--drive-06a7ff?style=flat-square&labelColor=0b1116)](https://goodexts.com/tg-cloud-drive) [![Tutorial Blog](https://img.shields.io/badge/Blog-Panduan%20Setup-10b981?style=flat-square&labelColor=0b1116)](https://goodexts.com/blog/tg-cloud-drive-web-media-library) [![Chrome Web Store](https://img.shields.io/badge/Chrome%20Web%20Store-Sedang%20Ditinjau%20(v0.9.3)-f59e0b?style=flat-square&labelColor=0b1116&logo=googlechrome&logoColor=white)](https://github.com/wangsen2020/tg-cloud-storage/releases) [![Manifest V3](https://img.shields.io/badge/Manifest-V3-06a7ff?style=flat-square&labelColor=0b1116)](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3) [![MIT License](https://img.shields.io/badge/License-MIT-06a7ff?style=flat-square&labelColor=0b1116)](./LICENSE)

# TGCloud (GoodExts TGCloud) · v0.9.3

> **Situs Resmi & Panduan:** Kunjungi **[halaman resmi GoodExts TGCloud](https://goodexts.com/tg-cloud-drive)** untuk ringkasan lengkap, atau baca **[tutorial langkah demi langkah di blog](https://goodexts.com/blog/tg-cloud-drive-web-media-library)** ([Kebijakan Privasi](./PRIVACY.md) · [Privasi Online](https://goodexts.com/tg-cloud-drive/privacy)).  
> **Status Chrome Web Store:** Versi `v0.9.3` sedang dalam peninjauan (**Pending Review**, ID: `okalilfakkdecbfnginggkbgnobdkgbe`). Tautan langsung Chrome Web Store akan ditambahkan segera setelah disetujui; sementara itu, silakan unduh dari [GitHub Releases](https://github.com/wangsen2020/tg-cloud-storage/releases).

**Ubah channel pribadi Telegram Anda menjadi cloud drive pribadi gratis tanpa batas langsung di Chrome dan Edge — tanpa server sendiri dan tanpa batas kecepatan.**

---

## Pratinjau Antarmuka

| Tampilan Grid · Mode Terang | Tampilan Grid · Mode Gelap |
| --- | --- |
| ![TGCloud Grid Terang](./docs/screenshots/tgcloud-grid-light.png) | ![TGCloud Grid Gelap](./docs/screenshots/tgcloud-grid-dark.png) |

| Tampilan Daftar · Folder Virtual | Pengaturan Sistem · Penyimpanan Multi-Cloud |
| --- | --- |
| ![TGCloud Daftar](./docs/screenshots/tgcloud-list-light.png) | ![TGCloud Pengaturan](./docs/screenshots/tgcloud-settings-storage.png) |

| Pengaturan Sistem · Paginasi & Tampilan Default (Element Plus) |
| --- |
| ![TGCloud Paginasi](./docs/screenshots/tgcloud-settings-pagination.png) |

---

## Fitur Utama (`v0.9.3`)

- **Gratis, Tanpa Batas & Privat**: Hubungkan Bot Telegram dan channel pribadi Anda sendiri — tanpa server pihak ketiga.
- **Sniffer Media Web Satu Klik**: Deteksi gambar, video, PDF, dan dokumen Office dari halaman web mana pun lalu unggah langsung ke folder tujuan.
- **Pratinjau & Pengeditan Online**:
  - Edit file **Excel (`.xlsx`)**, **Word (`.docx`)**, **Markdown (`.md`)**, dan **TXT** lalu simpan langsung kembali ke cloud Telegram;
  - Penampil **PDF** dan **gambar** bawaan dengan zoom, geser, navigasi panah keyboard, dan cache lokal IndexedDB.
- **UI Modern dengan Element Plus & Mode Gelap**:
  - Tombol Mode Gelap di kanan atas, bilah navigasi (`Kembali / Maju / Segarkan / Cari`), seret-dan-lepas ke folder, ganti nama langsung di tempat, pencadangan JSON, dan log FIFO hingga 5.000 entri.
- **Dukungan 8 Bahasa**: Bahasa Inggris (`en`) sebagai fallback default, ditambah `zh_CN`, `ru`, `es`, `pt_BR`, `hi`, `id`, dan `ar`.

---

## Build Lokal

```bash
npm install
npm run typecheck
npm test
npm run build
```

Buka `chrome://extensions/`, aktifkan **Mode pengembang**, dan muat folder `dist/`.

## Lisensi

[MIT](./LICENSE)
