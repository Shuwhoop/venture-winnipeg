import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
  {
    rules: {
      // Existing client state hydration patterns predate this React rule.
      // Keep the debt visible while allowing the repository-wide check to run.
      "react-hooks/set-state-in-effect": "warn"
    }
  }
]);
