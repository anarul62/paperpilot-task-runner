import { jsxDEV as reactJsxDEV, Fragment } from 'react/jsx-dev-runtime';
import { localizeType, componentProps } from './jsx-runtime';
export { Fragment };
export type { JSX } from 'react/jsx-dev-runtime';
export const jsxDEV: typeof reactJsxDEV = (type, props, key, isStatic, source, self) =>
  reactJsxDEV(localizeType(type), componentProps(type, props), key, isStatic, source, self);