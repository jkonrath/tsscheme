export class SchemeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SchemeError";
  }
}

export class SymbolValue {
  constructor(readonly name: string) {}
}

export class Pair {
  constructor(public car: SchemeValue, public cdr: SchemeValue) {}
}

export class PrimitiveProcedure {
  constructor(
    readonly name: string,
    readonly fn: (args: SchemeValue[], env: Environment) => SchemeValue,
  ) {}
}

export class LambdaProcedure {
  constructor(
    readonly params: string[],
    readonly restParam: string | null,
    readonly body: SchemeValue[],
    readonly env: Environment,
  ) {}
}

export const EMPTY_LIST = null;
export const UNSPECIFIED = { kind: "unspecified" } as const;

export type SchemeValue =
  | boolean
  | number
  | string
  | SymbolValue
  | Pair
  | PrimitiveProcedure
  | LambdaProcedure
  | SchemeValue[]
  | null
  | typeof UNSPECIFIED;

export const isSymbol = (value: SchemeValue): value is SymbolValue =>
  value instanceof SymbolValue;

export const isPair = (value: SchemeValue): value is Pair => value instanceof Pair;

export const isTruthy = (value: SchemeValue): boolean => value !== false;

export const listToArray = (value: SchemeValue): SchemeValue[] => {
  const result: SchemeValue[] = [];
  let cursor = value;
  while (cursor !== EMPTY_LIST) {
    if (!(cursor instanceof Pair)) {
      throw new SchemeError("expected proper list");
    }
    result.push(cursor.car);
    cursor = cursor.cdr;
  }
  return result;
};

export const arrayToList = (values: SchemeValue[]): SchemeValue =>
  values.reduceRight<SchemeValue>((tail, value) => new Pair(value, tail), EMPTY_LIST);

export const describe = (value: SchemeValue): string => {
  if (value === EMPTY_LIST) {
    return "()";
  }
  if (value === UNSPECIFIED) {
    return "#<unspecified>";
  }
  if (value instanceof SymbolValue) {
    return value.name;
  }
  if (value instanceof Pair) {
    const parts: string[] = [];
    let cursor: SchemeValue = value;
    while (cursor instanceof Pair) {
      parts.push(describe(cursor.car));
      cursor = cursor.cdr;
    }
    return cursor === EMPTY_LIST
      ? `(${parts.join(" ")})`
      : `(${parts.join(" ")} . ${describe(cursor)})`;
  }
  if (value instanceof PrimitiveProcedure) {
    return `#<procedure:${value.name}>`;
  }
  if (value instanceof LambdaProcedure) {
    return "#<procedure>";
  }
  if (Array.isArray(value)) {
    return `#(${value.map((item) => describe(item)).join(" ")})`;
  }
  if (typeof value === "string") {
    return JSON.stringify(value);
  }
  if (typeof value === "boolean") {
    return value ? "#t" : "#f";
  }
  return String(value);
};

export class Environment {
  private readonly bindings = new Map<string, SchemeValue>();

  constructor(readonly parent: Environment | null = null) {}

  define(name: string, value: SchemeValue): SchemeValue {
    this.bindings.set(name, value);
    return value;
  }

  set(name: string, value: SchemeValue): SchemeValue {
    if (this.bindings.has(name)) {
      this.bindings.set(name, value);
      return value;
    }
    if (this.parent) {
      return this.parent.set(name, value);
    }
    throw new SchemeError(`unbound variable: ${name}`);
  }

  get(name: string): SchemeValue {
    if (this.bindings.has(name)) {
      return this.bindings.get(name) as SchemeValue;
    }
    if (this.parent) {
      return this.parent.get(name);
    }
    throw new SchemeError(`unbound variable: ${name}`);
  }
}

const ensureArgs = (args: SchemeValue[], min: number, max = min): void => {
  if (args.length < min || args.length > max) {
    throw new SchemeError(`expected ${min}${max === min ? "" : `-${max}`} arguments, got ${args.length}`);
  }
};

