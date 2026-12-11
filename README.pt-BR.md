**Idiomas:** [English](./README.md) | [简体中文](./README.zh-CN.md) | [Русский](./README.ru.md) | [Español](./README.es.md) | **Português (Brasil)** | [हिन्दी](./README.hi.md) | [Bahasa Indonesia](./README.id.md) | [العربية](./README.ar.md)

[![Site Oficial](https://img.shields.io/badge/Site%20Oficial-goodexts.com%2Fpt--br%2Ftg--cloud--drive-06a7ff?style=flat-square&labelColor=0b1116)](https://goodexts.com/pt-br/tg-cloud-drive) [![Tutorial no Blog](https://img.shields.io/badge/Blog-Guia%20de%20Configuração-10b981?style=flat-square&labelColor=0b1116)](https://goodexts.com/pt-br/blog/tg-cloud-drive-web-media-library) [![Chrome Web Store](https://img.shields.io/badge/Chrome%20Web%20Store-Em%20Revisão%20(v0.9.3)-f59e0b?style=flat-square&labelColor=0b1116&logo=googlechrome&logoColor=white)](https://github.com/wangsen2020/tg-cloud-storage/releases) [![Manifest V3](https://img.shields.io/badge/Manifest-V3-06a7ff?style=flat-square&labelColor=0b1116)](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3) [![MIT License](https://img.shields.io/badge/License-MIT-06a7ff?style=flat-square&labelColor=0b1116)](./LICENSE)

# TGCloud (GoodExts TGCloud) · v0.9.3

> **Site Oficial e Tutoriais:** Acesse a **[página oficial do GoodExts TGCloud](https://goodexts.com/pt-br/tg-cloud-drive)** para ver a visão completa do produto ou leia o **[tutorial passo a passo no blog](https://goodexts.com/pt-br/blog/tg-cloud-drive-web-media-library)** ([Política de Privacidade](./PRIVACY.md) · [Privacidade Online](https://goodexts.com/pt-br/tg-cloud-drive/privacy)).  
> **Status na Chrome Web Store:** A versão `v0.9.3` está atualmente **Em Revisão** (ID: `okalilfakkdecbfnginggkbgnobdkgbe`). O link direto da Chrome Web Store será adicionado aqui assim que aprovado; enquanto isso, utilize [GitHub Releases](https://github.com/wangsen2020/tg-cloud-storage/releases) ou compile `dist/` localmente.

**Transforme seu canal privado do Telegram em uma nuvem pessoal grátis e ilimitada direto no Chrome e Edge — sem servidor próprio e sem limites de velocidade.**

---

## Capturas de Tela

| Visualização em Grade · Modo Claro | Visualização em Grade · Modo Escuro |
| --- | --- |
| ![TGCloud Grade Clara](./docs/screenshots/tgcloud-grid-light.png) | ![TGCloud Grade Escura](./docs/screenshots/tgcloud-grid-dark.png) |

| Visualização em Lista · Pastas Virtuais | Configurações · Armazenamento Multinuvem |
| --- | --- |
| ![TGCloud Lista](./docs/screenshots/tgcloud-list-light.png) | ![TGCloud Configurações](./docs/screenshots/tgcloud-settings-storage.png) |

| Configurações · Paginação e Visualização Padrão (Element Plus) |
| --- |
| ![TGCloud Paginação](./docs/screenshots/tgcloud-settings-pagination.png) |

---

## Principais Recursos (`v0.9.3`)

- **Grátis, Ilimitado e Privado**: Conecte seu próprio Bot e canal privado do Telegram. Nenhum arquivo passa por servidores de terceiros.
- **Captura Web em Um Clique (Popup + Menu de Contexto)**: Detecta imagens, vídeos, PDFs e documentos Office automaticamente em qualquer página para envio em lote.
- **Vídeos do Telegram Web com Capas Reais**: Leitura por faixas HTTP, extração de miniaturas sem quadros pretos e upload em partes retomáveis de 18 MiB.
- **Pré-visualização e Edição Online**:
  - Edite arquivos **Excel (`.xlsx`)**, **Word (`.docx`)**, **Markdown (`.md`)** e **TXT** e salve direto na nuvem;
  - Visualizador integrado de **PDF** e **imagens** com zoom, arraste, navegação por setas e cache local em IndexedDB.
- **Experiência Completa com Element Plus e Modo Escuro**:
  - Alternância entre grade e lista, botão de Modo Escuro no canto superior direito, barra de navegação (`Voltar / Avançar / Atualizar / Pesquisar`), organização por arrastar e soltar, renomeação inline e configurações do sistema (backup JSON e logs FIFO de até 5.000 entradas).
- **8 Idiomas Suportados**: `en` como fallback padrão, além de `zh_CN`, `ru`, `es`, `pt_BR`, `hi`, `id` e `ar`.

---

## Instalação Local

```bash
npm install
npm run typecheck
npm test
npm run build
```

Carregue a pasta `dist/` gerada em `chrome://extensions/` com o **Modo do desenvolvedor** ativado.

## Licença

[MIT](./LICENSE)
