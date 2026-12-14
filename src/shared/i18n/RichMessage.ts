import { h, type FunctionalComponent, type VNodeChild } from 'vue';
import { format } from './locale';

// Only the two formatting tags in our guides are supported. Interpolate after
// parsing so user-provided names always become text, even if they contain markup.
export const RichMessage: FunctionalComponent<{
  text: string;
  values?: Record<string, string>;
}> = ({ text, values = {} }) => {
  const root: VNodeChild[] = [];
  const stack = [root];
  for (const token of text.split(/(<\/?(?:code|strong)>)/)) {
    if (!token) continue;
    const parent = stack[stack.length - 1];
    if (token === '<code>' || token === '<strong>') {
      const children: VNodeChild[] = [];
      parent.push(h(token.slice(1, -1), children));
      stack.push(children);
    } else if (token === '</code>' || token === '</strong>') {
      stack.pop();
    } else {
      parent.push(format(token, values));
    }
  }
  return root;
};
