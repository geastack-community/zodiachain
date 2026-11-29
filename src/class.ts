import type { NodePath } from '@babel/traverse'
import * as t from '@babel/types'
import type { TraverseState } from './types'
import { standardiseImportSpecifier } from './import'

export const class_decl = (path: NodePath<t.ClassDeclaration>, state: TraverseState) => {
  const superClass = path.get('superClass')
  if (!superClass.node) return

  const isComponentBase = (expression: NodePath<t.Expression>): boolean => {
    if (expression.isIdentifier()) {
      return state.specifiers.some((specifier) => {
        const imported = standardiseImportSpecifier(specifier)
        return imported.localName === expression.node.name && imported.importedName === 'Component'
      })
    }

    if (expression.isMemberExpression() && !expression.node.computed) {
      const objectPath = expression.get('object')
      const propertyPath = expression.get('property')
      if (objectPath.isIdentifier() && propertyPath.isIdentifier({ name: 'Component' })) {
        return state.defaultImports.some((local) => local.name === objectPath.node.name)
      }
    }

    return false
  }

  let componentPath: NodePath<t.Expression> | null = null
  if (superClass.isIdentifier() || superClass.isMemberExpression()) {
    if (isComponentBase(superClass as NodePath<t.Expression>)) {
      componentPath = superClass as NodePath<t.Expression>
    }
  } else if (superClass.isCallExpression()) {
    for (const argument of superClass.get('arguments')) {
      if (
        (argument.isIdentifier() || argument.isMemberExpression()) &&
        isComponentBase(argument as NodePath<t.Expression>)
      ) {
        componentPath = argument as NodePath<t.Expression>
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
