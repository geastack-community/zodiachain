import type { NodePath } from '@babel/traverse'
import type * as t from '@babel/types'
import type { Specifier } from './import'

export interface TraverseState {
  hasGeaImport: boolean
  specifiers: Specifier[]
  defaultImports: t.Identifier[]
  reactiveSuperClasses: NodePath<t.Expression>[]
}
