import { it, beforeEach, describe } from 'node:test';
import assert from 'node:assert/strict';
import * as parser from '@babel/parser';
import traverse from '@babel/traverse';
import generate from '@babel/generator';
import * as t from '@babel/types';
import { class_decl } from '../src/class';
import { getImport, import_decl_enter, import_decl_exit, Specifier } from '../src/import';
import { IMPORTS } from '../src/data';

function testClassTransform(source: string, customState: any = {}) {
  const state = { filename: 'src/index.ts', ...customState };

  const ast = parser.parse(source, {
    sourceType: 'module',
    plugins: ['typescript', 'jsx']
  });

  traverse(ast, {
    Program: {
      enter(path, state) {
        let hasCalledImportDeclPre = false;

        path.traverse({
          ImportDeclaration(path, state) {
            hasCalledImportDeclPre = true;
            import_decl_enter(path, state);
          }
        }, state)

        if (!hasCalledImportDeclPre) {
          const filename = state.filename;
          IMPORTS.set(filename, {
            specifiers: [],
            require: {
              noreactive: false,
              reactive: false
            }
          })
        }
      },
      exit(path, state) {
        path.traverse({
          ImportDeclaration(path, state) {
            import_decl_exit(path, state);
          }
        }, state);

        const filename = state.filename;
        const imports = getImport(filename);
        const specifiers: Specifier[] = [];
        if (imports.require.noreactive) specifiers.push(t.importSpecifier(t.identifier("Component"), t.identifier("Component")));
        if (imports.require.reactive) specifiers.push(t.importSpecifier(t.identifier("ReactiveComponent"), t.identifier("ReactiveComponent")));
        if (specifiers.length > 0) {
          const importNode = t.importDeclaration(
            specifiers,
            t.stringLiteral("@geastack/core")
          )
          path.node.body.unshift(importNode);
        }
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

it("should not replace it with a `ReactiveComponent` if it is static", () => {
    const code = `
    import { Component } from '@geajs/core';
    class MyComponent extends Component {
        template() {
            return (
                <div>I am John Doe. <span>GeaStack</span></div>
            )
        }
    }
    `;

    const expectedCode = `import { Component } from '@geastack/core';
class MyComponent extends Component {
  template() {
    return <div>I am John Doe. <span>GeaStack</span></div>;
  }
}`;

    const result = testClassTransform(code);
    //console.dir(Object.fromEntries(IMPORTS), { depth: null, colors: true });
    assert.strictEqual(result, expectedCode);
})

describe("Dynamic Component Test", {}, () => {
  describe("should replace it with a `ReactiveComponent` when", () => {
    it("is contained within the element's content", () => {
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

      const expectedCode = `import { ReactiveComponent } from '@geastack/core';
const name = 'John Doe';
class MyComponent extends ReactiveComponent {
  template() {
    return <div>I am {name}. <span>GeaStack</span></div>;
  }
}`;

      const result = testClassTransform(code);

      assert.strictEqual(result, expectedCode);
    })

    it("is element's content itself", () => {
      const code = `
      import { Component } from '@geajs/core';
      const name = 'John Doe';
      class MyComponent extends Component {
          template() {
              return (
                  <div>{name}</div>
              )
          }
      }
      `;

      const expectedCode = `import { ReactiveComponent } from '@geastack/core';
const name = 'John Doe';
class MyComponent extends ReactiveComponent {
  template() {
    return <div>{name}</div>;
  }
}`;

      const result = testClassTransform(code);

      assert.strictEqual(result, expectedCode);
    })

    it("has spread attribute", () => {
      const code = `
      import { Component } from '@geajs/core';
      class MyComponent extends Component {
          template(props) {
              return (
                  <div {...props}>zodiachain</div>
              )
          }
      }
      `;

      const expectedCode = `import { ReactiveComponent } from '@geastack/core';
class MyComponent extends ReactiveComponent {
  template(props) {
    return <div {...props}>zodiachain</div>;
  }
}`;

      const result = testClassTransform(code);

      assert.strictEqual(result, expectedCode);
    })

    it("contains elements whose first character is a capital letter", () => {
      const code = `
      import { Component } from '@geajs/core';
      import { Custom } from '@stranger/custom';
      class MyComponent extends Component {
          template() {
              return (
                  <Custom>zodiachain</Custom>
              )
          }
      }
      `;

      const expectedCode = `import { ReactiveComponent } from '@geastack/core';
import { Custom } from '@stranger/custom';
class MyComponent extends ReactiveComponent {
  template() {
    return <Custom>zodiachain</Custom>;
  }
}`;

      const result = testClassTransform(code);

      assert.strictEqual(result, expectedCode);
    })
  })
})