const ensureNumber = (value: SchemeValue): number => {
  if (typeof value !== "number") {
    throw new SchemeError(`expected number, got ${describe(value)}`);
  }
  return value;
};

const ensurePair = (value: SchemeValue): Pair => {
  if (!(value instanceof Pair)) {
    throw new SchemeError(`expected pair, got ${describe(value)}`);
  }
  return value;
};

const ensureProcedure = (value: SchemeValue): PrimitiveProcedure | LambdaProcedure => {
  if (value instanceof PrimitiveProcedure || value instanceof LambdaProcedure) {
    return value;
  }
  throw new SchemeError(`expected procedure, got ${describe(value)}`);
};

const ensureList = (value: SchemeValue): SchemeValue[] => listToArray(value);

const numericFold = (
  args: SchemeValue[],
  seed: number,
  op: (left: number, right: number) => number,
): SchemeValue => args.reduce<number>((acc, item) => op(acc, ensureNumber(item)), seed);

const compareChain = (
  args: SchemeValue[],
  op: (left: number, right: number) => boolean,
): SchemeValue => {
  if (args.length < 2) {
    throw new SchemeError("expected at least 2 arguments");
  }
  for (let index = 0; index < args.length - 1; index += 1) {
    if (!op(ensureNumber(args[index]), ensureNumber(args[index + 1]))) {
      return false;
    }
  }
  return true;
};

const eqv = (left: SchemeValue, right: SchemeValue): boolean => {
  if (left instanceof SymbolValue && right instanceof SymbolValue) {
    return left.name === right.name;
  }
  return left === right;
};

const equal = (left: SchemeValue, right: SchemeValue): boolean => {
  if (eqv(left, right)) {
    return true;
  }
  if (left instanceof Pair && right instanceof Pair) {
    return equal(left.car, right.car) && equal(left.cdr, right.cdr);
  }
  if (Array.isArray(left) && Array.isArray(right) && left.length === right.length) {
    return left.every((item, index) => equal(item, right[index]));
  }
  return false;
};

const bindFormals = (
  env: Environment,
  params: string[],
  restParam: string | null,
  args: SchemeValue[],
): void => {
  const required = params.length;
  if ((restParam === null && args.length !== required) || args.length < required) {
    throw new SchemeError(`wrong number of arguments: expected ${required}${restParam ? "+" : ""}, got ${args.length}`);
  }
  params.forEach((param, index) => env.define(param, args[index]));
  if (restParam) {
    env.define(restParam, arrayToList(args.slice(required)));
  }
};

const parseFormals = (formals: SchemeValue): { params: string[]; restParam: string | null } => {
  if (formals instanceof SymbolValue) {
    return { params: [], restParam: formals.name };
  }
  const params: string[] = [];
  let cursor: SchemeValue = formals;
  while (cursor instanceof Pair) {
    if (!(cursor.car instanceof SymbolValue)) {
      throw new SchemeError("lambda parameters must be symbols");
    }
    params.push(cursor.car.name);
    cursor = cursor.cdr;
  }
  if (cursor === EMPTY_LIST) {
    return { params, restParam: null };
  }
  if (cursor instanceof SymbolValue) {
    return { params, restParam: cursor.name };
  }
  throw new SchemeError("invalid formal parameter list");
};

const evalSequence = (body: SchemeValue[], env: Environment): SchemeValue => {
  let result: SchemeValue = UNSPECIFIED;
  for (const expr of body) {
    result = evaluate(expr, env);
  }
  return result;
};

const expandQuasiquote = (value: SchemeValue): SchemeValue => {
  if (!(value instanceof Pair)) {
    return arrayToList([new SymbolValue("quote"), value]);
  }
  if (value.car instanceof SymbolValue && value.car.name === "unquote") {
    return listToArray(value)[1] ?? (() => {
      throw new SchemeError("bad unquote");
    })();
  }
  if (
    value.car instanceof Pair &&
    value.car.car instanceof SymbolValue &&
    value.car.car.name === "unquote-splicing"
  ) {
    const spliceExpr = listToArray(value.car)[1] ?? (() => {
      throw new SchemeError("bad unquote-splicing");
    })();
    return arrayToList([
      new SymbolValue("append"),
      spliceExpr,
      expandQuasiquote(value.cdr),
    ]);
  }
  return arrayToList([
    new SymbolValue("cons"),
    expandQuasiquote(value.car),
    expandQuasiquote(value.cdr),
  ]);
};

