import { EMPTY_LIST, Pair, SchemeError, SchemeValue, SymbolValue, arrayToList } from "./runtime";

type Token = { type: "paren"; value: "(" | ")" } | { type: "dot" } | { type: "quote"; value: "'" | "`" | "," | ",@" } | { type: "string"; value: string } | { type: "atom"; value: string };

const tokenize = (source: string): Token[] => {
  const tokens: Token[] = [];
  let index = 0;

  while (index < source.length) {
    const char = source[index];

    if (/\s/.test(char)) {
      index += 1;
      continue;
    }
    if (char === ";") {
      while (index < source.length && source[index] !== "\n") {
        index += 1;
      }
      continue;
    }
    if (char === "(" || char === ")") {
      tokens.push({ type: "paren", value: char });
      index += 1;
      continue;
    }
    if (char === "'") {
      tokens.push({ type: "quote", value: "'" });
      index += 1;
      continue;
    }
    if (char === "`") {
      tokens.push({ type: "quote", value: "`" });
      index += 1;
      continue;
    }
    if (char === ",") {
      const next = source[index + 1];
      if (next === "@") {
        tokens.push({ type: "quote", value: ",@" });
        index += 2;
      } else {
        tokens.push({ type: "quote", value: "," });
        index += 1;
      }
      continue;
    }
    if (char === ".") {
      const next = source[index + 1];
      if (!next || /\s|\(|\)|;/.test(next)) {
        tokens.push({ type: "dot" });
        index += 1;
        continue;
      }
    }
    if (char === "\"") {
      let value = "";
      index += 1;
      while (index < source.length) {
        const current = source[index];
        if (current === "\"") {
          index += 1;
          break;
        }
        if (current === "\\") {
          const escaped = source[index + 1];
          if (escaped === undefined) {
            throw new SchemeError("unterminated string");
          }
          value += escaped === "n" ? "\n" : escaped === "t" ? "\t" : escaped;
          index += 2;
          continue;
        }
        value += current;
        index += 1;
      }
      tokens.push({ type: "string", value });
      continue;
    }

    const start = index;
    while (
      index < source.length &&
      !/\s/.test(source[index]) &&
      !"()'`,;".includes(source[index])
    ) {
      index += 1;
    }
    tokens.push({ type: "atom", value: source.slice(start, index) });
  }

  return tokens;
};

const readFromTokens = (tokens: Token[], position: { index: number }): SchemeValue => {
  const token = tokens[position.index];
  if (!token) {
    throw new SchemeError("unexpected end of input");
  }
  position.index += 1;

  if (token.type === "paren" && token.value === "(") {
    const values: SchemeValue[] = [];
    while (true) {
      const next = tokens[position.index];
      if (!next) {
        throw new SchemeError("unterminated list");
      }
      if (next.type === "paren" && next.value === ")") {
        position.index += 1;
        return arrayToList(values);
      }
      if (next.type === "dot") {
        position.index += 1;
        const tail = readFromTokens(tokens, position);
        const closing = tokens[position.index];
        if (!(closing && closing.type === "paren" && closing.value === ")")) {
          throw new SchemeError("dotted pair missing closing paren");
        }
        position.index += 1;
        return values.reduceRight<SchemeValue>((cdr, car) => new Pair(car, cdr), tail);
      }
      values.push(readFromTokens(tokens, position));
    }
  }

  if (token.type === "paren" && token.value === ")") {
    throw new SchemeError("unexpected )");
  }

  if (token.type === "quote") {
    const forms: Record<"'" | "`" | "," | ",@", string> = {
      "'": "quote",
      "`": "quasiquote",
      ",": "unquote",
      ",@": "unquote-splicing",
    };
    return arrayToList([new SymbolValue(forms[token.value]), readFromTokens(tokens, position)]);
  }

  if (token.type === "string") {
    return token.value;
  }

  if (token.type === "dot") {
    throw new SchemeError("unexpected dot");
  }

  if (token.value === "#t") {
    return true;
  }
  if (token.value === "#f") {
    return false;
  }
  if (/^[+-]?\d+(\.\d+)?$/.test(token.value)) {
    return Number(token.value);
  }
  if (token.value === "()") {
    return EMPTY_LIST;
  }
  return new SymbolValue(token.value);
};

export const read = (source: string): SchemeValue[] => {
  const tokens = tokenize(source);
  const position = { index: 0 };
  const expressions: SchemeValue[] = [];
  while (position.index < tokens.length) {
    expressions.push(readFromTokens(tokens, position));
  }
  return expressions;
};
