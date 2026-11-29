import type { NodePath } from '@babel/traverse'
import * as t from '@babel/types'
import type { TraverseState } from './types'

export interface StandardisedImportSpecifier {
  importedName: string
  localName: string
}

export type Specifier = t.ImportSpecifier | t.ImportDefaultSpecifier | t.ImportNamespaceSpecifier

export function standardiseImportSpecifier(specifier: Specifier): StandardisedImportSpecifier {
  switch (specifier.type) {
    case 'ImportSpecifier': {
      const imported = specifier.imported
      return {
        importedName: imported.type === 'Identifier' ? imported.name : imported.value,
        localName: specifier.local.name,
      }
    }
    case 'ImportDefaultSpecifier':
      return { importedName: 'default', localName: specifier.local.name }
    case 'ImportNamespaceSpecifier':
      return { importedName: '*', localName: specifier.local.name }
  }
  throw new TypeError('Unknown import specifier')
}

export const import_decl_enter = (path: NodePath<t.ImportDeclaration>, state: TraverseState) => {
  if (path.node.source.value !== '@geajs/core') return

  // The default-import facade is a runtime value. Converting `import type`
  // into that facade would silently turn a type-only dependency into a
  // runtime import, so reject it until a type-level mapping is defined.
  if (
    path.node.importKind === 'type' &&
    path.node.specifiers.some((specifier) => t.isImportDefaultSpecifier(specifier))
  ) {
    throw new Error(
      'Type-only default imports from @geajs/core are not supported: the Gea default facade is runtime-only.',
    )
  }

  state.hasGeaImport = true

  for (const specifier of path.node.specifiers) {
    if (t.isImportNamespaceSpecifier(specifier)) {
      throw new Error(
        'Namespace imports from @geajs/core are not supported: @geastack/core does not expose the same module namespace.',
      )
    }

    const standardised = standardiseImportSpecifier(specifier)
    if (standardised.importedName === 'default') {
      state.defaultImports.push(specifier.local)
      continue
    }

    if (standardised.importedName !== 'Component' && standardised.importedName !== 'Store') {
      throw new Error(
        `Unsupported @geajs/core export "${standardised.importedName}". ZodiaChain currently maps only Component and Store to @geastack/core.`,
      )
    }

    state.specifiers.push(specifier)
  }
}

export const import_decl_exit = (path: NodePath<t.ImportDeclaration>) => {
  if (path.node.source.value !== '@geajs/core') return

  path.node.source.value = '@geastack/core'

  const hadSpecifiers = path.node.specifiers.length > 0
  path.node.specifiers = path.node.specifiers.filter((specifier) => {
    if (t.isImportDefaultSpecifier(specifier)) return false
    if (t.isImportSpecifier(specifier)) {
      const imported = specifier.imported
      return (imported.type === 'Identifier' ? imported.name : imported.value) !== 'default'
    }
    return true
  })

  // A default import is represented by a generated { Component, Store }
  // facade at Program exit. Remove the now-empty original declaration.
  if (hadSpecifiers && path.node.specifiers.length === 0) path.remove()
}
