# @talonlabs/bvakit-core

Zero-runtime-dependency QA matrix generator used by the `bvakit` CLI, MCP server, and web UI.

```ts
import { generateMatrix, generateFormKiller, fromSchema } from "@talonlabs/bvakit-core";

generateMatrix("idcard", { seed: 42, mode: "boundary" });
generateFormKiller({ seed: 42, mode: "matrix" });
fromSchema(
  { type: "object", required: ["email"], properties: { email: { type: "string", format: "email" } } },
  { seed: 42, mode: "invalid" },
);
```

See the repository root README for usage.
