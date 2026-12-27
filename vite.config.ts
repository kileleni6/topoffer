// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

export default defineConfig({
  vite: {
    plugins: [{
      name: "topoffer-locale-chunks",
      resolveId(id) {
        if (/^virtual:topoffer-locale\/[a-z]+$/.test(id)) return "\0" + id;
        return null;
      },
      load(id) {
        if (!id.startsWith("\0virtual:topoffer-locale/")) return;
        const file = resolve("src/lib/translations.generated.json");
        this.addWatchFile(file);
        const catalogs = JSON.parse(readFileSync(file, "utf8"));
        return "export default " + JSON.stringify(catalogs[id.slice(id.lastIndexOf("/") + 1)] ?? {});
      },
    }],
  },
  nitro: {
    // The wrapper forwards this Nitro option but omits it from its public type.
    cloudflare: {
      wrangler: { name: "topoffer", keep_vars: true },
    } as { nodeCompat?: boolean; wrangler: { name: string; keep_vars: boolean } },
  },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});
