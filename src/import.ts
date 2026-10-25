import { NodePath } from '@babel/traverse';
import * as t from '@babel/types';
import { IMPORTS } from './data';
import { TraverseState } from './types';

export const import_decl_pre = (path: NodePath<t.ImportDeclaration>, state: TraverseState) => {
    if (path.node.source.value === '@geajs/core') {
        const filename = state.filename;

        const IMPORT = IMPORTS.get(filename);
        if (IMPORT === undefined) {
            IMPORTS.set(filename, {
                specifiers: path.node.specifiers,
                classes: {
                    components: []
                }
            });
        } else {
            IMPORT.specifiers.push(...path.node.specifiers);
        }

        path.node.source.value = '@geastack/core'
    }
}

export const import_decl = (path: NodePath<t.ImportDeclaration>, state: TraverseState) => {

}

export interface StandardisedImportSpecifier {
    importedName: string,
    localName: string
}

export function standardiseImportSpecifier(specifier: t.ImportSpecifier | t.ImportDefaultSpecifier | t.ImportNamespaceSpecifier): StandardisedImportSpecifier {
    switch (specifier.type) {
        case 'ImportSpecifier': {
            const imported = specifier.imported;
            let importedName: string;
            switch (imported.type) {
                case 'Identifier': importedName = imported.name; break;
                case 'StringLiteral': importedName = imported.value; break;
            }
            return {
                importedName,
                localName: specifier.local.name
            }
        }
        case 'ImportDefaultSpecifier': return {
            importedName: 'default',
            localName: specifier.local.name
        }
        case 'ImportNamespaceSpecifier': return {
            importedName: '*',
            localName: specifier.local.name
        }
    }
}