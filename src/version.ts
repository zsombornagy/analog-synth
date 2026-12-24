declare const __APP_VERSION__: string;
declare const __BUILD_COMMIT__: string;

/** Set from package.json at build time; see CHANGELOG.md. */
export const VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev';
export const COMMIT = typeof __BUILD_COMMIT__ === 'string' ? __BUILD_COMMIT__ : '';

declare const __PREVIEW__: boolean;

/** Whether this is the next version, published at /preview/ to try out. */
export const PREVIEW = typeof __PREVIEW__ === 'boolean' && __PREVIEW__;

/** Names a place in the browser's storage. The preview shares the site's storage, so it uses its own names and leaves your songs alone. */
export const storageKey = (name: string) => `${PREVIEW ? 'afterglow-preview' : 'afterglow'}.${name}`;
