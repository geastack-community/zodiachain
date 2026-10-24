import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import * as parser from '@babel/parser';
import traverse from '@babel/traverse';
import generate from '@babel/generator';
import { class_decl } from '../src/class';
import { import_decl_pre } from '../src/import';
import { IMPORTS } from '../src/data';

function testClassTransform(source: string, customState: any = {}) {
  const state = { filename: 'src/index.ts', ...customState };

  const ast = parser.parse(source, {
    sourceType: 'module',
    plugins: ['typescript', 'jsx']
  });

  traverse(ast, {
    Program(path, state) {
      let hasCalledImportDeclPre = false;

      path.traverse({
        ImportDeclaration(innerPath) {
          hasCalledImportDeclPre = true;
          import_decl_pre(innerPath, state);
        }
      }, state);

      if (!hasCalledImportDeclPre) {
        IMPORTS.set(state.filename, {
          specifiers: [],
          require: {
            noreactive: false,
            reactive: false
          }
        });
      }
    },
    ClassDeclaration(path, state) {
        class_decl(path, state);
    }
  }, null, state);

  return generate(ast, {
    jsescOption: {
        quotes: 'single'
    }
  }, source).code.trim();
}

beforeEach((_) => {
    IMPORTS.clear();
})

test("should not replace it with a `ReactiveComponent` if it is static", () => {
    const code = `
    class MyComponent extends Component {
        template() {
            return (
                <div>I am John Doe. <span>GeaStack</span></div>
            )
        }
    }
    `;

    const expectedCode = `class MyComponent extends Component {
  template() {
    return <div>I am John Doe. <span>GeaStack</span></div>;
  }
}`;

    const result = testClassTransform(code);
    console.dir(Object.fromEntries(IMPORTS), { depth: null, colors: true });
    assert.strictEqual(result, expectedCode);
})

test("should replace it with a `ReactiveComponent` if it is dynamic", () => {
    const code = `
    import { Component } from '@geajs/core';
    const name = 'John Doe';
    class MyComponent extends Component {
        template() {
            return (
                <div>I am {name}. <span>GeaStack</span></div>
            )
        }
    }
    `;

    const expectedCode = `import { Component } from '@geastack/core';
const name = 'John Doe';
class MyComponent extends ReactiveComponent {
  template() {
    return <div>I am {name}. <span>GeaStack</span></div>;
  }
}`;

    const result = testClassTransform(code);

    assert.strictEqual(result, expectedCode);
})