const canUseCookies = () => {
  return typeof window !== "undefined" && navigator.cookieEnabled;
};

const getExpirationDate = (expiresInDays: number) => {
  const d = new Date();
  d.setTime(d.getTime() + expiresInDays * 24 * 60 * 60 * 1000);

  return "; expires=" + d.toUTCString();
};

const EXPIRED = "; expires=Thu, 01 Jan 1970 00:00:00 GMT";

/**
 * Get all cookies as key/value pairs.
 *
 * If the same name is present more than once (cookies set on different
 * paths), the first one wins. Browsers list cookies with the most specific
 * path first, so this matches the cookie the browser itself would prefer.
 */
export const getCookies = (): { [key: string]: string } => {
  if (!canUseCookies()) return {};

  const cookies = document.cookie?.trim();

  const cookiesObj: { [key: string]: string } =
    cookies.length > 0
      ? cookies.split(";").reduce((obj, val) => {
          const parts = val.split("=");
          const key = parts[0].trim();
          const value = parts[1].trim();
          if (Object.prototype.hasOwnProperty.call(obj, key)) return obj;
          return {
            ...obj,
            [key]: value,
          };
        }, {} as { [key: string]: string })
      : {};

  return cookiesObj;
};

/**
 * Get every value stored under a cookie name, in the order the browser lists
 * them: most specific path first, the site-wide ("/") copy last.
 */
export const getCookieValues = (key: string): string[] => {
  if (!canUseCookies()) return [];

  const cookies = document.cookie?.trim();
  if (!cookies) return [];

  return cookies
    .split(";")
    .map((val) => val.split("="))
    .filter((parts) => parts[0].trim() === key)
    .map((parts) => (parts[1] || "").trim());
};

/**
 * Get cookie value by key
 */
export const getCookieValue = (key: string): string => {
  const cookies = getCookies();
  return cookies[key];
};

/**
 * Clear cookie value by key
 */
export const clearCookie = (key: string, path: string = "/") => {
  if (!canUseCookies()) return;

  document.cookie = `${key} = ${EXPIRED}; path = ${path}`;
};

/**
 * Clear copies of a cookie that were set without an explicit path, and so
 * were scoped by the browser to a folder of the current page
 * (e.g. "/blog" when set on "/blog/post"). The site-wide ("/") copy is kept.
 */
export const clearFolderCookies = (key: string) => {
  if (!canUseCookies()) return;

  const segments = window.location.pathname.split("/").filter(Boolean);
  for (let i = 1; i <= segments.length; i++) {
    clearCookie(key, "/" + segments.slice(0, i).join("/"));
  }
};

/**
 * Set cookie value. The cookie applies to the whole site ("/") unless
 * another path is given.
 */
export const setCookieValue = (
  key: string,
  value: string,
  expiresInDays?: number,
  path: string = "/"
): void => {
  if (typeof window === "undefined") return;

  // Check browser cookies enables
  if (!navigator.cookieEnabled) return;

  const cookiePath = `; path = ${path}`;
  const expiration =
    expiresInDays === 0 ? "" : getExpirationDate(expiresInDays || 1);

  document.cookie = `${key} = ${value}${expiration}${cookiePath}`;
};

/**
 * Marks that a cookie has been saved site-wide by this version of the
 * library. Older versions saved without a path, leaving folder-level copies
 * whose age cannot be read back; once this marker exists, the site-wide copy
 * is known to hold the visitor's latest choice.
 */
const siteWideMarkerKey = (key: string) => `${key}/site-wide`;

const canUseStorage = (): boolean => {
  try {
    const probe = "@Zengenti/Cookie/Control/probe";
    window.localStorage.setItem(probe, "1");
    window.localStorage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
};

const hasSiteWideMarker = (key: string): boolean => {
  try {
    return window.localStorage.getItem(siteWideMarkerKey(key)) === "1";
  } catch {
    return false;
  }
};

const setSiteWideMarker = (key: string) => {
  try {
    window.localStorage.setItem(siteWideMarkerKey(key), "1");
  } catch {
    // Storage unavailable (e.g. blocked); see readSiteWideCookie
  }
};

/**
 * Save a cookie site-wide, removing any folder-level copies visible from the
 * current page.
 */
export const saveSiteWideCookie = (
  key: string,
  value: string,
  expiresInDays?: number
) => {
  if (!canUseCookies()) return;

  clearFolderCookies(key);
  setCookieValue(key, value, expiresInDays);
  setSiteWideMarker(key);
};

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
export const readSiteWideCookie = (
  key: string,
  expiresInDays?: number
): string | undefined => {
  const values = getCookieValues(key);
  if (values.length === 0) return undefined;

  if (!hasSiteWideMarker(key)) {
    const value = values[0];
    if (values.length > 1 || canUseStorage()) {
      saveSiteWideCookie(key, value, expiresInDays);
    }
    return value;
  }

  // The site-wide copy is listed last. If it has expired, the last copy is
  // the shallowest folder copy, which is then written back site-wide.
  const value = values[values.length - 1];
  clearFolderCookies(key);
  if (getCookieValues(key).length === 0) {
    setCookieValue(key, value, expiresInDays);
  }
  return value;
};
