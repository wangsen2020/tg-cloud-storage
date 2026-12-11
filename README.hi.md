**भाषाएँ:** [English](./README.md) | [简体中文](./README.zh-CN.md) | [Русский](./README.ru.md) | [Español](./README.es.md) | [Português (Brasil)](./README.pt-BR.md) | **हिन्दी** | [Bahasa Indonesia](./README.id.md) | [العربية](./README.ar.md)

[![Official Website](https://img.shields.io/badge/Website-goodexts.com%2Ftg--cloud--drive-06a7ff?style=flat-square&labelColor=0b1116)](https://goodexts.com/tg-cloud-drive) [![Blog Tutorial](https://img.shields.io/badge/Blog-Setup%20Guide-10b981?style=flat-square&labelColor=0b1116)](https://goodexts.com/blog/tg-cloud-drive-web-media-library) [![Chrome Web Store](https://img.shields.io/badge/Chrome%20Web%20Store-समीक्षा%20में%20(v0.9.3)-f59e0b?style=flat-square&labelColor=0b1116&logo=googlechrome&logoColor=white)](https://github.com/wangsen2020/tg-cloud-storage/releases) [![Manifest V3](https://img.shields.io/badge/Manifest-V3-06a7ff?style=flat-square&labelColor=0b1116)](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3) [![MIT License](https://img.shields.io/badge/License-MIT-06a7ff?style=flat-square&labelColor=0b1116)](./LICENSE)

# TGCloud (GoodExts TGCloud) · v0.9.3

> **आधिकारिक वेबसाइट और गाइड:** पूरी जानकारी के लिए **[GoodExts TGCloud आधिकारिक पेज](https://goodexts.com/tg-cloud-drive)** देखें, या चरण-दर-चरण सेटअप के लिए **[ब्लॉग ट्यूटोरियल](https://goodexts.com/blog/tg-cloud-drive-web-media-library)** पढ़ें ([गोपनीयता नीति](./PRIVACY.md) · [ऑनलाइन प्राइवेसी](https://goodexts.com/tg-cloud-drive/privacy))।  
> **Chrome Web Store स्थिति:** संस्करण `v0.9.3` वर्तमान में **समीक्षा में (Pending Review)** है (ID: `okalilfakkdecbfnginggkbgnobdkgbe`)। स्वीकृति मिलते ही यहाँ सीधा स्टोर लिंक जोड़ दिया जाएगा; तब तक आप [GitHub Releases](https://github.com/wangsen2020/tg-cloud-storage/releases) से इंस्टॉल कर सकते हैं।

**बिना किसी सर्वर या Docker के अपने Telegram निजी चैनल को Chrome और Edge में मुफ़्त, असीमित प्राइवेट क्लाउड ड्राइव में बदलें।**

---

## स्क्रीनशॉट झलक

| ग्रिड व्यू · लाइट मोड | ग्रिड व्यू · डार्क मोड |
| --- | --- |
| ![TGCloud ग्रिड लाइट](./docs/screenshots/tgcloud-grid-light.png) | ![TGCloud ग्रिड डार्क](./docs/screenshots/tgcloud-grid-dark.png) |

| लिस्ट व्यू · फ़ोल्डर और कार्य | सिस्टम सेटिंग्स · मल्टी-क्लाउड स्टोरेज |
| --- | --- |
| ![TGCloud लिस्ट व्यू](./docs/screenshots/tgcloud-list-light.png) | ![TGCloud स्टोरेज सेटिंग्स](./docs/screenshots/tgcloud-settings-storage.png) |

| सिस्टम सेटिंग्स · पेजिनेशन और डिफ़ॉल्ट व्यू (Element Plus) |
| --- |
| ![TGCloud पेजिनेशन](./docs/screenshots/tgcloud-settings-pagination.png) |

---

## मुख्य विशेषताएँ (`v0.9.3`)

- **100% मुफ़्त और असीमित**: अपना खुद का Telegram Bot और निजी चैनल जोड़ें — कोई स्पीड लिमिट या थर्ड-पार्टी सर्वर नहीं।
- **एक-क्लिक वेब मीडिया स्निफ़र**: वेब पेजों से इमेज, वीडियो, PDF और Office दस्तावेज़ स्वचालित रूप से पहचानें और सीधे फ़ोल्डर में अपलोड करें।
- **ऑनलाइन प्रीव्यू और संपादन**:
  - **Excel (`.xlsx`)**, **Word (`.docx`)**, **Markdown (`.md`)** और **TXT** को सीधे ब्राउज़र में संपादित कर वापस Telegram क्लाउड में सहेजें;
  - ज़ूम, ड्रैग और कीबोर्ड शॉर्टकट के साथ **PDF** और **इमेज प्रीव्यू**।
- **आधुनिक UI (Element Plus + डार्क मोड)**:
  - ऊपर दाईं ओर डार्क मोड टॉगल, बैक/फ़ॉरवर्ड/रिफ़्रेश/सर्च नेविगेशन, ड्रैग-एंड-ड्रॉप फ़ोल्डर, इनलाइन रीनेम, JSON इंडेक्स बैकअप और 5,000-एंट्री लॉग।
- **8 भाषाओं का समर्थन**: डिफ़ॉल्ट अंग्रेज़ी (`en`) के साथ `zh_CN`, `ru`, `es`, `pt_BR`, `hi`, `id` और `ar`।

---

## स्थानीय निर्माण (Local Build)

```bash
npm install
npm run typecheck
npm test
npm run build
```

`chrome://extensions/` में **Developer mode** चालू करें और `dist/` फ़ोल्डर लोड करें।

## लाइसेंस

[MIT](./LICENSE)
