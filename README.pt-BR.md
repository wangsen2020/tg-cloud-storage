**Idiomas:** [English](./README.md) | [简体中文](./README.zh-CN.md) | [Русский](./README.ru.md) | [Español](./README.es.md) | **Português (Brasil)** | [हिन्दी](./README.hi.md) | [Bahasa Indonesia](./README.id.md) | [العربية](./README.ar.md)

[![Site Oficial](https://img.shields.io/badge/Site%20Oficial-goodexts.com%2Fpt--br%2Ftg--cloud--drive-06a7ff?style=flat-square&labelColor=0b1116)](https://goodexts.com/pt-br/tg-cloud-drive) [![Tutorial no Blog](https://img.shields.io/badge/Blog-Guia%20de%20Configuração-10b981?style=flat-square&labelColor=0b1116)](https://goodexts.com/pt-br/blog/tg-cloud-drive-web-media-library) [![Chrome Web Store](https://img.shields.io/badge/Chrome%20Web%20Store-Install-16803e?style=flat-square&labelColor=0b1116&logo=googlechrome&logoColor=white)](https://chromewebstore.google.com/detail/okalilfakkdecbfnginggkbgnobdkgbe) [![Manifest V3](https://img.shields.io/badge/Manifest-V3-06a7ff?style=flat-square&labelColor=0b1116)](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3) [![MIT License](https://img.shields.io/badge/License-MIT-06a7ff?style=flat-square&labelColor=0b1116)](./LICENSE)

# TGCloud (GoodExts TGCloud) · v0.11.0

> **Site Oficial e Tutoriais:** Acesse a **[página oficial do GoodExts TGCloud](https://goodexts.com/pt-br/tg-cloud-drive)** para ver a visão completa do produto ou leia o **[tutorial passo a passo no blog](https://goodexts.com/pt-br/blog/tg-cloud-drive-web-media-library)** ([Política de Privacidade](./PRIVACY.md) · [Privacidade Online](https://goodexts.com/pt-br/tg-cloud-drive/privacy)).  
> **[Instalar o TGCloud pela Chrome Web Store](https://chromewebstore.google.com/detail/okalilfakkdecbfnginggkbgnobdkgbe)** · O Chrome distribui novas versões após a aprovação.

**Salve imagens, vídeos e documentos da web no seu canal privado do Telegram. Organize os arquivos em pastas, veja prévias e edite documentos compatíveis no navegador.**

---

## Capturas de Tela

| Visualização em Grade · Modo Claro | Visualização em Grade · Modo Escuro |
| --- | --- |
| ![TGCloud Grade Clara](./docs/screenshots/pt-BR/tgcloud-grid-light.png) | ![TGCloud Grade Escura](./docs/screenshots/pt-BR/tgcloud-grid-dark.png) |

| Visualização em Lista · Pastas Virtuais | Configurações · Armazenamento Multinuvem |
| --- | --- |
| ![TGCloud Lista](./docs/screenshots/pt-BR/tgcloud-list-light.png) | ![TGCloud Configurações](./docs/screenshots/pt-BR/tgcloud-settings-storage.png) |

| Configurações · Paginação e Visualização Padrão |
| --- |
| ![TGCloud Paginação](./docs/screenshots/pt-BR/tgcloud-settings-pagination.png) |

---

## Principais Recursos (`v0.11.0`)

- **Grátis, Ilimitado e Privado**: Conecte seu próprio Bot e canal privado do Telegram. Nenhum arquivo passa por servidores de terceiros.
- **Captura Web em Um Clique (Popup + Menu de Contexto)**: Detecta imagens, vídeos, PDFs e documentos Office automaticamente em qualquer página para envio em lote.
- **Vídeos do Telegram Web com Capas Reais**: Leitura por faixas HTTP, extração de miniaturas sem quadros pretos e upload em partes retomáveis de 18 MiB.
- **Pré-visualização e Edição Online**:
  - Edite arquivos **Excel (`.xlsx`)**, **Word (`.docx`)**, **Markdown (`.md`)** e **TXT** e salve direto na nuvem;
  - Visualizador integrado de **PDF** e **imagens** com zoom, arraste, navegação por setas e cache local em IndexedDB.
- **Experiência Completa com Element Plus e Modo Escuro**:
  - Alternância entre grade e lista, botão de Modo Escuro no canto superior direito, barra de navegação (`Voltar / Avançar / Atualizar / Pesquisar`), organização por arrastar e soltar, renomeação inline e configurações do sistema (backup JSON e logs FIFO de até 5.000 entradas).
- A interface segue o idioma do Chrome. O TGCloud está disponível em português do Brasil, inglês, chinês simplificado, indonésio e russo. Para os demais idiomas, a interface usa o inglês. O nome, a descrição e o título na barra de ferramentas estão disponíveis em 8 idiomas.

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
