/*
 * For a detailed explanation regarding each configuration property and type check, visit:
 * https://jestjs.io/docs/configuration
 */

export default {
  // jsdom gives a real cookie jar (paths, expiry) and localStorage
  testEnvironment: "jsdom",
  testEnvironmentOptions: { url: "https://example.com/" },
  transform: {
    "^.+\\.tsx?$": [
      "ts-jest",
      {
        tsconfig: {
          jsx: "react",
          esModuleInterop: true,
          allowSyntheticDefaultImports: true,
          strict: true,
          skipLibCheck: true,
          types: ["jest", "node"],
        },
      },
    ],
  },
  testPathIgnorePatterns: ["/node_modules/", "dist"],
};
