import { createElement, useContext, type ElementType } from 'react';
import { jsx as reactJsx, jsxs as reactJsxs, Fragment } from 'react/jsx-runtime';
import { TextLocaleContext, TranslationEnabledContext } from './context';
import { formatNumber, localizeText } from './text';

// Localize text at the React host boundary, including the imported game's
// legacy RO/EN literals. Do not mutate the DOM, translate input values, CSS,
// URLs, identifiers, map credits, or component props/data.
export function LocalizedHost({ tag, originalProps }: { tag: ElementType; originalProps: Record<string, any> }) {
  const language = useContext(TextLocaleContext);
  const enabled = useContext(TranslationEnabledContext);
  if (originalProps.translate === 'no') return createElement(
    TranslationEnabledContext.Provider, { value: false }, createElement(tag, originalProps),
  );
  if (!enabled || tag === 'script' || tag === 'style') {
    return createElement(tag, originalProps);
  }
  const text = (child: any): any => typeof child === 'string'
    ? localizeText(child, language)
    : typeof child === 'number' ? formatNumber(child, language)
    : Array.isArray(child) ? child.map(text) : child;
  const props: Record<string, any> = { ...originalProps, children: text(originalProps.children) };
  for (const name of ['title', 'aria-label', 'placeholder', 'alt']) {
    if (typeof originalProps[name] === 'string') props[name] = localizeText(originalProps[name], language);
  }
  const children = props.children;
  delete props.children;
  return createElement(tag, props, ...(Array.isArray(children) ? children : [children]));
}

function localized(factory: typeof reactJsx, type: any, props: any, key?: any) {
  return typeof type === 'string' && props
    ? factory(LocalizedHost, { tag: type, originalProps: props }, key)
    : factory(type, props, key);
}
export const jsx: typeof reactJsx = (type, props, key) => localized(reactJsx, type, props, key);
export const jsxs: typeof reactJsxs = (type, props, key) => localized(reactJsxs, type, props, key);
export { Fragment };
export { TextLocaleContext } from './context';
