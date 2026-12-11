**اللغات:** [English](./README.md) | [简体中文](./README.zh-CN.md) | [Русский](./README.ru.md) | [Español](./README.es.md) | [Português (Brasil)](./README.pt-BR.md) | [हिन्दी](./README.hi.md) | [Bahasa Indonesia](./README.id.md) | **العربية**

[![الموقع الرسمي](https://img.shields.io/badge/Website-goodexts.com%2Ftg--cloud--drive-06a7ff?style=flat-square&labelColor=0b1116)](https://goodexts.com/tg-cloud-drive) [![دليل المدونة](https://img.shields.io/badge/Blog-دليل%20الإعداد-10b981?style=flat-square&labelColor=0b1116)](https://goodexts.com/blog/tg-cloud-drive-web-media-library) [![Chrome Web Store](https://img.shields.io/badge/Chrome%20Web%20Store-قيد%20المراجعة%20(v0.9.3)-f59e0b?style=flat-square&labelColor=0b1116&logo=googlechrome&logoColor=white)](https://github.com/wangsen2020/tg-cloud-storage/releases) [![Manifest V3](https://img.shields.io/badge/Manifest-V3-06a7ff?style=flat-square&labelColor=0b1116)](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3) [![MIT License](https://img.shields.io/badge/License-MIT-06a7ff?style=flat-square&labelColor=0b1116)](./LICENSE)

# TGCloud (GoodExts TGCloud) · v0.9.3

> **الموقع الرسمي والشروحات:** تفضل بزيارة **[الصفحة الرسمية لـ GoodExts TGCloud](https://goodexts.com/tg-cloud-drive)** للاطلاع على المواصفات الكاملة، أو اقرأ **[الدليل المصور في المدونة](https://goodexts.com/blog/tg-cloud-drive-web-media-library)** ([سياسة الخصوصية](./PRIVACY.md) · [الخصوصية عبر الإنترنت](https://goodexts.com/tg-cloud-drive/privacy)).  
> **حالة متجر Chrome:** الإصدار `v0.9.3` **قيد المراجعة حاليًا** (المعرف: `okalilfakkdecbfnginggkbgnobdkgbe`). سنضيف رابط التثبيت المباشر من المتجر فور الموافقة عليه؛ وحتى ذلك الحين يمكنك التنزيل من [GitHub Releases](https://github.com/wangsen2020/tg-cloud-storage/releases) أو بناء المجلد `dist/` محليًا.

**حوّل قناتك الخاصة على تيليجرام إلى سحابة تخزين شخصية مجانية وغير محدودة داخل Chrome وEdge — بدون خادم خاص وبدون قيود سرعة.**

---

## لقطات شاشة من الواجهة

| عرض الشبكة · الوضع الفاتح | عرض الشبكة · الوضع الداكن |
| --- | --- |
| ![TGCloud الشبكة الفاتحة](./docs/screenshots/tgcloud-grid-light.png) | ![TGCloud الشبكة الداكنة](./docs/screenshots/tgcloud-grid-dark.png) |

| عرض القائمة · المجلدات الافتراضية | إعدادات النظام · التخزين متعدد السحب |
| --- | --- |
| ![TGCloud القائمة](./docs/screenshots/tgcloud-list-light.png) | ![TGCloud إعدادات التخزين](./docs/screenshots/tgcloud-settings-storage.png) |

| إعدادات النظام · التصفح والصفحات (Element Plus) |
| --- |
| ![TGCloud التصفح](./docs/screenshots/tgcloud-settings-pagination.png) |

---

## أبرز المزايا (`v0.9.3`)

- **مجاني 100% وغير محدود**: اربط بوت تيليجرام وقناتك الخاصة مباشرة — تبقى ملفاتك وبياناتك بين متصفحك وقناتك فقط دون أي خادم وسيط.
- **التقاط الوسائط من الويب بنقرة واحدة**: يكتشف الصور والفيديو وملفات PDF وOffice تلقائيًا ويرفعها مجزأة إلى المجلد المطلوب.
- **معاينة وتحرير الملفات عبر الإنترنت**:
  - عدّل ملفات **Excel (`.xlsx`)** و**Word (`.docx`)** و**Markdown (`.md`)** و**TXT** واحفظها مباشرة في سحابة تيليجرام؛
  - عارض مدمج لـ **PDF** و**الصور** مع التكبير والسحب والتنقل بالأسهم والتخزين المؤقت في IndexedDB.
- **واجهة حديثة بـ Element Plus مع الوضع الداكن**:
  - زر تبديل الوضع الداكن في أعلى اليمين، شريط تنقل علوي (`رجوع / تقدم / تحديث / بحث`)، سحب وإفلات للمجلدات، إعادة تسمية فورية، نسخ احتياطي للفهرس بصيغة JSON، وسجلات تشغيل وأخطاء حتى 5,000 سجل.
- **دعم 8 لغات**: الإنجليزية (`en`) كلغة افتراضية لجميع اللغات، بالإضافة إلى `zh_CN` و`ru` و`es` و`pt_BR` و`hi` و`id` و`ar`.

---

## البناء والتثبيت المحلي

```bash
npm install
npm run typecheck
npm test
npm run build
```

افتح `chrome://extensions/`، فعّل **وضع مطور البرامج**، ثم حمّل المجلد `dist/`.

## الرخصة

[MIT](./LICENSE)
