import { NodePath } from '@babel/traverse'
import * as t from '@babel/types'
import { TraverseState } from './types'
import { getImport, standardiseImportSpecifier } from './import'

export const REACTIVE_COMPONENT_PLACEHOLDER = '__ZODIACHAIN_REACTIVE_COMPONENT__'

export const class_decl = (path: NodePath<t.ClassDeclaration>, state: TraverseState) => {
  const superClass = path.get('superClass')
  if (!superClass.node) return

  let classType: 'component' | 'store' | 'other' | null = null
  let isReactive = false
  const imports = getImport(state.filename)

  const identify = (name: string) => {
    for (const specifier of imports.specifiers) {
      const standardised = standardiseImportSpecifier(specifier)
      if (name !== standardised.localName) continue

      if (standardised.importedName === 'Component') classType = 'component'
      else if (standardised.importedName === 'Store') classType = 'store'
      else classType = 'other'
      return
    }
  }

  if (superClass.isCallExpression()) {
    for (const arg of superClass.get('arguments')) {
      if (arg.isIdentifier()) identify(arg.node.name)
    }
  } else if (superClass.isIdentifier()) {
    identify(superClass.node.name)
  }

  if (classType !== 'component') return

  for (const member of path.get('body').get('body')) {
    if (!member.isClassMethod() || !member.get('key').isIdentifier({ name: 'template' })) continue

    member.traverse({
      JSXExpressionContainer(exprPath) {
        if (!exprPath.get('expression').isJSXEmptyExpression()) isReactive = true
      },
      JSXSpreadAttribute() {
        isReactive = true
      },
      JSXOpeningElement(jsxPath) {
        const name = jsxPath.get('name')
        if (name.isJSXIdentifier() && /^[A-Z]/.test(name.node.name)) {
          isReactive = true
        } else if (name.isJSXMemberExpression() || name.isJSXNamespacedName()) {
          isReactive = true
        }
      },
    })
  }

  if (!isReactive) return

  // The final local identifier is allocated at Program exit, where Babel can
  // account for every binding in the file.
  if (superClass.isCallExpression()) {
    for (const arg of superClass.get('arguments')) {
      if (arg.isIdentifier()) {
        const standardised = imports.specifiers.some((specifier) => {
          const item = standardiseImportSpecifier(specifier)
          return item.importedName === 'Component' && item.localName === arg.node.name
        })
        if (standardised) arg.replaceWith(t.identifier(REACTIVE_COMPONENT_PLACEHOLDER))
      }
    }
  } else if (superClass.isIdentifier()) {
    superClass.replaceWith(t.identifier(REACTIVE_COMPONENT_PLACEHOLDER))
  }

  imports.require.reactive = true
}