const makePrimitive = (
  name: string,
  fn: (args: SchemeValue[], env: Environment) => SchemeValue,
): [string, PrimitiveProcedure] => [name, new PrimitiveProcedure(name, fn)];

const primitives = (): Array<[string, PrimitiveProcedure]> => [
  makePrimitive("+", (args) => numericFold(args, 0, (a, b) => a + b)),
  makePrimitive("-", (args) => {
    if (args.length === 0) {
      throw new SchemeError("expected at least 1 argument");
    }
    if (args.length === 1) {
      return -ensureNumber(args[0]);
    }
    const [first, ...rest] = args;
    return numericFold(rest, ensureNumber(first), (a, b) => a - b);
  }),
  makePrimitive("*", (args) => numericFold(args, 1, (a, b) => a * b)),
  makePrimitive("/", (args) => {
    if (args.length === 0) {
      throw new SchemeError("expected at least 1 argument");
    }
    if (args.length === 1) {
      return 1 / ensureNumber(args[0]);
    }
    const [first, ...rest] = args;
    return numericFold(rest, ensureNumber(first), (a, b) => a / b);
  }),
  makePrimitive("=", (args) => compareChain(args, (a, b) => a === b)),
  makePrimitive("<", (args) => compareChain(args, (a, b) => a < b)),
  makePrimitive(">", (args) => compareChain(args, (a, b) => a > b)),
  makePrimitive("<=", (args) => compareChain(args, (a, b) => a <= b)),
  makePrimitive(">=", (args) => compareChain(args, (a, b) => a >= b)),
  makePrimitive("number?", (args) => {
    ensureArgs(args, 1);
    return typeof args[0] === "number";
  }),
  makePrimitive("boolean?", (args) => {
    ensureArgs(args, 1);
    return typeof args[0] === "boolean";
  }),
  makePrimitive("symbol?", (args) => {
    ensureArgs(args, 1);
    return args[0] instanceof SymbolValue;
  }),
  makePrimitive("string?", (args) => {
    ensureArgs(args, 1);
    return typeof args[0] === "string";
  }),
  makePrimitive("pair?", (args) => {
    ensureArgs(args, 1);
    return args[0] instanceof Pair;
  }),
  makePrimitive("null?", (args) => {
    ensureArgs(args, 1);
    return args[0] === EMPTY_LIST;
  }),
  makePrimitive("list?", (args) => {
    ensureArgs(args, 1);
    try {
      ensureList(args[0]);
      return true;
    } catch {
      return false;
    }
  }),
  makePrimitive("procedure?", (args) => {
    ensureArgs(args, 1);
    return args[0] instanceof PrimitiveProcedure || args[0] instanceof LambdaProcedure;
  }),
  makePrimitive("not", (args) => {
    ensureArgs(args, 1);
    return args[0] === false;
  }),
  makePrimitive("cons", (args) => {
    ensureArgs(args, 2);
    return new Pair(args[0], args[1]);
  }),
  makePrimitive("car", (args) => {
    ensureArgs(args, 1);
    return ensurePair(args[0]).car;
  }),
  makePrimitive("cdr", (args) => {
    ensureArgs(args, 1);
    return ensurePair(args[0]).cdr;
  }),
  makePrimitive("list", (args) => arrayToList(args)),
  makePrimitive("append", (args) => {
    if (args.length === 0) {
      return EMPTY_LIST;
    }
    const [last, ...restReversed] = [...args].reverse();
    let tail = last;
    for (const list of restReversed) {
      const values = ensureList(list);
      tail = values.reduceRight<SchemeValue>((acc, item) => new Pair(item, acc), tail);
    }
    return tail;
  }),
  makePrimitive("reverse", (args) => {
    ensureArgs(args, 1);
    return arrayToList(ensureList(args[0]).reverse());
  }),
  makePrimitive("length", (args) => {
    ensureArgs(args, 1);
    return ensureList(args[0]).length;
  }),
  makePrimitive("eq?", (args) => {
    ensureArgs(args, 2);
    return eqv(args[0], args[1]);
  }),
  makePrimitive("eqv?", (args) => {
    ensureArgs(args, 2);
    return eqv(args[0], args[1]);
  }),
  makePrimitive("equal?", (args) => {
    ensureArgs(args, 2);
    return equal(args[0], args[1]);
  }),
  makePrimitive("display", (args) => {
    ensureArgs(args, 1);
    const value = args[0];
    process.stdout.write(typeof value === "string" ? value : describe(value));
    return UNSPECIFIED;
  }),
  makePrimitive("newline", (args) => {
    ensureArgs(args, 0);
    process.stdout.write("\n");
    return UNSPECIFIED;
  }),
  makePrimitive("write", (args) => {
    ensureArgs(args, 1);
    process.stdout.write(describe(args[0]));
    return UNSPECIFIED;
  }),
  makePrimitive("apply", (args, env) => {
    if (args.length < 2) {
      throw new SchemeError("expected at least 2 arguments");
    }
    const procedure = ensureProcedure(args[0]);
    const fixed = args.slice(1, -1);
    const tail = ensureList(args[args.length - 1]);
    return applyProcedure(procedure, [...fixed, ...tail], env);
  }),
  makePrimitive("map", (args, env) => {
    if (args.length < 2) {
      throw new SchemeError("expected at least 2 arguments");
    }
    const procedure = ensureProcedure(args[0]);
    const lists = args.slice(1).map(ensureList);
    const length = Math.min(...lists.map((items) => items.length));
    const values: SchemeValue[] = [];
    for (let index = 0; index < length; index += 1) {
      values.push(applyProcedure(procedure, lists.map((items) => items[index]), env));
    }
    return arrayToList(values);
  }),
];

