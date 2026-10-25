import { it, describe } from 'node:test';
import assert from 'node:assert/strict';
import * as parser from '@babel/parser';
import traverse from '@babel/traverse';
import generate from '@babel/generator';
import * as t from '@babel/types';
import { getImport, import_decl_enter, import_decl_exit, Specifier } from '../src/import';
import { IMPORTS } from '../src/data';

function testImportTransform(source: string, customState: any = {}) {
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
  }, null, state);

  return generate(ast, {
    jsescOption: {
        quotes: 'single'
    }
  }, source).code.trim();
}

describe("Import Tranpilation Test", {}, () => {
  describe("Pre Stage", {}, () => {
    it("should have been replaced at the pre stage", () => {
        const code = `
        import { Component, Store } from '@geajs/core';
        class Foo extends Component {}
        `;

        const expectedCode = `import { Component, Store } from '@geastack/core';
class Foo extends Component {}`;

        const result = testImportTransform(code);

        assert.strictEqual(result, expectedCode);
    })
  })
})