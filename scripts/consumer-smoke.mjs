import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const root = resolve(fileURLToPath(new URL('..', import.meta.url)))
const temp = await mkdtemp(join(tmpdir(), 'zodiachain-consumer-'))
const pnpm = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm'

function run(args, cwd) {
  const result = spawnSync(pnpm, args, {
    cwd,
    encoding: 'utf8',
    stdio: 'inherit',
    shell: process.platform === 'win32',
  })
  if (result.error) throw result.error
  if (result.status !== 0) {
    throw new Error(`pnpm ${args.join(' ')} failed with exit code ${result.status}`)
  }
}

try {
  run(['pack', '--pack-destination', temp], root)
  const tarball = (await readdir(temp)).find((name) => name.endsWith('.tgz'))
  assert.ok(tarball, 'pnpm pack must produce a package tarball')

  const consumer = join(temp, 'consumer')
  const source = join(consumer, 'src')
  const output = join(consumer, 'dist')
  const packagePath = join(temp, tarball)

  await mkdir(source, { recursive: true })
  await writeFile(
    join(consumer, 'package.json'),
    JSON.stringify({
      private: true,
      type: 'module',
      dependencies: {
        '@geastack-community/zodiachain': `file:${packagePath}`,
        '@geastack/compiler': '1.0.69',
        '@geastack/core': '0.1.43',
        '@geastack/host': '0.1.18',
      },
    }, null, 2) + '\n',
  )
  await writeFile(
    join(source, 'main.ts'),
    "import { Component } from '@geajs/core'\nexport class ConsumerComponent extends Component {}\n",
  )

  run(['install', '--no-frozen-lockfile'], consumer)

  // A compiler plugin must use the host compiler's public plugin API. Keeping
  // the compiler as a peer dependency prevents a second, incompatible copy
  // from being resolved from inside the plugin package.
  const consumerRequire = createRequire(join(consumer, 'package.json'))
  const loadedPlugin = consumerRequire('@geastack-community/zodiachain')
  assert.equal(loadedPlugin.name, '@geastack-community/zodiachain', 'CommonJS entry must expose a CLI-loadable plugin object')
  const pluginEntry = consumerRequire.resolve('@geastack-community/zodiachain')
  const pluginRequire = createRequire(pluginEntry)
  assert.equal(
    pluginRequire.resolve('@geastack/compiler/dist/plugins/model.js'),
    consumerRequire.resolve('@geastack/compiler/dist/plugins/model.js'),
    'ZodiaChain must resolve the same compiler plugin API as the consumer CLI',
  )

  run([
    'exec',
    'geatsc',
    'compile',
    'src/main.ts',
    '--no-project',
    '--out-dir',
    'dist',
    '--plugin',
    '@geastack-community/zodiachain',
  ], consumer)

  const generated = await readdir(output)
  assert.ok(generated.some((name) => name.endsWith('.cpp')), 'compiler must emit C++ output')
  assert.ok(generated.includes('geatsc-sources.txt'), 'compiler must emit its source manifest')
  console.log('Consumer package smoke test passed.')
} finally {
  await rm(temp, { recursive: true, force: true })
}
