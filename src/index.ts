import { inertPluginInstance, PluginOptions } from '@geastack/compiler/plugin'
import * as parser from '@babel/parser'
import traverse from '@babel/traverse'
import generate from '@babel/generator'
import { import_decl_pre } from './import';
import { class_decl } from './class';
import { IMPORTS } from './data';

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
              Program(path, state) {
                let hasCalledImportDeclPre = false;

                path.traverse({
                  ImportDeclaration(path, state) {
                    hasCalledImportDeclPre = true;
                    import_decl_pre(path, state);
                  },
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

              ImportDeclaration(path, state) {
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