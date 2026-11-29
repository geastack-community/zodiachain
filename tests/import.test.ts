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

  it('rewrites Gea core imports while preserving their imported bindings', () => {
    const output = transform(`
      import { Component, Store } from '@geajs/core'
      class View extends Component {
        template() {
          return <div>static</div>
        }
      }
      class State extends Store {}
    `)

    assert.ok(output)
    assert.match(output, /import \{ Component, Store \} from ["']@geastack\/core["']/)
    assert.doesNotMatch(output, /@geajs\/core/)
  })

  it('rewrites every Gea core import in a file', () => {
    const output = transform(`
      import { Component } from '@geajs/core'
      import { Store } from '@geajs/core'
      class View extends Component {
        template() {
          return <div>static</div>
        }
      }
      class State extends Store {}
    `)

    assert.ok(output)
    assert.equal((output.match(/@geastack\/core/g) ?? []).length, 2)
  })

  it('leaves unrelated modules untouched', () => {
    assert.equal(transform(`import { something } from './other'`), null)
  })
})
