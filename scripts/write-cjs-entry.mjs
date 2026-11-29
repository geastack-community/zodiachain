import { writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const directory = dirname(fileURLToPath(import.meta.url))
const output = join(directory, '..', 'dist', 'index.cjs')

// The GeaStack CLI dynamically imports the path returned by createRequire.
// For a CommonJS entry, Node exposes module.exports as the namespace default.
// Export the plugin object itself so the CLI sees the same shape as the ESM
// factory after instantiation.
await writeFile(output, "module.exports = require('./index.bundle.cjs').default()\\n")
