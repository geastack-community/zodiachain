import type { NodePath } from '@babel/traverse'
import * as t from '@babel/types'
import type { TraverseState } from './types'
import { standardiseImportSpecifier } from './import'

export const class_decl = (path: NodePath<t.ClassDeclaration>, state: TraverseState) => {
  const superClass = path.get('superClass')
  if (!superClass.node) return

  const identify = (name: string): 'component' | 'store' | 'other' | null => {
    for (const specifier of state.specifiers) {
      const standardised = standardiseImportSpecifier(specifier)
      if (name !== standardised.localName) continue
      if (standardised.importedName === 'Component') return 'component'
      if (standardised.importedName === 'Store') return 'store'
      return 'other'
    }
    return null
  }

  let componentPath: NodePath<t.Identifier> | null = null
  if (superClass.isIdentifier()) {
    if (identify(superClass.node.name) === 'component') componentPath = superClass
  } else if (superClass.isCallExpression()) {
    for (const argument of superClass.get('arguments')) {
      if (argument.isIdentifier() && identify(argument.node.name) === 'component') {
        componentPath = argument
        break
      }
    }
  }

  if (!componentPath) return

  let isReactive = false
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

  // Keep the exact NodePath. A user identifier with any spelling cannot be
  // mistaken for a transform marker and rewritten accidentally.
  state.reactiveSuperClasses.push(componentPath)
}
