import { uiLocale } from '../shared/i18n/locale';
import { uiMessages } from '../shared/i18n/messages/ui';
import { createApp, h } from 'vue';
import { ElConfigProvider } from 'element-plus';
import ru from 'element-plus/es/locale/lang/ru';
import id from 'element-plus/es/locale/lang/id';
import pt from 'element-plus/es/locale/lang/pt-br';
import zh from 'element-plus/es/locale/lang/zh-cn';
import en from 'element-plus/es/locale/lang/en';
import 'element-plus/dist/index.css';
import 'element-plus/theme-chalk/dark/css-vars.css';
import '../styles/compact.css';
import App from './App.vue';

document.documentElement.lang = uiLocale;
document.title = `TGCloud – ${uiMessages.page.options}`;
const locale = { en, 'zh-CN': zh, id, 'pt-BR': pt, ru }[uiLocale];
createApp({ render: () => h(ElConfigProvider, { locale }, () => h(App)) }).mount('#app');
