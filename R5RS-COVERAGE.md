# R5RS Coverage Checklist

This project is intentionally compact, so this file tracks conformance as a checklist instead of implying full R5RS compliance.

Status labels:

- `supported`: implemented and covered by executable tests
- `partial`: some support exists, but important R5RS behavior is missing or weaker than the standard
- `unsupported`: not implemented yet

## Core Language

| Area | Status | Notes |
| --- | --- | --- |
| Self-evaluating literals | `supported` | Numbers, booleans, strings, empty list |
| Symbols and variable lookup | `supported` | Lexical environment with nested scopes |
| Quotation | `supported` | `'expr` and `(quote expr)` |
| Procedures and closures | `supported` | `lambda`, top-level procedure `define`, variadic rest args |
| Assignment | `supported` | `set!` |
| Conditionals | `supported` | `if`, `cond`, `and`, `or` |
| Sequencing | `supported` | `begin` |
| Local binding | `supported` | `let` only |
| Quasiquotation | `partial` | Basic `quasiquote`, `unquote`, `unquote-splicing`; nested edge cases are not exhaustive |
| Proper tail recursion | `partial` | Evaluator loops for some special forms, but host JavaScript stack still limits recursion |

## Derived Expressions

| Form | Status | Notes |
| --- | --- | --- |
| `cond` | `supported` | `else` clauses supported |
| `and` / `or` | `supported` | Short-circuit behavior tested |
| `let` | `supported` | Plain `let` only |
| `let*` | `unsupported` | |
| `letrec` | `unsupported` | |
| `case` | `unsupported` | |
| `do` | `unsupported` | |
| `delay` / `force` | `unsupported` | |

## Standard Procedures

| Category | Status | Notes |
| --- | --- | --- |
| Arithmetic core | `supported` | `+`, `-`, `*`, `/`, `=`, `<`, `>`, `<=`, `>=` |
| Type predicates | `supported` | `number?`, `boolean?`, `symbol?`, `string?`, `pair?`, `null?`, `list?`, `procedure?` |
| Equality | `partial` | `eq?`, `eqv?`, `equal?` for current runtime types |
| Pair and list procedures | `supported` | `cons`, `car`, `cdr`, `list`, `append`, `reverse`, `length` |
| Higher-order procedures | `supported` | `apply`, `map` |
| Output | `partial` | `display`, `write`, `newline`; ports are not modeled |
| Strings | `partial` | String literals and `string?` only |
| Symbols | `partial` | Symbol literals and `symbol?` only |
| Vectors | `unsupported` | Reader/printer has placeholder vector display only |
| Control features | `unsupported` | `call/cc`, `dynamic-wind`, `values`, etc. |
| Eval / environments | `unsupported` | No `eval`, `scheme-report-environment`, or `null-environment` |
| I/O system | `unsupported` | No R5RS port API |

## Reader / Printer

| Area | Status | Notes |
| --- | --- | --- |
| Proper lists | `supported` | |
| Dotted pairs | `supported` | |
| Strings with escapes | `supported` | Basic escapes handled |
| Comments | `supported` | Line comments with `;` |
| Booleans | `supported` | `#t`, `#f` |
| Numbers | `partial` | Decimal integers and floats only |
| Characters | `unsupported` | |
| Radix / exactness prefixes | `unsupported` | |
| Vectors | `unsupported` | |

## How To Use This Checklist

1. Treat each `supported` row as something that should have executable coverage in `test/r5rs.test.js`.
2. When you add a new feature, update both this file and the test suite in the same change.
3. Do not mark a row `supported` until both normal behavior and at least one edge case are tested.
