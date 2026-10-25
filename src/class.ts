import { NodePath } from '@babel/traverse';
import * as t from '@babel/types';
import { TraverseState } from './types';
import { getImport, standardiseImportSpecifier } from './import';

export const class_decl = (path: NodePath<t.ClassDeclaration>, state: TraverseState) => {
    const superClass = path.get("superClass")
    const filename = state.filename;

    if (superClass) {
        let classType: 'component' | 'store' | 'other' | null = null;
        let isReactive = false;

        if (superClass.isCallExpression()) {
            const args = superClass.get("arguments");
            args.forEach((arg) => {
                const IMPORT = getImport(filename);
                IMPORT.specifiers.forEach((specifier) => {
                    const standardised = standardiseImportSpecifier(specifier)
                    if (arg.isIdentifier() && arg.node.name === standardised.localName) {
                        switch (standardised.importedName) {
                            case "Component": classType = 'component'; break;
                            case "Store": classType = 'store'; break;
                            default: classType = 'other'; break;
                        }
                    }
                })
            })
        } else if (superClass.isIdentifier()) {
            const IMPORT = getImport(filename);
            IMPORT.specifiers.forEach((specifier) => {
                const standardised = standardiseImportSpecifier(specifier)
                if (superClass.node.name === standardised.localName) {
                    switch (standardised.importedName) {
                        case "Component": classType = 'component'; break;
                        case "Store": classType = 'store'; break;
                        default: classType = 'other'; break;
                    }
                }
            })
        }

        if (classType === null) return;

        if (classType === 'component') {
            path.get("body").get("body").forEach((member) => {
                if (member.isClassMethod() && member.get("key").isIdentifier({ name: "template" })) {
                    member.traverse({
                        JSXExpressionContainer(exprPath) {
                            if (!exprPath.get("expression").isJSXEmptyExpression()) isReactive = true;
                        },
                        JSXSpreadAttribute() {
                            isReactive = true;
                        },
                        JSXOpeningElement(jsxPath) {
                            const name = jsxPath.get("name");
                            if (name.isJSXIdentifier() && /^[A-Z]/.test(name.node.name)) {
                                isReactive = true;
                            } else if (name.isJSXMemberExpression() || name.isJSXNamespacedName()) {
                                isReactive = true;
                            }
                        }
                    });
                }
            });
        }

        if (superClass.isCallExpression()) {
            const args = superClass.get("arguments");
            args.forEach((arg) => {
                const IMPORT = getImport(filename);
                IMPORT.specifiers.forEach((specifier) => {
                    const standardised = standardiseImportSpecifier(specifier)
                    if (arg.isIdentifier() && arg.node.name === standardised.localName) {
                        if (standardised.importedName === "Component") {
                            if (isReactive) arg.replaceWith(t.identifier("ReactiveComponent"));
                            IMPORT.require = {
                                noreactive: IMPORT.require.noreactive || !isReactive,
                                reactive: IMPORT.require.reactive || isReactive
                            }
                        }
                    }
                })
            })
        } else if (superClass.isIdentifier()) {
            const IMPORT = getImport(filename);
            IMPORT.specifiers.forEach((specifier) => {
                const standardised = standardiseImportSpecifier(specifier)
                if (superClass.node.name === standardised.localName) {
                    if (standardised.importedName === "Component") {
                        if (isReactive) superClass.replaceWith(t.identifier("ReactiveComponent"));
                        IMPORT.require = {
                            noreactive: IMPORT.require.noreactive || !isReactive,
                            reactive: IMPORT.require.reactive || isReactive
                        }
                    }
                }
            })
        }
    }
}