**भाषाएँ:** [English](./README.md) | [简体中文](./README.zh-CN.md) | [Русский](./README.ru.md) | [Español](./README.es.md) | [Português (Brasil)](./README.pt-BR.md) | **हिन्दी** | [Bahasa Indonesia](./README.id.md) | [العربية](./README.ar.md)

[![Official Website](https://img.shields.io/badge/Website-goodexts.com%2Ftg--cloud--drive-06a7ff?style=flat-square&labelColor=0b1116)](https://goodexts.com/tg-cloud-drive) [![Blog Tutorial](https://img.shields.io/badge/Blog-Setup%20Guide-10b981?style=flat-square&labelColor=0b1116)](https://goodexts.com/blog/tg-cloud-drive-web-media-library) [![Chrome Web Store](https://img.shields.io/badge/Chrome%20Web%20Store-Install-16803e?style=flat-square&labelColor=0b1116&logo=googlechrome&logoColor=white)](https://chromewebstore.google.com/detail/okalilfakkdecbfnginggkbgnobdkgbe) [![Manifest V3](https://img.shields.io/badge/Manifest-V3-06a7ff?style=flat-square&labelColor=0b1116)](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3) [![MIT License](https://img.shields.io/badge/License-MIT-06a7ff?style=flat-square&labelColor=0b1116)](./LICENSE)

# TGCloud (GoodExts TGCloud) · v0.11.0

> **आधिकारिक वेबसाइट और गाइड:** पूरी जानकारी के लिए **[GoodExts TGCloud आधिकारिक पेज](https://goodexts.com/tg-cloud-drive)** देखें, या चरण-दर-चरण सेटअप के लिए **[ब्लॉग ट्यूटोरियल](https://goodexts.com/blog/tg-cloud-drive-web-media-library)** पढ़ें ([गोपनीयता नीति](./PRIVACY.md) · [ऑनलाइन प्राइवेसी](https://goodexts.com/tg-cloud-drive/privacy))।  
> **[Chrome Web Store से TGCloud इंस्टॉल करें](https://chromewebstore.google.com/detail/okalilfakkdecbfnginggkbgnobdkgbe)** · समीक्षा के बाद Chrome नए संस्करण उपलब्ध कराता है।

**वेब से फ़ोटो, वीडियो और दस्तावेज़ अपने निजी Telegram चैनल में सहेजें। ब्राउज़र में फ़ाइलें फ़ोल्डर में रखें, उनका प्रीव्यू देखें और समर्थित दस्तावेज़ संपादित करें।**

---

## स्क्रीनशॉट झलक

Chrome की भाषा हिन्दी होने पर TGCloud का इंटरफ़ेस अंग्रेज़ी में दिखता है, जैसा कि इन स्क्रीनशॉट में दिखाया गया है।

| ग्रिड व्यू · लाइट मोड | ग्रिड व्यू · डार्क मोड |
| --- | --- |
| ![TGCloud ग्रिड लाइट](./docs/screenshots/en/tgcloud-grid-light.png) | ![TGCloud ग्रिड डार्क](./docs/screenshots/en/tgcloud-grid-dark.png) |

| लिस्ट व्यू · फ़ोल्डर और कार्य | सिस्टम सेटिंग्स · मल्टी-क्लाउड स्टोरेज |
| --- | --- |
| ![TGCloud लिस्ट व्यू](./docs/screenshots/en/tgcloud-list-light.png) | ![TGCloud स्टोरेज सेटिंग्स](./docs/screenshots/en/tgcloud-settings-storage.png) |

| सिस्टम सेटिंग्स · पेजिनेशन और डिफ़ॉल्ट व्यू |
| --- |
| ![TGCloud पेजिनेशन](./docs/screenshots/en/tgcloud-settings-pagination.png) |

---

## मुख्य विशेषताएँ (`v0.11.0`)

- **100% मुफ़्त और असीमित**: अपना खुद का Telegram Bot और निजी चैनल जोड़ें — कोई स्पीड लिमिट या थर्ड-पार्टी सर्वर नहीं।
- **एक-क्लिक वेब मीडिया स्निफ़र**: वेब पेजों से इमेज, वीडियो, PDF और Office दस्तावेज़ स्वचालित रूप से पहचानें और सीधे फ़ोल्डर में अपलोड करें।
- **ऑनलाइन प्रीव्यू और संपादन**:
  - **Excel (`.xlsx`)**, **Word (`.docx`)**, **Markdown (`.md`)** और **TXT** को सीधे ब्राउज़र में संपादित कर वापस Telegram क्लाउड में सहेजें;
  - ज़ूम, ड्रैग और कीबोर्ड शॉर्टकट के साथ **PDF** और **इमेज प्रीव्यू**।
- **आधुनिक UI (Element Plus + डार्क मोड)**:
  - ऊपर दाईं ओर डार्क मोड टॉगल, बैक/फ़ॉरवर्ड/रिफ़्रेश/सर्च नेविगेशन, ड्रैग-एंड-ड्रॉप फ़ोल्डर, इनलाइन रीनेम, JSON इंडेक्स बैकअप और 5,000-एंट्री लॉग।
- इंटरफ़ेस Chrome की भाषा के अनुसार अंग्रेज़ी, सरलीकृत चीनी, इंडोनेशियाई, ब्राज़ीलियाई पुर्तगाली या रूसी में दिखता है। अन्य भाषाओं के लिए अंग्रेज़ी का इस्तेमाल होता है। इंटरफ़ेस Chrome की भाषा का अनुसरण करता है। चीनी के लिए सरलीकृत चीनी और अन्य भाषाओं के लिए अंग्रेज़ी दिखाई जाती है। नाम, विवरण और टूलबार का शीर्षक 8 भाषाओं में उपलब्ध हैं।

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
