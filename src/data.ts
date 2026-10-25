import { ImportDefaultSpecifier, ImportNamespaceSpecifier, ImportSpecifier } from "@babel/types";

export const IMPORTS: Map<string, {
    specifiers: (ImportSpecifier | ImportDefaultSpecifier | ImportNamespaceSpecifier)[],
    classes: {
        components: {
            name: string | null,
            isReactive: boolean
        }[]
    }
}> = new Map();