const bindPrimitiveForms = (env: Environment): void => {
  for (const [name, procedure] of primitives()) {
    env.define(name, procedure);
  }
};

export const createGlobalEnvironment = (): Environment => {
  const env = new Environment();
  bindPrimitiveForms(env);
  env.define("#t", true);
  env.define("#f", false);
  return env;
};

export const applyProcedure = (
  procedure: PrimitiveProcedure | LambdaProcedure,
  args: SchemeValue[],
  env: Environment,
): SchemeValue => {
  if (procedure instanceof PrimitiveProcedure) {
    return procedure.fn(args, env);
  }
  const callEnv = new Environment(procedure.env);
  bindFormals(callEnv, procedure.params, procedure.restParam, args);
  return evalSequence(procedure.body, callEnv);
};

const expandCond = (clauses: SchemeValue[]): SchemeValue => {
  if (clauses.length === 0) {
    return UNSPECIFIED;
  }
  const clause = ensureList(clauses[0]);
  if (clause.length === 0) {
    throw new SchemeError("empty cond clause");
  }
  const [test, ...body] = clause;
  if (test instanceof SymbolValue && test.name === "else") {
    return arrayToList([new SymbolValue("begin"), ...body]);
  }
  const consequent =
    body.length === 0 ? test : arrayToList([new SymbolValue("begin"), ...body]);
  return arrayToList([
    new SymbolValue("if"),
    test,
    consequent,
    expandCond(clauses.slice(1)),
  ]);
};

const expandLet = (parts: SchemeValue[]): SchemeValue => {
  if (parts.length < 2) {
    throw new SchemeError("bad let");
  }
  const bindings = ensureList(parts[0]).map((binding) => ensureList(binding));
  const params = bindings.map((binding) => {
    if (!(binding[0] instanceof SymbolValue)) {
      throw new SchemeError("bad let binding");
    }
    return binding[0];
  });
  const values = bindings.map((binding) => binding[1]);
  return arrayToList([
    arrayToList([new SymbolValue("lambda"), arrayToList(params), ...parts.slice(1)]),
    ...values,
  ]);
};

