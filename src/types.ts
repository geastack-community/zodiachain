import type { NodePath } from '@babel/traverse'
import type * as t from '@babel/types'
import type { Specifier } from './import'

export interface TraverseState {
  filename: string
  hasGeaImport: boolean
  specifiers: Specifier[]
  defaultImports: t.Identifier[]
  reactiveSuperClasses: NodePath<t.Identifier>[]
}
