import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import defaultPlugin, { geatscPlugin, zodiachainPlugin } from '../src/index'

function transform(source: string) {
  const plugin = zodiachainPlugin().instantiate(new Map())
  return plugin.transformSource?.({ fileName: 'src/index.ts', text: source }) ?? null
}

describe('Gea import compatibility transform', () => {
  it('exports a factory recognized by the geatsc plugin loader', () => {
    assert.equal(geatscPlugin, zodiachainPlugin)
    assert.equal(defaultPlugin, zodiachainPlugin)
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
    assert.match(output, /from ["']@geastack\\/core["']/)
    assert.doesNotMatch(output, /@geajs\\/core/)
  })

  it('maps the Gea default export to its documented Component/Store facade', () => {
    const output = transform(`
      import gea from '@geajs/core'
      class View extends gea.Component {}
      const Base = gea.Store
    `)

    assert.ok(output)
    assert.match(output, /const gea = \{ Component: _ZodiaGeaComponent, Store: _ZodiaGeaStore \}/)
    assert.match(output, /Component as _ZodiaGeaComponent/)
    assert.match(output, /Store as _ZodiaGeaStore/)
  })

  it('rejects namespace imports because the two module namespaces differ', () => {
    assert.throws(
      () => transform(`import * as gea from '@geajs/core'`),
      /Namespace imports from @geajs\\/core are not supported/,
    )
  })

  it('rejects Gea exports without a GeaStack equivalent', () => {
    assert.throws(
      () => transform(`import { createRouter } from '@geajs/core'`),
      /Unsupported @geajs\\/core export "createRouter"/,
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
    assert.equal((output.match(/@geastack\\/core/g) ?? []).length, 2)
  })

  it('leaves unrelated modules untouched', () => {
    assert.equal(transform(`import { something } from './other'`), null)
  })
})
