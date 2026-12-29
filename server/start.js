// The same server, for hosts that ask for a JavaScript file to start, such as Hostinger. They may
// load it with `require` and from any folder, which index.ts does not take.
import { fileURLToPath } from "node:url";

process.chdir(fileURLToPath(new URL("..", import.meta.url)));
void import("./index.ts");
