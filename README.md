# ZodiaChain

> GeaStack Community is an independent community project and is not affiliated with or endorsed by Gea. Gea has granted permission for the project to use the “GeaStack Community” name and the associated geastack-community domain and package namespace.

ZodiaChain is an experimental GeaStack compiler plugin that helps migrate a limited set of Gea (`@geajs/core`) source patterns to GeaStack (`@geastack/core`).

**ZodiaChain is not a drop-in replacement for Gea.** It rewrites selected imports and component base classes; it does not reproduce Gea's complete API or runtime behavior.

## Requirements

- Node.js 22.18 or newer
- pnpm (for development)
- A GeaStack project using a compatible version of `@geastack/compiler`
- `@geastack/core` available to the project being compiled

## Installation

Install ZodiaChain as a development dependency:

```sh
pnpm add -D @geastack-community/zodiachain
```

The compiler package is expected to be installed by the GeaStack toolchain. If your project does not already provide `@geastack/core`, add the version compatible with your GeaStack compiler separately.

## Usage

Pass ZodiaChain to the GeaStack compiler's plugin option:

```sh
geatsc compile src/main.ts --out-dir dist --plugin @geastack-community/zodiachain
```

The plugin is loaded by the compiler's CLI plugin loader. It exports both a default plugin factory and the named `geatscPlugin` factory.

## Compatibility scope

ZodiaChain currently supports these transformations:

- Named imports of `Component` and `Store` from `@geajs/core` are redirected to `@geastack/core`, preserving local aliases.
- A default import from `@geajs/core` is mapped to a runtime facade containing only `Component` and `Store`.
- Component subclasses whose `template` method contains the JSX/template patterns recognized by the current analysis are changed to GeaStack's `ReactiveComponent`.
- Type-only named imports of the supported exports remain type-only.

The following are unsupported and are rejected or remain unsupported:

- Gea exports other than `Component` and `Store`, including Router APIs.
- Namespace imports from `@geajs/core`.
- Type-only default imports from `@geajs/core`.
- Gea Store's Proxy-based runtime behavior and APIs such as `observe`, `flushSync`, `silent`, and `Store.flushAll`.

Changing an import does not reproduce the original package's runtime semantics. Review transformed code and test application behavior before relying on it.

## Development

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm test
pnpm run test:consumer
```

## Project status

ZodiaChain is at an experimental, early-development stage. Its compatibility surface may change between releases. Report issues and compatibility gaps at [GitHub Issues](https://github.com/geastack-community/zodiachain/issues).

## License

ZodiaChain is licensed under the [Apache License, Version 2.0](./LICENSE).
