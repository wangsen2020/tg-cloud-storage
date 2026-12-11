**Языки:** [English](./README.md) | [简体中文](./README.zh-CN.md) | **Русский** | [Español](./README.es.md) | [Português (Brasil)](./README.pt-BR.md) | [हिन्दी](./README.hi.md) | [Bahasa Indonesia](./README.id.md) | [العربية](./README.ar.md)

[![Официальный сайт](https://img.shields.io/badge/Website-goodexts.com%2Ftg--cloud--drive-06a7ff?style=flat-square&labelColor=0b1116)](https://goodexts.com/tg-cloud-drive) [![Блог и руководство](https://img.shields.io/badge/Blog-Руководство%20по%20настройке-10b981?style=flat-square&labelColor=0b1116)](https://goodexts.com/blog/tg-cloud-drive-web-media-library) [![Chrome Web Store](https://img.shields.io/badge/Chrome%20Web%20Store-На%20проверке%20(v0.9.3)-f59e0b?style=flat-square&labelColor=0b1116&logo=googlechrome&logoColor=white)](https://github.com/wangsen2020/tg-cloud-storage/releases) [![Manifest V3](https://img.shields.io/badge/Manifest-V3-06a7ff?style=flat-square&labelColor=0b1116)](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3) [![MIT License](https://img.shields.io/badge/License-MIT-06a7ff?style=flat-square&labelColor=0b1116)](./LICENSE)

# TGCloud (GoodExts TGCloud) · v0.9.3

> **Официальный сайт и инструкции:** Подробный обзор доступен на **[официальной странице GoodExts TGCloud](https://goodexts.com/tg-cloud-drive)**, а пошаговая настройка — в **[руководстве в блоге](https://goodexts.com/blog/tg-cloud-drive-web-media-library)** ([Политика конфиденциальности](./PRIVACY.md) · [Онлайн-версия](https://goodexts.com/tg-cloud-drive/privacy)).  
> **Статус в Chrome Web Store:** Версия `v0.9.3` находится на проверке (**Pending Review**, ID: `okalilfakkdecbfnginggkbgnobdkgbe`). Прямая ссылка на установку в магазине появится сразу после одобрения; пока можно скачать релиз в [GitHub Releases](https://github.com/wangsen2020/tg-cloud-storage/releases) или собрать `dist/` локально.

**Превратите ваш приватный канал Telegram в бесплатное безлимитное облачное хранилище прямо в Chrome и Edge — без сервера, без Docker и без ограничений скорости.**

---

## Скриншоты интерфейса

| Сетка · Светлая тема | Сетка · Тёмная тема |
| --- | --- |
| ![TGCloud Сетка светлая](./docs/screenshots/tgcloud-grid-light.png) | ![TGCloud Сетка тёмная](./docs/screenshots/tgcloud-grid-dark.png) |

| Список · Папки и массовые действия | Настройки · Подключение хранилищ |
| --- | --- |
| ![TGCloud Список](./docs/screenshots/tgcloud-list-light.png) | ![TGCloud Настройки хранилища](./docs/screenshots/tgcloud-settings-storage.png) |

| Настройки · Пагинация и вид по умолчанию (Element Plus) |
| --- |
| ![TGCloud Настройки пагинации](./docs/screenshots/tgcloud-settings-pagination.png) |

---

## Основные возможности (`v0.9.3`)

- **Бесплатно, безлимитно и приватно**: Вы используете собственного Telegram-бота и приватный канал — файлы не проходят через сторонние серверы.
- **Сниффер медиа и сохранение в один клик**: Автоматически находит изображения, видео, PDF, документы Office и архивы на веб-страницах и загружает их выбранной пачкой в нужную папку.
- **Сохранение видео из Telegram Web с обложками**: Загрузка по HTTP-диапазонам, пропуск чёрных начальных кадров для обложки и возобновляемая фрагментация по 18 МиБ.
- **Онлайн-просмотр и редактирование с сохранением в облако**:
  - Прямое редактирование **Excel (`.xlsx`)**, **Word (`.docx`)**, **Markdown (`.md`)** и **TXT** с сохранением обратно в Telegram;
  - Встроенный просмотрщик **PDF** и **изображений** (зум, перетаскивание, переключение стрелками, локальный кэш IndexedDB).
- **Удобный файловый менеджер (Element Plus + Тёмная тема)**:
  - Переключение между сеткой и списком, кнопка тёмной темы в правом верхнем углу, навигация «Назад / Вперёд / Обновить / Поиск», перетаскивание в папки, переименование на месте и системные настройки (резервная копия JSON, журналы операций до 5000 записей, история версий).
- **Мультиязычность**: По умолчанию используется английский (`en`), поддерживаются `zh_CN`, `ru`, `es`, `pt_BR`, `hi`, `id` и `ar`.

---

## Дорожная карта

- **Фаза 1 (доступно сейчас)**: Хранилище Telegram Bot + веб-сниффер + онлайн-редакторы Office + полный интерфейс облачного диска.
- **Фаза 2**: Объединение бесплатных квот Google Drive, OneDrive, Cloudflare R2 и WebDAV/AList.
- **Фаза 3**: Личный шлюз публикаций на Cloudflare Workers в аккаунте пользователя.

---

## Быстрый старт (локальная сборка)

```bash
npm install
npm run typecheck
npm test
npm run build
```

Откройте `chrome://extensions/`, включите **Режим разработчика** и загрузите распакованную папку `dist/`.

## Лицензия

[MIT](./LICENSE)
