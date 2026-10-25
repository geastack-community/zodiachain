import { NodePath } from '@babel/traverse';
import * as t from '@babel/types';
import { IMPORTS } from './data';
import { TraverseState } from './types';

export function getImport(filename: string) {
    const IMPORT = IMPORTS.get(filename);
    if (IMPORT === undefined) throw new Error("A non-existent file was scanned.");
    return IMPORT;
}

export const import_decl_enter = (path: NodePath<t.ImportDeclaration>, state: TraverseState) => {
    if (path.node.source.value === '@geajs/core') {
        const filename = state.filename;

        const IMPORT = IMPORTS.get(filename);
        if (IMPORT === undefined) {
            IMPORTS.set(filename, {
                specifiers: path.node.specifiers,
                require: {
                    noreactive: false,
                    reactive: false
                }
            });
        } else {
            IMPORT.specifiers.push(...path.node.specifiers);
        }
    }
}

export const import_decl_exit = (path: NodePath<t.ImportDeclaration>, state: TraverseState) => {
    if (path.node.source.value === '@geajs/core') {
        path.node.source.value = '@geastack/core'
        const specifiers = path.get("specifiers");
        specifiers.map((specifier) => {
            const standardised = standardiseImportSpecifierFromNodePath(specifier);
            console.log(standardised)
            if (standardised.importedName === "Component") {
                specifier.remove();
            }
        })
        if (specifiers.length === 1) path.remove();
    }
}

export interface StandardisedImportSpecifier {
    importedName: string,
    localName: string
}

export type Specifier = t.ImportSpecifier | t.ImportDefaultSpecifier | t.ImportNamespaceSpecifier;

export function standardiseImportSpecifier(specifier: Specifier): StandardisedImportSpecifier {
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

export function standardiseImportSpecifierFromNodePath(specifier: NodePath<Specifier>): StandardisedImportSpecifier {
    if (specifier.isImportSpecifier()) {
        const imported = specifier.get("imported");
        let importedName: string;
        switch (imported.type) {
            case 'Identifier': importedName = imported.node.name; break;
            case 'StringLiteral': importedName = imported.node.value; break;
        }
        return {
            importedName,
            localName: specifier.node.local.name
        }
    } else if (specifier.isImportDefaultSpecifier()) {
        return {
            importedName: 'default',
            localName: specifier.node.local.name
        }
    } else if (specifier.isImportNamespaceSpecifier()) {
        return {
            importedName: '*',
            localName: specifier.node.local.name
        }
    } else {
        throw new TypeError("An unexpected type was passed to `standardiseImportSpecifierFromNodePath`")
    }
}