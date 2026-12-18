import {
  clearCookie,
  clearFolderCookies,
  getCookies,
  getCookieValue,
  getCookieValues,
  readSiteWideCookie,
  saveSiteWideCookie,
  setCookieValue,
} from "../cookies";

const NAME = "@Zengenti/Cookie/Control";

/** Move the jsdom page to a new path (cookies follow the page URL) */
const visit = (path: string) => window.history.pushState({}, "", path);

/** Set a cookie the way versions <= 1.2.2 did: no path, so folder-scoped */
const setLegacyCookie = (page: string, value: string) => {
  visit(page);
  document.cookie = `${NAME} = ${value}`;
};

/** Remove every cookie and the localStorage marker between tests */
const resetCookies = () => {
  for (const page of ["/blog/deep/post", "/news/item", "/pricing", "/"]) {
    visit(page);
    for (const key of Object.keys(getCookies())) {
      clearFolderCookies(key);
      clearCookie(key);
    }
  }
  window.localStorage.clear();
  visit("/");
};

beforeEach(resetCookies);

describe("setCookieValue writes the expected cookie string", () => {
  let writes: string[];

  beforeAll(() => {
    jest.useFakeTimers({ now: 946684800000 }); // 2000-01-01
  });
  afterAll(() => {
    jest.useRealTimers();
  });

  beforeEach(() => {
    writes = [];
    const desc = Object.getOwnPropertyDescriptor(Document.prototype, "cookie")!;
    jest
      .spyOn(document, "cookie", "set")
      .mockImplementation(function (this: Document, v: string) {
        writes.push(v);
        desc.set!.call(this, v);
      });
  });
  afterEach(() => jest.restoreAllMocks());

  test("defaults to 1 day expiry on the root path", () => {
    setCookieValue("myCookie", "myValue");
    expect(writes).toEqual([
      "myCookie = myValue; expires=Sun, 02 Jan 2000 00:00:00 GMT; path = /",
    ]);
  });

  test("no expiration (session cookie) on the root path", () => {
    setCookieValue("myCookie", "myValue", 0);
    expect(writes).toEqual(["myCookie = myValue; path = /"]);
  });

  test("30 day expiration", () => {
    setCookieValue("myCookie", "myValue", 30);
    expect(writes).toEqual([
      "myCookie = myValue; expires=Mon, 31 Jan 2000 00:00:00 GMT; path = /",
    ]);
  });

  test("explicit path", () => {
    setCookieValue("myCookie", "myValue", undefined, "/path");
    expect(writes).toEqual([
      "myCookie = myValue; expires=Sun, 02 Jan 2000 00:00:00 GMT; path = /path",
    ]);
  });

  test("clearCookie expires the cookie on the given path", () => {
    clearCookie("cookieToClear", "/blog");
    expect(writes).toEqual([
      "cookieToClear = ; expires=Thu, 01 Jan 1970 00:00:00 GMT; path = /blog",
    ]);
  });
});

describe("reading cookies", () => {
  beforeEach(() => {
    ["a=value1", "b=value2", "c=anotherValue", "myCookie=cookieValue"].forEach(
      (c) => (document.cookie = c)
    );
  });

  test("getCookies returns all cookies as key/value pairs", () => {
    expect(getCookies()).toStrictEqual({
      a: "value1",
      b: "value2",
      c: "anotherValue",
      myCookie: "cookieValue",
    });
  });

  test("getCookieValue returns a single cookie", () => {
    expect(getCookieValue("c")).toBe("anotherValue");
    expect(getCookieValue("myCookie")).toBe("cookieValue");
  });

  test("cookies named like Object.prototype properties are read", () => {
    document.cookie = "toString=t";
    document.cookie = "constructor=c";
    expect(getCookieValue("toString")).toBe("t");
    expect(getCookieValue("constructor")).toBe("c");
  });

  test("getCookieValue returns undefined for a missing cookie", () => {
    expect(getCookieValue("invalid")).toBeUndefined();
  });

  test("with duplicate names, the most specific path wins", () => {
    setCookieValue("dup", "root", 1);
    visit("/blog/post");
    document.cookie = "dup=folder"; // no path: scoped to /blog

    expect(getCookieValues("dup")).toEqual(["folder", "root"]);
    expect(getCookieValue("dup")).toBe("folder");

    visit("/pricing");
    expect(getCookieValues("dup")).toEqual(["root"]);
  });
});

