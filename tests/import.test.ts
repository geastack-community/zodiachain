import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import defaultPlugin, { geatscPlugin, zodiachainPlugin } from '../src/index'
import { loadCliPlugins } from '@geastack/compiler/dist/plugins/load.js'
import { fileURLToPath } from 'node:url'

function createTransformer() {
  const plugin = zodiachainPlugin().instantiate(new Map())
  return (source: string, fileName = 'src/index.ts') =>
    plugin.transformSource?.({ fileName, text: source }) ?? null
}

function transform(source: string) {
  return createTransformer()(source)
}

describe('Gea import compatibility transform', () => {
  it('exports a factory recognized by the geatsc plugin loader', () => {
    assert.equal(geatscPlugin, zodiachainPlugin)
    assert.equal(defaultPlugin, zodiachainPlugin)
  })

  it('loads and validates the plugin through the real GeaStack CLI plugin loader', async () => {
    const entry = fileURLToPath(new URL('../src/index.ts', import.meta.url))
    const plugins = await loadCliPlugins([entry])
    const loaded = plugins.find((plugin) => plugin.name === '@geastack-community/zodiachain')

    assert.ok(loaded)
    const instance = loaded.instantiate(new Map())
    assert.equal(typeof instance.transformSource, 'function')

    const transformed = instance.transformSource?.({
      fileName: 'src/loader-integration.ts',
      text: "import { Component } from '@geajs/core'",
    })
    assert.ok(transformed)
    assert.ok(transformed.includes('@geastack/core'))
  })

  it('creates an instance with the required GeaStack compiler plugin hooks', () => {
    const instance = zodiachainPlugin().instantiate(new Map())

    assert.equal(typeof instance.producers, 'function')
    assert.equal(typeof instance.lower, 'function')
    assert.equal(typeof instance.transformSource, 'function')
    assert.equal(typeof instance.capabilities, 'object')
  })

  it('rewrites supported named imports and preserves aliases', () => {
    const output = transform(`
      import { Component as ViewBase, Store as StateBase } from '@geajs/core'
      class View extends ViewBase {}
      class State extends StateBase {}
    `)

    assert.ok(output)
    assert.match(output, /Component as ViewBase/)
    assert.match(output, /Store as StateBase/)
    assert.match(output, /from ["']@geastack\/core["']/)
    assert.doesNotMatch(output, /@geajs\/core/)
  })

  it('maps the Gea default export to its documented Component/Store facade', () => {
    const output = transform(`
      import gea from '@geajs/core'
      class View extends gea.Component {}
      const Base = gea.Store
    `)

    assert.ok(output)
    assert.ok(output.includes('const gea = {'))
    assert.match(output, /Component as _ZodiaGeaComponent/)
    assert.match(output, /Store as _ZodiaGeaStore/)
  })

  it('rejects type-only default imports instead of creating a runtime facade', () => {
    assert.throws(
      () => transform(`import type gea from '@geajs/core'`),
      (error: unknown) =>
        error instanceof Error &&
        error.message.includes('Type-only default imports from @geajs/core are not supported'),
    )
  })

  it('preserves supported type-only named imports', () => {
    const output = transform(`import type { Component } from '@geajs/core'`)

    assert.ok(output)
    assert.ok(output.includes('import type { Component }'))
    assert.ok(output.includes('@geastack/core'))
    assert.doesNotMatch(output, /const _?gea =/)
  })

  it('rejects namespace imports because the two module namespaces differ', () => {
    assert.throws(
      () => transform(`import * as gea from '@geajs/core'`),
      /Namespace imports from @geajs\/core are not supported/,
    )
  })

  it('rejects Gea exports without a GeaStack equivalent', () => {
    assert.throws(
      () => transform(`import { createRouter } from '@geajs/core'`),
      /Unsupported @geajs\/core export "createRouter"/,
    )
  })

  it('rewrites every supported Gea core import in a file', () => {
    const output = transform(`
      import { Component } from '@geajs/core'
      import { Store } from '@geajs/core'
      class View extends Component {}
      class State extends Store {}
    `)

    assert.ok(output)
    assert.equal((output.match(/@geastack\/core/g) ?? []).length, 2)
  })

  it('keeps transformation state isolated across files in one compiler instance', () => {
    const transformFile = createTransformer()
    const first = transformFile(
      `import { Component } from '@geajs/core'`,
      'src/first.ts',
    )
    const second = transformFile(
      `import { Store } from '@geajs/core'`,
      'src/second.ts',
    )

    assert.ok(first)
    assert.ok(second)
    assert.match(first, /Component/)
    assert.doesNotMatch(first, /Store/)
    assert.match(second, /Store/)
    assert.doesNotMatch(second, /Component/)
  })

  it('leaves unrelated modules untouched', () => {
    assert.equal(transform(`import { something } from './other'`), null)
  })
})
