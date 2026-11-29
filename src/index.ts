import { inertPluginInstance, type PluginOptions } from '@geastack/compiler/plugin'
import * as parser from '@babel/parser'
import traverse from '@babel/traverse'
import generate from '@babel/generator'
import * as t from '@babel/types'
import { getImport, import_decl_enter, import_decl_exit } from './import'
import { class_decl, REACTIVE_COMPONENT_PLACEHOLDER } from './class'
import { IMPORTS } from './data'
import type { TraverseState } from './types'

export function zodiachainPlugin() {
  return {
    name: '@geastack-community/zodiachain',
    instantiate(_options: PluginOptions) {
      return {
        ...inertPluginInstance,

        // GeaStack's compiler calls transformSource before TypeScript checks
        // the file. A Vite-style transform(source, id) hook is not part of the
        // compiler plugin contract and is silently ignored.
        transformSource(input: { fileName: string; text: string }): string | null {
          const { fileName, text: source } = input

          if (fileName.includes('node_modules') || !source.includes('@geajs/core')) {
            return null
          }

          // Each file is analyzed independently. Do not let a previous
          // compilation of the same filename leak its import state.
          IMPORTS.delete(fileName)

          const state: TraverseState = {
            filename: fileName,
            hasGeaImport: false,
          }

          try {
            const ast = parser.parse(source, {
              sourceType: 'module',
              plugins: ['typescript', 'jsx'],
            })

            traverse(
              ast,
              {
                Program: {
                  enter(path) {
                    IMPORTS.set(fileName, {
                      specifiers: [],
                      require: {
                        noreactive: false,
                        reactive: false,
                      },
                    })

                    path.traverse(
                      {
                        ImportDeclaration(importPath) {
                          import_decl_enter(importPath, state)
                        },
                      },
                      state,
                    )
                  },

                  exit(path) {
                    path.traverse(
                      {
                        ImportDeclaration(importPath) {
                          import_decl_exit(importPath, state)
                        },
                      },
                      state,
                    )

                    const imports = getImport(fileName)
                    if (imports.require.reactive) {
                      // Keep the original Component import intact: application
                      // code may use it for types or as a value elsewhere.
                      // Use a collision-free local name for the reactive base.
                      const local = path.scope.generateUidIdentifier('ZodiaReactiveComponent')

                      path.traverse({
                        ClassDeclaration(classPath) {
                          const superClass = classPath.get('superClass')
                          if (superClass.isIdentifier({ name: REACTIVE_COMPONENT_PLACEHOLDER })) {
                            superClass.replaceWith(t.cloneNode(local))
                          }
                        },
                      })

                      path.node.body.unshift(
                        t.importDeclaration(
                          [t.importSpecifier(t.cloneNode(local), t.identifier('ReactiveComponent'))],
                          t.stringLiteral('@geastack/core'),
                        ),
                      )
                    }
                  },
                },

                ClassDeclaration(path, currentState) {
                  class_decl(path, currentState as TraverseState)
                },
              },
              null,
              state,
            )

            IMPORTS.delete(fileName)
            if (!state.hasGeaImport) return null

            return generate(ast, {}, source).code
          } catch (error) {
            IMPORTS.delete(fileName)
            const message = error instanceof Error ? error.message : String(error)
            throw new Error(`[@geastack-community/zodiachain] Failed to transform ${fileName}: ${message}`, {
              cause: error,
            })
          }
        },
      }
    },
  }
}

// The GeaStack compiler's plugin loader recognizes only a default export or
// the named geatscPlugin factory.
export const geatscPlugin = zodiachainPlugin
export default zodiachainPlugin
