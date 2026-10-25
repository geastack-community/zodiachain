import { inertPluginInstance, PluginOptions } from '@geastack/compiler/plugin'
import * as parser from '@babel/parser'
import traverse from '@babel/traverse'
import generate from '@babel/generator'
import * as t from '@babel/types'
import { getImport, import_decl_enter, import_decl_exit, Specifier } from './import';
import { class_decl } from './class';
import { IMPORTS } from './data';
import { importDeclaration } from '@babel/types';

export function zodiachainPlugin() {
  return {
    name: '@geastack-community/zodiachain',
    instantiate(options: PluginOptions) {
      return {
        ...inertPluginInstance,

        transform(source: string, id: string): string {
          if (id.includes('node_modules')) {
            return source
          }

          try {
            const ast = parser.parse(source, {
              sourceType: 'module',
              plugins: ['typescript', 'jsx']
            })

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

              ImportDeclaration(_path, _state) {
              },

              ClassDeclaration(path, state) {
                class_decl(path, state);
              }
            }, null, { filename: id })

            const output = generate(ast, {}, source)
            return output.code

          } catch (error) {
            console.error(`[@geastack-community/zodiachain] Babel transform error in ${id}:`, error)
            return source
          }
        }
      }
    }
  }
}