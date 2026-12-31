// src/client.tsx → client/index.js: the page, against the host's own React.
import { dirOf, dispatchClientBuild } from "@dispatch/plugin-sdk/vite";

export default dispatchClientBuild({ root: dirOf(import.meta.url), entry: "src/client.tsx" });
