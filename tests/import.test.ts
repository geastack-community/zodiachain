import { it, describe } from 'node:test';
import assert from 'node:assert/strict';
import * as parser from '@babel/parser';
import traverse from '@babel/traverse';
import generate from '@babel/generator';
import { import_decl_pre } from '../src/import';
import { IMPORTS } from '../src/data';

function testImportTransform(source: string, customState: any = {}) {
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
        `;

        const expectedCode = `import { Component, Store } from '@geastack/core';`;

        const result = testImportTransform(code);

        assert.strictEqual(result, expectedCode);
    })
  })


})