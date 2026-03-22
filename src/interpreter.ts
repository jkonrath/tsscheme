import { read } from "./parser";
import { Environment, SchemeValue, UNSPECIFIED, createGlobalEnvironment, describe, evaluate } from "./runtime";

export class Interpreter {
  readonly env: Environment;

  constructor(env = createGlobalEnvironment()) {
    this.env = env;
  }

  eval(source: string): SchemeValue[] {
    return read(source).map((expr) => evaluate(expr, this.env));
  }

  evalToString(source: string): string[] {
    return this.eval(source)
      .filter((value) => value !== UNSPECIFIED)
      .map((value) => describe(value));
  }
}
