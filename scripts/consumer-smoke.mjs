import assert from 'node:assert/strict'
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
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

  const rootManifest = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
  const consumer = join(temp, 'consumer')
  const source = join(consumer, 'src')
  const output = join(consumer, 'dist')
  const packagePath = join(temp, tarball)

  await import('node:fs/promises').then(({ mkdir }) => mkdir(source, { recursive: true }))
  await writeFile(
    join(consumer, 'package.json'),
    JSON.stringify({
      private: true,
      type: 'module',
      dependencies: {
        '@geastack-community/zodiachain': `file:${packagePath}`,
        '@geastack/compiler': '1.0.46',
        '@geastack/core': '0.1.43',
      },
    }, null, 2) + '\n',
  )
  await writeFile(
    join(source, 'main.ts'),
    "import { Component } from '@geajs/core'\nexport class ConsumerComponent extends Component {}\n",
  )

  run(['install', '--no-frozen-lockfile'], consumer)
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
