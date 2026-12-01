import postcss from 'postcss';
import postcssPresetEnv from 'postcss-preset-env';

// Splits a selector list on its top-level commas (the ones not inside parentheses or brackets).
const splitTopLevel = (list) => {
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    else if (c === ',' && depth === 0) {
      parts.push(list.slice(start, i).trim());
      start = i + 1;
    }
  }
  parts.push(list.slice(start).trim());
  return parts;
};

// Replaces `:where(a, b)` by its arguments, one selector per argument (`input:where([type=button], [type=reset])`
// becomes `input[type=button], input[type=reset]`), also when a selector has several :where().
const unwrapWhere = (selector) => {
  const at = selector.indexOf(':where(');
  if (at === -1) return [selector];
  let depth = 0;
  let end = -1;
  for (let i = at + ':where'.length; i < selector.length; i++) {
    if (selector[i] === '(') depth++;
    else if (selector[i] === ')' && --depth === 0) {
      end = i;
      break;
    }
  }
  if (end === -1) return [selector];
  const before = selector.slice(0, at);
  const after = selector.slice(end + 1);
  return splitTopLevel(selector.slice(at + ':where('.length, end)).flatMap((argument) =>
    unwrapWhere(`${before}${argument}${after}`),
  );
};

const DVH = /(\d*\.?\d+)dvh\b/g;
const HAS_DVH = /[\d.]dvh\b/;

// Old Chromium (LG webOS TV browsers) lacks ::file-selector-button before 89, :where() before 88, the individual `translate` property before 104 and
// the dvh unit before 108. Each one makes a whole rule or declaration invalid. They come from Tailwind utilities.
const lowerTailwindForOldChromium = () => ({
  postcssPlugin: 'lower-tailwind-for-old-chromium',
  Rule(rule) {
    // One selector the browser does not know drops the whole list, so `button, ::file-selector-button { ... }`
    // (Chromium before 89) loses the button reset for every button. Give such selectors a rule of their own.
    const selectors = rule.selectors;
    const unknown = selectors.filter((selector) => selector.includes('::file-selector-button'));
    if (unknown.length > 0 && unknown.length < selectors.length) {
      rule.after(rule.clone({ selectors: unknown }));
      rule.selectors = selectors.filter((selector) => !unknown.includes(selector));
    }
    if (rule.selector.includes(':where(')) {
      // Specificity grows, which is harmless here: the rules are Tailwind's own space-y/divide helpers and resets.
      rule.selector = splitTopLevel(rule.selector).flatMap(unwrapWhere).join(',');
    }
  },
  // Chromium before 99 drops every @layer block. They are flattened, in the order Tailwind wrote them (theme, base,
  // components, utilities), and not emulated with specificity (postcss-preset-env's cascade-layers adds `:not(#\#)`,
  // an id each, so the preflight's `* { padding: 0 }` would beat the styles MUI injects at runtime, which are
  // unlayered and win over every layer in a browser that has them). Flat, the preflight has the specificity of an
  // element, a utility that of a class, and MUI's rules, which come later in the page, win a tie as they do natively.
  AtRule: {
    layer(layer) {
      if (layer.nodes) {
        layer.replaceWith(layer.nodes);
      } else {
        layer.remove();
      }
    },
  },
  Declaration(decl, { AtRule }) {
    if (decl.prop === 'translate' && decl.value.includes('--tw-translate-x')) {
      decl.replaceWith({
        prop: 'transform',
        value: 'translate(var(--tw-translate-x, 0), var(--tw-translate-y, 0))',
      });
      return;
    }
    if (!HAS_DVH.test(decl.value)) return;

    const fallback = decl.value.replace(DVH, '$1vh');
    const rule = decl.parent;
    if (decl.value.includes('var(')) {
      // A value with var() is valid when it is parsed, so a browser that does not know dvh would still take it over
      // a fallback declaration and only then find it unusable, which leaves the property unset (a height of auto).
      // The dvh version therefore goes behind @supports and the vh one stays the plain declaration.
      if (rule?.type !== 'rule' || (rule.parent?.type === 'atrule' && rule.parent.params.includes('dvh'))) return;
      const supports = new AtRule({ name: 'supports', params: '(height: 1dvh)' });
      supports.append(rule.clone({ nodes: [] }).append(decl.clone()));
      rule.after(supports);
      decl.value = fallback;
      return;
    }
    // A plain value is invalid for a browser that does not know dvh, so it drops that declaration and keeps the vh one before it.
    const previous = decl.prev();
    if (!(previous?.type === 'decl' && previous.prop === decl.prop && previous.value === fallback)) {
      decl.cloneBefore({ value: fallback });
    }
  },
});
lowerTailwindForOldChromium.postcss = true;

// The compatibility view (src/compat.css, loaded only for an old TV browser or when somebody switches it on, see
// docs/frontend.md) is the only stylesheet that is lowered. Every other one, index.css included, is left as Tailwind
// wrote it, so a modern browser gets exactly what it always did. Vite hands PostCSS the file's path as `from`.
const COMPAT_STYLESHEET = /[\\/]compat\.css(\?|$)/;

const onlyForCompatView = (plugins) => ({
  postcssPlugin: 'only-for-compat-view',
  async Once(root, { result }) {
    if (!COMPAT_STYLESHEET.test(result.opts.from ?? '')) return;
    await postcss(plugins).process(root, { from: result.opts.from });
  },
});

// Tailwind v4 emits @layer, oklch() and color-mix(), which Chromium before 99 drops whole, so every utility class
// and the preflight reset vanish. postcss-preset-env lowers the colours; the plugin above flattens the layers.
const config = {
  plugins: [
    onlyForCompatView([
      postcssPresetEnv({
        browsers: ['chrome >= 79'],
        features: { 'cascade-layers': false },
      }),
      lowerTailwindForOldChromium(),
    ]),
  ],
};

export default config;
