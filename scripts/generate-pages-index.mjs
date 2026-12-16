import { copyFile, mkdir, readdir, rm, stat, writeFile } from "node:fs/promises";
import { join, relative, resolve } from "node:path";

const source = resolve(process.argv[2] ?? ".");
const output = resolve(process.argv[3] ?? ".pages-dist");
const excluded = new Set([
  ".git",
  ".github",
  ".pages-dist",
  "node_modules",
  "scripts",
  "package.json",
  "package-lock.json",
  ".gitignore",
]);

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(1)} GB`;
}

function encodeSegment(value) {
  return value.split("/").map(encodeURIComponent).join("/");
}

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });

async function copyDirectory(sourceDirectory, outputDirectory) {
  const entries = await readdir(sourceDirectory, { withFileTypes: true });

  for (const entry of entries) {
    if (excluded.has(entry.name) || entry.name.startsWith(".")) continue;

    const sourcePath = join(sourceDirectory, entry.name);
    const outputPath = join(outputDirectory, entry.name);

    if (entry.isDirectory()) {
      await mkdir(outputPath, { recursive: true });
      await copyDirectory(sourcePath, outputPath);
    } else if (entry.isFile()) {
      await copyFile(sourcePath, outputPath);
    }
  }
}

await copyDirectory(source, output);

async function generate(directory, relativeDirectory = "") {
  const entries = await readdir(directory, { withFileTypes: true });
  const directories = entries
    .filter((entry) => entry.isDirectory() && !excluded.has(entry.name) && !entry.name.startsWith("."))
    .sort((a, b) => a.name.localeCompare(b.name));
  const files = entries
    .filter((entry) => entry.isFile() && entry.name !== "index.html")
    .sort((a, b) => a.name.localeCompare(b.name));

  const hasIndex = entries.some((entry) => entry.isFile() && entry.name === "index.html");

  if (!hasIndex) {
    const rows = [];
    if (relativeDirectory) {
      rows.push('<tr><td><a href="../">../</a></td><td>Directory</td><td>-</td></tr>');
    }

    for (const directoryEntry of directories) {
      rows.push(
        `<tr><td><a href="${encodeSegment(directoryEntry.name)}/">${escapeHtml(directoryEntry.name)}/</a></td><td>Directory</td><td>-</td></tr>`,
      );
    }

    for (const fileEntry of files) {
      const filePath = join(directory, fileEntry.name);
      const fileStats = await stat(filePath);
      const modified = fileStats.mtime.toISOString().slice(0, 16).replace("T", " ");
      rows.push(
        `<tr><td><a href="${encodeSegment(fileEntry.name)}">${escapeHtml(fileEntry.name)}</a></td><td>${formatSize(fileStats.size)}</td><td><time datetime="${fileStats.mtime.toISOString()}">${modified} UTC</time></td></tr>`,
      );
    }

    const titlePath = relativeDirectory ? `/${relativeDirectory}` : "/";
    const page = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Index ${escapeHtml(titlePath)}</title>
  <style>
    :root { color-scheme: dark; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
    * { box-sizing: border-box; }
    body { margin: 0; background: #111827; color: #e5e7eb; }
    main { width: min(960px, calc(100% - 32px)); margin: 32px auto; }
    h1 { margin: 0 0 20px; font-size: 18px; color: #93c5fd; }
    table { width: 100%; border-collapse: collapse; background: #1f2937; }
    th, td { padding: 10px 12px; border-bottom: 1px solid #374151; text-align: left; }
    th { color: #9ca3af; font-size: 12px; text-transform: uppercase; }
    td:nth-child(2), td:nth-child(3), th:nth-child(2), th:nth-child(3) { white-space: nowrap; }
    a { color: #60a5fa; text-decoration: none; }
    a:hover { text-decoration: underline; }
    @media (max-width: 640px) {
      th:nth-child(3), td:nth-child(3) { display: none; }
      main { width: calc(100% - 24px); margin: 24px auto; }
    }
  </style>
</head>
<body>
  <main>
    <h1>Index of ${escapeHtml(titlePath)}</h1>
    <table>
      <thead><tr><th>Name</th><th>Size</th><th>Modified</th></tr></thead>
      <tbody>${rows.join("\n")}</tbody>
    </table>
  </main>
</body>
</html>
`;

    await writeFile(join(directory, "index.html"), page);
  }

  for (const directoryEntry of directories) {
    const childRelative = relativeDirectory
      ? `${relativeDirectory}/${directoryEntry.name}`
      : directoryEntry.name;
    await generate(join(directory, directoryEntry.name), childRelative);
  }
}

await generate(output);

console.log(`Generated directory listings in ${relative(resolve("."), output) || "."}`);
