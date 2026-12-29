import "@testing-library/jest-dom/vitest";

if (!process.env["DATABASE_URL"]) {
  process.env["DATABASE_URL"] = "postgresql://test:test@127.0.0.1:5432/test";
}
if (!process.env["BETTER_AUTH_SECRET"]) {
  process.env["BETTER_AUTH_SECRET"] = "test-only-secret-with-at-least-32-characters";
}

Object.defineProperty(window, "scrollTo", {
  writable: true,
  value: () => {},
});

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => {},
  }),
});
