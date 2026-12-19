import { watch } from "node:fs";
import { build } from "./build.js";
import { resolve, sep } from "node:path";
export function serve(folder, port = 0, base = "/") {
  const root = resolve(folder);
  return Bun.serve({
    hostname: "127.0.0.1",
    port,
    fetch(req) {
      const path = new URL(req.url).pathname;
      if (!path.startsWith(base)) return new Response(null, { status: 404 });
      const filename = resolve(root, path.slice(base.length) || "index.html");
      if (!filename.startsWith(root + sep))
        return new Response(null, { status: 403 });
      return new Response(Bun.file(filename));
    },
  });
}
if (import.meta.main) {
  await build();
  let timer;
  for (const file of ["src", "index.html", "patterns", "flower.svg"])
    watch(file, () => {
      clearTimeout(timer);
      timer = setTimeout(
        () =>
          build()
            .then(() => console.log("Rebuilt"))
            .catch(console.error),
        100,
      );
    });
  console.log(serve("dist", Number(process.env.PORT || 5173)).url.href);
}
