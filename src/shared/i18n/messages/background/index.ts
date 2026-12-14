import { uiLocale } from '../../locale';
import en from './en.json';
import zh from './zh-CN.json';
import id from './id.json';
import pt from './pt-BR.json';
import ru from './ru.json';

const dictionaries = { en, 'zh-CN': zh, id, 'pt-BR': pt, ru };
export const backgroundMessages: typeof en = dictionaries[uiLocale];
