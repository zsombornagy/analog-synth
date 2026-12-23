declare const __APP_VERSION__: string;
declare const __BUILD_COMMIT__: string;

/** Set from package.json at build time; see CHANGELOG.md. */
export const VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev';
export const COMMIT = typeof __BUILD_COMMIT__ === 'string' ? __BUILD_COMMIT__ : '';
