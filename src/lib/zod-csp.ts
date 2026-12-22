import { z } from "zod";

// Zod compiles its schemas with `new Function`, which a strict Content-Security-Policy refuses and
// reports as a violation. Imported first in src/main.tsx, before any schema is used.
z.config({ jitless: true });
