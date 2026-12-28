/**
 * A lint rule for the tests: no element of the page in a comparison.
 *
 * When `expect(element)` fails, Bun prints the element with everything that hangs on it: the whole window of
 * happy-dom, and React's tree. One such line can take more than 20 GB of memory within two minutes. A short text
 * form for elements does not help, because Bun's comparison ignores it.
 *
 * The rule looks at the type of what is compared, on both sides, also inside a list or an object. So it finds
 * `expect(body())` as well, whatever the function is called. It cannot see what is behind `any` or `unknown`.
 */
import ts from 'typescript';

/** Only what is written as an object in the test is looked into: an interface can have an element somewhere without giving it to anybody. */
const WRITTEN_AS_OBJECT = ts.SymbolFlags.ObjectLiteral | ts.SymbolFlags.TypeLiteral;
/** A type can hold itself, or be made anew for ever. */
const MOST_TYPES = 500;

/** Whether a type is an element, or any other node of the page, or holds one. */
function holdsElement(checker, type, seen = new Set()) {
  if (seen.has(type) || seen.size > MOST_TYPES) return false;
  seen.add(type);
  if (type.isUnionOrIntersection()) return type.types.some((part) => holdsElement(checker, part, seen));
  if (type.getProperty('ownerDocument') && type.getProperty('nodeType')) return true;
  // What a list, a tuple, a NodeList or an HTMLCollection has in it.
  const item = checker.getIndexTypeOfType(type, ts.IndexKind.Number);
  if (item) return holdsElement(checker, item, seen);
  if (!type.symbol || !(type.symbol.flags & WRITTEN_AS_OBJECT)) return false;
  return type.getProperties().some((property) => holdsElement(checker, checker.getTypeOfSymbol(property), seen));
}

const isExpect = (node) => node.type === 'CallExpression' && node.callee.type === 'Identifier' && node.callee.name === 'expect';

/** `expect(a)` of `expect(a).not.toBe(b)`, for the whole of it. */
function expectOf(call) {
  let left = call.callee;
  while (left.type === 'MemberExpression') left = left.object;
  return isExpect(left) ? left : null;
}

export default {
  meta: {
    type: 'problem',
    docs: { description: 'No element of the page in an expect: when it fails, it can fill the memory' },
    schema: [],
    messages: {
      element:
        'When this comparison fails, Bun prints the element with the whole simulated browser behind it, up to 20 GB. ' +
        'Compare texts, numbers, true and false: expect(x !== null).toBe(true), expect(a === b).toBe(true), expect(list.length).toBe(2).',
    },
  },
  create(context) {
    const { program, esTreeNodeToTSNodeMap } = context.sourceCode.parserServices;
    if (!program) throw new Error('no-element-in-expect needs types: set parserOptions.project');
    const checker = program.getTypeChecker();
    const isElement = (node) => holdsElement(checker, checker.getTypeAtLocation(esTreeNodeToTSNodeMap.get(node)));

    return {
      CallExpression(node) {
        const compared = isExpect(node) ? null : expectOf(node);
        if (!isExpect(node) && !compared) return;
        if (compared?.arguments.some(isElement)) return; // It is reported there already.
        for (const argument of node.arguments) if (isElement(argument)) context.report({ node: argument, messageId: 'element' });
      },
    };
  },
};
