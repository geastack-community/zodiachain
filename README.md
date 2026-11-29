# ZodiaChain

> GeaStack Community is an independent community project and is not
> affiliated with or endorsed by Gea. Gea has granted permission for the
> project to use the 'GeaStack Community' name and associated
> geastack-community domain and package namespace.

ZodiaChain is a GeaStack compiler plugin for migrating selected Gea
(`@geajs/core`) source patterns to GeaStack.

## Compatibility scope

ZodiaChain currently provides a deliberately limited compatibility layer:

- Named imports of `Component` and `Store` are redirected to
  `@geastack/core`, preserving local aliases.
- The Gea default import is mapped to a runtime facade containing only
  `Component` and `Store`.
- Dynamic `Component` subclasses detected by the current JSX/template
  analysis are changed to GeaStack's `ReactiveComponent`.
- Type-only named imports of the supported exports remain type-only.

The following are **not** compatible and are rejected or remain unsupported:

- Gea exports other than `Component` and `Store`, including Router APIs.
- Namespace imports from `@geajs/core`.
- Type-only default imports from `@geajs/core`.
- Gea Store's Proxy-based runtime behavior and APIs such as `observe`,
  `flushSync`, `silent`, and `Store.flushAll`. Redirecting the import does
  not reproduce those semantics.

This is not a drop-in implementation of the complete Gea API. Applications
using unsupported APIs or runtime semantics need code changes before they can
be used with GeaStack.

## Development

Requires Node.js 22.18 or newer and pnpm.

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm test
```
