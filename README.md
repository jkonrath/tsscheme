# tsscheme

A compact Scheme interpreter in TypeScript with an R5RS-flavored core.

## Features

- Self-contained reader, evaluator, environment, and printer
- Lexical scoping with `define`, `set!`, `lambda`, `if`, `begin`, `cond`, `let`, `and`, `or`, `quote`, and `quasiquote`
- Core list and numeric procedures such as `cons`, `car`, `cdr`, `list`, `append`, `+`, `-`, `*`, `/`, comparisons, and predicates
- File execution, one-shot evaluation, and a small REPL

## Scripts

- `npm run dev -- --eval "(+ 1 2 3)"`
- `npm run dev -- examples.scm`
- `npm run check`
- `npm run build`
- `npm test`

## Compliance Testing

- Executable R5RS-oriented coverage lives in `test/r5rs.test.js`
- The tracked compliance checklist lives in [R5RS-COVERAGE.md](./R5RS-COVERAGE.md)
- The checklist is intentionally explicit about `supported`, `partial`, and `unsupported` areas so the project does not overclaim conformance

## Notes

This aims to stay clean and compact rather than exhaustive. It covers a useful subset of R5RS semantics and keeps the implementation dependency-free at runtime.
