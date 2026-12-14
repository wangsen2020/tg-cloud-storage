import { uiLocale } from '../shared/i18n/locale';
import { uiMessages } from '../shared/i18n/messages/ui';
import { createApp } from 'vue';
import '../styles/compact.css';
import App from './App.vue';

document.documentElement.lang = uiLocale;
document.title = `TGCloud – ${uiMessages.page.guide}`;
createApp(App).mount('#app');
