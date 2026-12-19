import { cp, mkdir } from "node:fs/promises";
import { join } from "node:path";
export async function build(out = "dist") {
  const result = await Bun.build({
    entrypoints: ["src/main.jsx"],
    write: false,
    target: "browser",
    minify: true,
    define: { "process.env.NODE_ENV": JSON.stringify("production") },
    naming: "[name]-[hash].[ext]",
  });
  if (!result.success) throw new AggregateError(result.logs, "Build failed");
  await mkdir(out, { recursive: true });
  let html = await Bun.file("index.html").text();
  for (const asset of result.outputs) {
    const file = asset.path.split("/").pop();
    await Bun.write(join(out, file), asset);
    if (file.endsWith(".js"))
      html = html.replace("./src/main.jsx", "./" + file);
    if (file.endsWith(".css"))
      html = html.replace(
        "</head>",
        `<link rel="stylesheet" href="./${file}"></head>`,
      );
  }
  await cp("flower.svg", join(out, "flower.svg"));
  const list = await Bun.file("patterns/patterns.json").json();
  for (const file of ["patterns.json", ...list.map((e) => e.file)])
    await Bun.write(
      join(out, "patterns", file),
      Bun.file(join("patterns", file)),
    );
  await Bun.write(join(out, "index.html"), html);
}
if (import.meta.main) await build();
