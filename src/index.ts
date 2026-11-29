import { inertPluginInstance, type PluginOptions } from '@geastack/compiler/plugin'
import * as parser from '@babel/parser'
import traverse from '@babel/traverse'
import generate from '@babel/generator'
import * as t from '@babel/types'
import { import_decl_enter, import_decl_exit } from './import'
import { class_decl } from './class'
import type { TraverseState } from './types'

export function zodiachainPlugin() {
  return {
    name: '@geastack-community/zodiachain',
    instantiate(_options: PluginOptions) {
      return {
        ...inertPluginInstance,

        // GeaStack's compiler calls transformSource before TypeScript checks
        // the file. A Vite-style transform(source, id) hook is not supported.
        transformSource(input: { fileName: string; text: string }): string | null {
          const { fileName, text: source } = input

          if (fileName.includes('node_modules') || !source.includes('@geajs/core')) {
            return null
          }

          const state: TraverseState = {
            filename: fileName,
            hasGeaImport: false,
            specifiers: [],
            defaultImports: [],
            reactiveSuperClasses: [],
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
                    path.traverse({
                      ImportDeclaration(importPath) {
                        import_decl_enter(importPath, state)
                      },
                    })
                  },

                  exit(path) {
                    path.traverse({
                      ImportDeclaration(importPath) {
                        import_decl_exit(importPath, state)
                      },
                    })

                    const generatedSpecifiers: t.ImportSpecifier[] = []
                    let reactiveLocal: t.Identifier | null = null
                    if (state.reactiveSuperClasses.length > 0) {
                      reactiveLocal = path.scope.generateUidIdentifier('ZodiaReactiveComponent')
                      generatedSpecifiers.push(
                        t.importSpecifier(
                          t.cloneNode(reactiveLocal),
                          t.identifier('ReactiveComponent'),
                        ),
                      )
                      for (const superClass of state.reactiveSuperClasses) {
                        if (superClass.node) superClass.replaceWith(t.cloneNode(reactiveLocal))
                      }
                    }

                    let defaultComponent: t.Identifier | null = null
                    let defaultStore: t.Identifier | null = null
                    if (state.defaultImports.length > 0) {
                      defaultComponent = path.scope.generateUidIdentifier('ZodiaGeaComponent')
                      defaultStore = path.scope.generateUidIdentifier('ZodiaGeaStore')
                      generatedSpecifiers.push(
                        t.importSpecifier(t.cloneNode(defaultComponent), t.identifier('Component')),
                        t.importSpecifier(t.cloneNode(defaultStore), t.identifier('Store')),
                      )
                    }

                    const additions: t.Statement[] = []
                    if (generatedSpecifiers.length > 0) {
                      additions.push(
                        t.importDeclaration(
                          generatedSpecifiers,
                          t.stringLiteral('@geastack/core'),
                        ),
                      )
                    }

                    if (defaultComponent && defaultStore) {
                      for (const local of state.defaultImports) {
                        additions.push(
                          t.variableDeclaration('const', [
                            t.variableDeclarator(
                              t.cloneNode(local),
                              t.objectExpression([
                                t.objectProperty(
                                  t.identifier('Component'),
                                  t.cloneNode(defaultComponent),
                                ),
                                t.objectProperty(
                                  t.identifier('Store'),
                                  t.cloneNode(defaultStore),
                                ),
                              ]),
                            ),
                          ]),
                        )
                      }
                    }

                    path.node.body.unshift(...additions)
                  },
                },

                ClassDeclaration(classPath, currentState) {
                  class_decl(classPath, currentState as TraverseState)
                },
              },
              null,
              state,
            )

            if (!state.hasGeaImport) return null
            return generate(ast, {}, source).code
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error)
            throw new Error(
              `[@geastack-community/zodiachain] Failed to transform ${fileName}: ${message}`,
              { cause: error },
            )
          }
        },
      }
    },
  }
}

// The GeaStack compiler's plugin loader recognizes a default export or the
// named geatscPlugin factory.
export const geatscPlugin = zodiachainPlugin
export default zodiachainPlugin
