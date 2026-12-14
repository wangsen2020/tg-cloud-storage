**Idiomas:** [English](./README.md) | [简体中文](./README.zh-CN.md) | [Русский](./README.ru.md) | **Español** | [Português (Brasil)](./README.pt-BR.md) | [हिन्दी](./README.hi.md) | [Bahasa Indonesia](./README.id.md) | [العربية](./README.ar.md)

[![Sitio Oficial](https://img.shields.io/badge/Sitio%20Web-goodexts.com%2Fes%2Ftg--cloud--drive-06a7ff?style=flat-square&labelColor=0b1116)](https://goodexts.com/es/tg-cloud-drive) [![Tutorial del Blog](https://img.shields.io/badge/Blog-Guía%20de%20Configuración-10b981?style=flat-square&labelColor=0b1116)](https://goodexts.com/es/blog/tg-cloud-drive-web-media-library) [![Chrome Web Store](https://img.shields.io/badge/Chrome%20Web%20Store-Install-16803e?style=flat-square&labelColor=0b1116&logo=googlechrome&logoColor=white)](https://chromewebstore.google.com/detail/okalilfakkdecbfnginggkbgnobdkgbe) [![Manifest V3](https://img.shields.io/badge/Manifest-V3-06a7ff?style=flat-square&labelColor=0b1116)](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3) [![MIT License](https://img.shields.io/badge/License-MIT-06a7ff?style=flat-square&labelColor=0b1116)](./LICENSE)

# TGCloud (GoodExts TGCloud) · v0.11.0

> **Sitio Web Oficial y Tutoriales:** Visita la **[página oficial de GoodExts TGCloud](https://goodexts.com/es/tg-cloud-drive)** para conocer todas sus funciones, o consulta nuestra **[guía paso a paso en el blog](https://goodexts.com/es/blog/tg-cloud-drive-web-media-library)** ([Política de Privacidad](./PRIVACY.md) · [Privacidad Online](https://goodexts.com/es/tg-cloud-drive/privacy)).  
> **[Instalar TGCloud desde Chrome Web Store](https://chromewebstore.google.com/detail/okalilfakkdecbfnginggkbgnobdkgbe)** · Chrome distribuye las nuevas versiones tras su aprobación.

**Guarda imágenes, vídeos y documentos de la web en tu canal privado de Telegram. Organiza los archivos en carpetas, previsualízalos y edita documentos compatibles en el navegador.**

---

## Capturas de Pantalla

Con Chrome en español, TGCloud muestra la interfaz en inglés, tal como se ve en estas capturas.

| Vista Cuadrícula · Modo Claro | Vista Cuadrícula · Modo Oscuro |
| --- | --- |
| ![TGCloud Cuadrícula Clara](./docs/screenshots/en/tgcloud-grid-light.png) | ![TGCloud Cuadrícula Oscura](./docs/screenshots/en/tgcloud-grid-dark.png) |

| Vista Lista · Carpetas Virtuales y Acciones | Ajustes del Sistema · Almacenamiento Multinube |
| --- | --- |
| ![TGCloud Vista Lista](./docs/screenshots/en/tgcloud-list-light.png) | ![TGCloud Ajustes de Almacenamiento](./docs/screenshots/en/tgcloud-settings-storage.png) |

| Ajustes del Sistema · Paginación y Vista Predeterminada |
| --- |
| ![TGCloud Paginación](./docs/screenshots/en/tgcloud-settings-pagination.png) |

---

## Funciones Principales (`v0.11.0`)

- **Gratis, Ilimitado y Privado**: Solo usas tu propio Bot de Telegram y canal privado; tus archivos nunca pasan por servidores de terceros.
- **Detector Web en Un Clic (Popup + Menú Contextual)**: Detecta imágenes, videos, PDF, documentos Office y archivos comprimidos en cualquier página para subirlos por lotes.
- **Guardado Fragmentado de Videos de Telegram Web**: Lectura por rangos HTTP, miniaturas reales sin fotogramas negros y fragmentos reanudables de 18 MiB.
- **Vista Previa y Edición en Línea**:
  - Edita **Excel (`.xlsx`)**, **Word (`.docx`)**, **Markdown (`.md`)** y **TXT** directamente y guárdalos de vuelta en tu nube de Telegram;
  - Visor integrado de **PDF** e **imágenes** con zoom, arrastre, atajos de teclado y caché local en IndexedDB.
- **Interfaz Moderna con Element Plus y Modo Oscuro**:
  - Vistas de cuadrícula y lista, botón superior derecho de Modo Oscuro persistente, historial de navegación (`Atrás / Adelante / Actualizar / Buscar`), movimiento por arrastre entre carpetas, renombrado en línea y configuración del sistema completa (copia de seguridad JSON y registros FIFO de hasta 5,000 entradas).
- La interfaz sigue el idioma de Chrome. Admite inglés, chino simplificado, indonesio, portugués de Brasil y ruso. Para los demás idiomas se usa el inglés. El nombre, la descripción y el título de la barra de herramientas están disponibles en 8 idiomas.

---

## Inicio Rápido (Compilación Local)

```bash
npm install
npm run typecheck
npm test
npm run build
```

Carga la carpeta generada `dist/` en `chrome://extensions/` con el **Modo de desarrollador** activado.

## Licencia

[MIT](./LICENSE)
