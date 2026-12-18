import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import withCookieProvider from "../withCookieProvider";
import { ToggleCookieModal } from "../ToggleCookieModal";
import { getCookieValues, setCookieValue } from "../../utils/cookies";

// jsdom has no layout, so focus-trap finds no tabbable nodes; not under test here
jest.mock("focus-trap-react", () => ({
  FocusTrap: ({ children }: { children: React.ReactNode }) => children,
}));

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const NAME = "@Zengenti/Cookie/Control";
const NONE = { analytics: false, advertising: false, functional: false, marketing: false };

const config: any = {
  essential: { name: "Necessary", description: "", cookies: [], required: true },
  analytical: { name: "Analytical", description: "", cookies: [] },
  marketing: { name: "Marketing", description: "", cookies: [] },
};

const App = withCookieProvider({ config, popup: { text: "" } })(() => (
  <ToggleCookieModal />
));

let container: HTMLDivElement;
let root: Root;

const saved = () => getCookieValues(NAME).map((v) => JSON.parse(v));

const openModal = () =>
  act(() => {
    container
      .querySelector<HTMLButtonElement>('[aria-label="Open cookie preferences"]')!
      .click();
  });

const toggle = (key: string) =>
  act(() => {
    document.querySelector<HTMLInputElement>(`#cookie-category-${key}`)!.click();
  });

beforeEach(() => {
  window.localStorage.clear();
  setCookieValue(NAME, JSON.stringify(NONE), 90);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root.render(<App />));
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const expected = { ...NONE, analytics: true, marketing: true };

test("Escape saves the toggled preferences (AC3)", () => {
  openModal();
  toggle("analytical");
  toggle("marketing");
  act(() => {
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  });
  expect(saved()).toEqual([expected]);
  expect(document.querySelector(".cookie-sidebar")).toBeNull();
});

test("clicking outside the modal saves the toggled preferences (AC4)", () => {
  openModal();
  toggle("analytical");
  toggle("marketing");
  act(() => {
    document
      .querySelector(".cookie-sidebar-overlay")!
      .dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  });
  expect(saved()).toEqual([expected]);
  expect(document.querySelector(".cookie-sidebar")).toBeNull();
});

test("Save preferences saves the toggled preferences (AC5)", () => {
  openModal();
  toggle("analytical");
  toggle("marketing");
  act(() => {
    document.querySelector<HTMLButtonElement>(".cookie-sidebar-save")!.click();
  });
  expect(saved()).toEqual([expected]);
});

test("closing with nothing toggled leaves preferences unchanged (AC6)", () => {
  openModal();
  act(() => {
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  });
  expect(saved()).toEqual([NONE]);
});