export const evaluate = (expr: SchemeValue, env: Environment): SchemeValue => {
  let currentExpr: SchemeValue = expr;
  let currentEnv = env;

  while (true) {
    if (
      typeof currentExpr === "number" ||
      typeof currentExpr === "string" ||
      typeof currentExpr === "boolean" ||
      currentExpr === EMPTY_LIST ||
      currentExpr === UNSPECIFIED ||
      Array.isArray(currentExpr)
    ) {
      return currentExpr;
    }
    if (currentExpr instanceof SymbolValue) {
      return currentEnv.get(currentExpr.name);
    }
    if (!(currentExpr instanceof Pair)) {
      return currentExpr;
    }

    const items = listToArray(currentExpr);
    if (items.length === 0) {
      return EMPTY_LIST;
    }

    const [head, ...rest] = items;
    if (head instanceof SymbolValue) {
      switch (head.name) {
        case "quote":
          ensureArgs(rest, 1);
          return rest[0];
        case "if":
          if (rest.length < 2 || rest.length > 3) {
            throw new SchemeError("bad if");
          }
          currentExpr = isTruthy(evaluate(rest[0], currentEnv))
            ? rest[1]
            : (rest[2] ?? UNSPECIFIED);
          continue;
        case "begin":
          if (rest.length === 0) {
            return UNSPECIFIED;
          }
          for (let index = 0; index < rest.length - 1; index += 1) {
            evaluate(rest[index], currentEnv);
          }
          currentExpr = rest[rest.length - 1];
          continue;
        case "define": {
          if (rest.length < 2) {
            throw new SchemeError("bad define");
          }
          if (rest[0] instanceof Pair) {
            const signature = listToArray(rest[0]);
            const name = signature[0];
            if (!(name instanceof SymbolValue)) {
              throw new SchemeError("bad define");
            }
            const { params, restParam } = parseFormals(arrayToList(signature.slice(1)));
            currentEnv.define(name.name, new LambdaProcedure(params, restParam, rest.slice(1), currentEnv));
            return UNSPECIFIED;
          }
          ensureArgs(rest, 2);
          if (!(rest[0] instanceof SymbolValue)) {
            throw new SchemeError("bad define");
          }
          currentEnv.define(rest[0].name, evaluate(rest[1], currentEnv));
          return UNSPECIFIED;
        }
        case "set!":
          ensureArgs(rest, 2);
          if (!(rest[0] instanceof SymbolValue)) {
            throw new SchemeError("bad set!");
          }
          currentEnv.set(rest[0].name, evaluate(rest[1], currentEnv));
          return UNSPECIFIED;
        case "lambda": {
          if (rest.length < 2) {
            throw new SchemeError("bad lambda");
          }
          const { params, restParam } = parseFormals(rest[0]);
          return new LambdaProcedure(params, restParam, rest.slice(1), currentEnv);
        }
        case "and": {
          let value: SchemeValue = true;
          for (const part of rest) {
            value = evaluate(part, currentEnv);
            if (!isTruthy(value)) {
              return false;
            }
          }
          return value;
        }
        case "or":
          for (const part of rest) {
            const value = evaluate(part, currentEnv);
            if (isTruthy(value)) {
              return value;
            }
          }
          return false;
        case "cond":
          currentExpr = expandCond(rest);
          continue;
        case "let":
          currentExpr = expandLet(rest);
          continue;
        case "quasiquote":
          ensureArgs(rest, 1);
          currentExpr = expandQuasiquote(rest[0]);
          continue;
      }
    }

    const procedure = ensureProcedure(evaluate(head, currentEnv));
    const args = rest.map((part) => evaluate(part, currentEnv));
    return applyProcedure(procedure, args, currentEnv);
  }
};
