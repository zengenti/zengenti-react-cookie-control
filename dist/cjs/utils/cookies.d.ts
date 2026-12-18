/**
 * Get all cookies as key/value pairs.
 *
 * If the same name is present more than once (cookies set on different
 * paths), the first one wins. Browsers list cookies with the most specific
 * path first, so this matches the cookie the browser itself would prefer.
 */
export declare const getCookies: () => {
    [key: string]: string;
};
/**
 * Get every value stored under a cookie name, in the order the browser lists
 * them: most specific path first, the site-wide ("/") copy last.
 */
export declare const getCookieValues: (key: string) => string[];
/**
 * Get cookie value by key
 */
export declare const getCookieValue: (key: string) => string;
/**
 * Clear cookie value by key
 */
export declare const clearCookie: (key: string, path?: string) => void;
/**
 * Clear copies of a cookie that were set without an explicit path, and so
 * were scoped by the browser to a folder of the current page
 * (e.g. "/blog" when set on "/blog/post"). The site-wide ("/") copy is kept.
 */
export declare const clearFolderCookies: (key: string) => void;
/**
 * Set cookie value. The cookie applies to the whole site ("/") unless
 * another path is given.
 */
export declare const setCookieValue: (key: string, value: string, expiresInDays?: number, path?: string) => void;
/**
 * Save a cookie site-wide, removing any folder-level copies visible from the
 * current page.
 */
export declare const saveSiteWideCookie: (key: string, value: string, expiresInDays?: number) => void;
/**
 * Read a site-wide cookie, moving copies left by older versions of the
 * library (saved without a path, so scoped to a folder) to the whole site.
 *
 * - Not yet saved by this version: every copy came from an older version.
 *   The most specific copy is taken as the latest choice, as older versions
 *   only created a folder copy when a visitor saved on a page in that folder.
 *   It is saved site-wide and the folder copies are deleted. This happens
 *   once per browser, and also moves a lone folder copy so it applies on
 *   every page.
 * - Saved by this version before: the site-wide copy is the latest choice.
 *   Any folder copies are deleted. If the site-wide copy has expired, the
 *   remaining folder value is written back site-wide.
 *
 * If localStorage is unavailable the marker cannot be kept, so a lone copy
 * is left as it is rather than re-saved (and its expiry extended) on every
 * page load; duplicates are still resolved in favour of the most specific.
 */
export declare const readSiteWideCookie: (key: string, expiresInDays?: number) => string | undefined;