describe("consent cookie is site-wide (AC1, AC2)", () => {
  test("saving on a page in a folder creates one cookie for the whole site", () => {
    visit("/blog/post");
    saveSiteWideCookie(NAME, "v1", 90);
    expect(getCookieValues(NAME)).toEqual(["v1"]);

    visit("/news/item");
    expect(getCookieValues(NAME)).toEqual(["v1"]);
    visit("/");
    expect(getCookieValues(NAME)).toEqual(["v1"]);
  });

  test("saving again from another folder replaces it, no second copy", () => {
    visit("/blog/post");
    saveSiteWideCookie(NAME, "v1", 90);
    visit("/news/item");
    saveSiteWideCookie(NAME, "v2", 90);

    for (const page of ["/blog/post", "/news/item", "/"]) {
      visit(page);
      expect(getCookieValues(NAME)).toEqual(["v2"]);
      expect(readSiteWideCookie(NAME, 90)).toBe("v2");
    }
  });
});

describe("cleaning up folder cookies from older versions (AC7)", () => {
  test("saving removes folder copies above the current page", () => {
    setCookieValue(NAME, "root", 90);
    setLegacyCookie("/blog/post", "blog");
    setLegacyCookie("/blog/deep/post", "deep");

    visit("/blog/deep/post");
    expect(getCookieValues(NAME)).toEqual(["deep", "blog", "root"]);

    saveSiteWideCookie(NAME, "new", 90);
    expect(getCookieValues(NAME)).toEqual(["new"]);
  });

  test("before any new-version save, the folder copy is the latest choice and is moved site-wide", () => {
    setCookieValue(NAME, "root", 90); // e.g. accepted on the home page
    setLegacyCookie("/blog/post", "blog"); // then changed on a blog page

    visit("/blog/post");
    expect(readSiteWideCookie(NAME, 90)).toBe("blog");
    expect(getCookieValues(NAME)).toEqual(["blog"]);

    visit("/pricing");
    expect(getCookieValues(NAME)).toEqual(["blog"]);
  });

  test("after a new-version save elsewhere, old folder copies are removed on load and the new choice is read", () => {
    setLegacyCookie("/blog/post", "old"); // old folder cookie for /blog

    visit("/pricing");
    saveSiteWideCookie(NAME, "new", 90); // changed on /pricing with the new version

    visit("/blog/post");
    expect(getCookieValues(NAME)).toEqual(["old", "new"]);
    expect(readSiteWideCookie(NAME, 90)).toBe("new");
    expect(getCookieValues(NAME)).toEqual(["new"]);
  });

  test("a lone folder cookie from an older version is moved site-wide", () => {
    setLegacyCookie("/blog/post", "blog"); // only ever saved on a blog page

    visit("/pricing");
    expect(getCookieValues(NAME)).toEqual([]);

    visit("/blog/post");
    expect(readSiteWideCookie(NAME, 90)).toBe("blog");

    visit("/pricing");
    expect(getCookieValues(NAME)).toEqual(["blog"]);
  });

  test("once saved by this version, a single site-wide cookie is not rewritten", () => {
    saveSiteWideCookie(NAME, "only", 90);
    visit("/blog/post");
    const write = jest.spyOn(document, "cookie", "set");
    expect(readSiteWideCookie(NAME, 90)).toBe("only");
    expect(write.mock.calls.some(([v]) => v.includes("only"))).toBe(false);
    write.mockRestore();
  });

  test("if the site-wide copy has expired and one folder copy is left, it is restored site-wide", () => {
    saveSiteWideCookie(NAME, "new", 90);
    setLegacyCookie("/blog/post", "a");
    clearCookie(NAME); // site-wide copy expires

    visit("/blog/post");
    expect(getCookieValues(NAME)).toEqual(["a"]);
    expect(readSiteWideCookie(NAME, 90)).toBe("a");
    visit("/pricing");
    expect(getCookieValues(NAME)).toEqual(["a"]);
  });

  test("if the site-wide copy has expired, the folder value is kept site-wide", () => {
    saveSiteWideCookie(NAME, "new", 90);
    setLegacyCookie("/blog/post", "a");
    setLegacyCookie("/blog/deep/post", "b");
    clearCookie(NAME); // site-wide copy expires

    visit("/blog/deep/post");
    expect(readSiteWideCookie(NAME, 90)).toBe("a");
    visit("/pricing");
    expect(getCookieValues(NAME)).toEqual(["a"]);
  });

  test("without localStorage, a lone cookie is not re-saved on every load", () => {
    setCookieValue(NAME, "only", 90);
    jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const write = jest.spyOn(document, "cookie", "set");
    expect(readSiteWideCookie(NAME, 90)).toBe("only");
    expect(write).not.toHaveBeenCalled();
    jest.restoreAllMocks();
  });

  test("no cookie reads as undefined", () => {
    expect(readSiteWideCookie(NAME, 90)).toBeUndefined();
  });
});
