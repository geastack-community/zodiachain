import { ImportDefaultSpecifier, ImportNamespaceSpecifier, ImportSpecifier } from "@babel/types";

export const IMPORTS: Map<string, {
    specifiers: (ImportSpecifier | ImportDefaultSpecifier | ImportNamespaceSpecifier)[],
    require: {
        noreactive: boolean,
        reactive: boolean
    }
}> = new Map();