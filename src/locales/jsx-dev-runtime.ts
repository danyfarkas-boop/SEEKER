import { jsxDEV as reactJsxDEV } from 'react/jsx-dev-runtime';
import { LocalizedHost } from './jsx-runtime';
export { Fragment } from 'react/jsx-runtime';
export const jsxDEV: typeof reactJsxDEV = (type, props, key, isStaticChildren, source, self) =>
  typeof type === 'string' && props
    ? reactJsxDEV(LocalizedHost, { tag: type, originalProps: props }, key, false, source, self)
    : reactJsxDEV(type, props, key, isStaticChildren, source, self);
