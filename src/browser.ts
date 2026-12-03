/**
 * The WebExtension API under one name. Firefox exposes promise-based `browser`, Chrome exposes
 * `chrome` (promise-based for the calls used here in Manifest V3).
 */
declare const browser: typeof chrome | undefined;

export const ext: typeof chrome = typeof browser !== 'undefined' ? browser : chrome;
