const test = require("node:test");
const assert = require("node:assert/strict");

const { Interpreter } = require("../dist/interpreter.js");

const evalToStrings = (source) => new Interpreter().evalToString(source);

const evalOne = (source) => {
  const results = evalToStrings(source);
  return results.at(-1);
};

test("reader handles quote and dotted pairs", () => {
  assert.equal(evalOne("'(1 2 3)"), "(1 2 3)");
  assert.equal(evalOne("'(1 . 2)"), "(1 . 2)");
});

test("basic arithmetic and comparisons work", () => {
  assert.equal(evalOne("(+ 1 2 3 4)"), "10");
  assert.equal(evalOne("(* 2 3 4)"), "24");
  assert.equal(evalOne("(< 1 2 3 4)"), "#t");
  assert.equal(evalOne("(>= 5 5 2)"), "#t");
});

test("define and lexical scoping work", () => {
  assert.equal(
    evalOne(`
      (begin
        (define x 10)
        (define (make-adder y)
          (lambda (z) (+ x y z)))
        ((make-adder 5) 7))
    `),
    "22",
  );
});

test("set! updates enclosing bindings", () => {
  assert.equal(
    evalOne(`
      (begin
        (define x 1)
        (define (bump)
          (begin
            (set! x (+ x 1))
            x))
        (bump)
        (bump))
    `),
    "3",
  );
});

test("if begin and cond evaluate correctly", () => {
  assert.equal(
    evalOne(`
      (begin
        (define x 7)
        (cond
          ((< x 0) 'negative)
          ((= x 7) 'match)
          (else 'other)))
    `),
    "match",
  );
});

test("and and or short-circuit in the usual Scheme way", () => {
  assert.equal(evalOne("(and #t 1 2 3)"), "3");
  assert.equal(evalOne("(or #f #f 'ok)"), "ok");
  assert.equal(evalOne("(and #t #f (undefined-proc))"), "#f");
});

test("lambda supports variadic rest arguments", () => {
  assert.equal(
    evalOne(`
      (begin
        (define gather (lambda xs xs))
        (gather 1 2 3))
    `),
    "(1 2 3)",
  );
  assert.equal(
    evalOne(`
      (begin
        (define mixed (lambda (x y . rest) rest))
        (mixed 1 2 3 4))
    `),
    "(3 4)",
  );
});

test("let expands and evaluates correctly", () => {
  assert.equal(evalOne("(let ((x 2) (y 5)) (+ x y))"), "7");
});

test("quasiquote and unquote compose lists", () => {
  assert.equal(
    evalOne("`(1 ,(+ 1 1) ,@(list 3 4) 5)"),
    "(1 2 3 4 5)",
  );
});

test("pairs and list procedures work", () => {
  assert.equal(evalOne("(car '(1 2 3))"), "1");
  assert.equal(evalOne("(cdr '(1 2 3))"), "(2 3)");
  assert.equal(evalOne("(append '(1 2) '(3 4))"), "(1 2 3 4)");
  assert.equal(evalOne("(reverse '(1 2 3))"), "(3 2 1)");
  assert.equal(evalOne("(length '(a b c d))"), "4");
});

test("predicates and equality forms work for supported data", () => {
  assert.equal(evalOne("(number? 42)"), "#t");
  assert.equal(evalOne("(symbol? 'hello)"), "#t");
  assert.equal(evalOne("(null? '())"), "#t");
  assert.equal(evalOne("(eq? 'a 'a)"), "#t");
  assert.equal(evalOne("(equal? '(1 (2 3)) '(1 (2 3)))"), "#t");
});

test("apply and map work on interpreter procedures", () => {
  assert.equal(evalOne("(apply + '(1 2 3 4))"), "10");
  assert.equal(
    evalOne("(map (lambda (x) (* x x)) '(1 2 3 4))"),
    "(1 4 9 16)",
  );
});

test("multiple expressions preserve top-level environment", () => {
  assert.deepEqual(
    evalToStrings(`
      (define radius 5)
      (* radius radius)
      radius
    `),
    ["25", "5"],
  );
});

test("unknown variables raise a Scheme error", () => {
  assert.throws(
    () => evalOne("(+ missing 1)"),
    /unbound variable: missing/,
  );
});
