import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { zodiachainPlugin } from '../src/index'

function transform(source: string, fileName = 'src/index.ts') {
  const plugin = zodiachainPlugin().instantiate(new Map())
  return plugin.transformSource?.({ fileName, text: source }) ?? null
}

describe('Gea component compatibility transform', () => {
  it('keeps a static Component subclass on the GeaStack Component base', () => {
    const output = transform(`
      import { Component } from '@geajs/core'
      class StaticView extends Component {
        template() {
          return <div>static</div>
        }
      }
    `)

    assert.ok(output)
    assert.match(output, /from ["']@geastack\/core["']/)
    assert.match(output, /class StaticView extends Component/)
    assert.doesNotMatch(output, /ReactiveComponent/)
  })

  it('rewrites a dynamic Component subclass to ReactiveComponent', () => {
    const output = transform(`
      import { Component } from '@geajs/core'
      class DynamicView extends Component {
        template() {
          return <div>{this.title}</div>
        }
      }
    `)

    assert.ok(output)
    assert.match(output, /ReactiveComponent as _ZodiaReactiveComponent/)
    assert.match(output, /class DynamicView extends _ZodiaReactiveComponent/)
    assert.match(output, /import \{ Component \} from ["']@geastack\/core["']/)
  })

  it('does not collide with an existing local ReactiveComponent binding', () => {
    const output = transform(`
      import { Component } from '@geajs/core'
      import { ReactiveComponent } from './custom'
      class DynamicView extends Component {
        template() {
          return <div>{this.title}</div>
        }
      }
    `)

    assert.ok(output)
    assert.match(output, /ReactiveComponent as _ZodiaReactiveComponent/)
    assert.match(output, /class DynamicView extends _ZodiaReactiveComponent/)
  })


  it('recognizes an aliased Gea Component import for reactive subclasses', () => {
    const output = transform(`
      import { Component as GeaComponent } from '@geajs/core'
      class DynamicView extends GeaComponent {
        template() {
          return <div>{this.title}</div>
        }
      }
    `)

    assert.ok(output)
    assert.match(output, /class DynamicView extends _ZodiaReactiveComponent/)
    assert.match(output, /ReactiveComponent as _ZodiaReactiveComponent/)
  })


  it('rewrites dynamic subclasses reached through the Gea default import', () => {
    const output = transform(`
      import gea from '@geajs/core'
      class DynamicView extends gea.Component {
        template() {
          return <div>{this.title}</div>
        }
      }
    `)

    assert.ok(output)
    assert.match(output, /class DynamicView extends _ZodiaReactiveComponent/)
    assert.match(output, /ReactiveComponent as _ZodiaReactiveComponent/)
  })

  it('does not rewrite a user class that happens to use the old marker name', () => {
    const output = transform(`
      import { Component } from '@geajs/core'
      class DynamicView extends Component {
        template() {
          return <div>{this.title}</div>
        }
      }
      class Unrelated extends __ZODIACHAIN_REACTIVE_COMPONENT__ {}
    `)

    assert.ok(output)
    assert.match(output, /class DynamicView extends _ZodiaReactiveComponent/)
    assert.match(output, /class Unrelated extends __ZODIACHAIN_REACTIVE_COMPONENT__/)
  })

  it('does not rewrite classes from files that do not import Gea', () => {
    assert.equal(
      transform(`
        import { Base } from './base'
        class View extends Base {}
      `),
      null,
    )
  })

  it('does not rewrite dependencies in node_modules', () => {
    assert.equal(
      transform(`import { Component } from '@geajs/core'`, 'node_modules/example/index.ts'),
      null,
    )
  })
})
