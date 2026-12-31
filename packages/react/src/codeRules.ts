/**
 * codeRules.ts: which word of a code gets which of the six colors. Every language has a list of rules, and the first one that fits at a place counts.
 * What none of them finds stays gray. So a wrong rule gives a word another color, and nothing else can happen.
 *
 * Android has the same rules. `bun run code:rules` writes them for Kotlin, and both platforms have the same examples as their test. So a rule only
 * uses what every engine reads in the same way: no `\w`, `\s` or `\b`, no dot, no `^` and no `$`, and whatever looks back has an end. A test holds that.
 *
 * Many rules first look at a single letter, as in `(?=[ab])`. That costs nothing, and spares the long look back at all the other places.
 */

/** What a piece of code is. Each has a color of its own, `--color-code-keyword` and so on. */
export type NockerlCodeKind = 'keyword' | 'function' | 'string' | 'number' | 'type' | 'comment';

/** A kind, or `plain` for something that stays gray, so that no other rule finds a word in it. `>css` is left to the rules of that language. */
export type CodeRule = readonly [kind: NockerlCodeKind | 'plain' | `>${string}`, find: string];

/** The text as it stands there, so that a rule reads like any other regular expression. */
const re = String.raw;

// ─── what the languages have in common ───────────────────────────────────────

/** What a name begins with, and what else can stand in it: letters of every language. */
const L = re`A-Za-z_\u00c0-\ud7ff`;
const N = `${L}0-9`;
const NAME = re`(?<![${N}$])[${L}$][${N}$]*`;
/** The beginning of a line and its end, the rest of it, and the end of everything. */
const START = re`(?<![^\n])`;
const STOP = re`(?![^\n])`;
const REST = re`[^\n]*`;
const END = re`(?![\s\S])`;
/** The room in front of the first word of a line. */
const INDENT = re`(?<=${START}[ \t]{0,60})`;

const any = (words: string): string => `(?:${words.trim().split(/\s+/).join('|')})`;
/** Whole words. Behind a dot a word is the name of something, and so is one that hangs on a line, like `for` in `data-for`. */
const words = (all: string, not = ''): string => re`(?<![${N}$@.#-])${any(all)}(?![${N}$-]${not && `|${not}`})`;
/** In front of a colon, or of a sign that sets something, a word is the name of a field: `{ default: 1 }`. */
const FIELD = re`\??:(?!:)|=(?![=>])`;
/** Behind `case`, a colon follows as well. */
const values = (all: string): CodeRule => ['number', re`${words(all, FIELD)}|(?<=(?<![${N}.-])case[ ])${any(all)}(?=:)`];

const SLASHES: CodeRule = ['comment', re`\/\/${REST}|\/\*[\s\S]*?(?:\*\/|${END})`];
const HASH: CodeRule = ['comment', re`(?<![^ \t\n;])#${REST}`];
const DOUBLE = re`(?<!\\)"[^"\\\n]*(?:\\[^\n][^"\\\n]*)*"`;
const SINGLE = re`(?<!\\)'[^'\\\n]*(?:\\[^\n][^'\\\n]*)*'`;
/** Over several lines. While it is written, it goes on to the end, so it never changes its color. */
const THREE = re`"""[\s\S]*?(?:"""|${END})`;
const LETTER = re`'(?:[^'\\\n]|\\[^\n][^'\\\n]*)'`;
const NUMBER: CodeRule = ['number', re`(?<![${N}$.])(?:0[xXbBoO][0-9a-fA-F_]+|[0-9][0-9_]*(?:\.[0-9][0-9_]*)?(?:[eE][+-]?[0-9]+)?|\.[0-9]+)[${N}]*`];
/** A name with a bracket behind it, also with a type in between. */
const CALL: CodeRule = ['function', re`${NAME}(?=(?:<[^()=;\n]*>)?\()`];
/** A name with a large first letter. One that has only large letters is a constant. */
const CAPITAL: CodeRule = ['type', re`(?<![${N}$])[A-Z](?:[${N}$]*[a-z][${N}$]*)?(?![${N}$])`];
/** The name of a class, also when a bracket follows. */
const MADE: CodeRule = ['type', re`(?=[A-Z])(?<=[ ])(?<=(?<![${N}.])(?:class|interface|object|struct|enum|protocol|extension|actor)[ ])[A-Z][${N}]*`];

/** A call that has its last argument behind it, in curly brackets. A type can have them there as well, but it does not begin a line. */
const BLOCK: CodeRule = ['function', re`(?=[A-Z])(?:${INDENT}|(?<=(?:(?<![=!<>])=|[{(])[ ]?|return[ ]))[A-Z][${N}]*(?=[ ]\{)`];

// ─── TypeScript and React ────────────────────────────────────────────────────

/** A text in backticks. The code in it may have such a text again, and so on, four of them deep. */
const backticks = (inner: string): string =>
  re`(?<!\\)\`[^\`\\$]*(?:(?:\\[\s\S]|\$(?!\{)|\$\{[^{}\`]*(?:(?:${inner}|\{[^{}\`]*(?:(?:${inner}|\{[^{}\`]*\})[^{}\`]*)*\})[^{}\`]*)*\})[^\`\\$]*)*\``;
const TEMPLATE = backticks(backticks(backticks('`[^`]*`')));

const SMALL_TYPES = any('any bigint boolean never number object string symbol unknown');
const TYPESCRIPT: CodeRule[] = [
  ['comment', re`(?<![\s\S])#!${REST}`],
  SLASHES,
  ['string', re`${DOUBLE}|${SINGLE}|${TEMPLATE}|(?<!\\)\`[\s\S]*`],
  // A slash divides. Only where something begins, a regular expression begins with it.
  ['string', re`(?=\/)(?<=(?:[(=,:!&|?{;\[]|return|=>)(?:[ ]|\n[ \t]{0,60})?)\/(?![*/>])[^\\/\[\n]*(?:(?:\\[^\n]|\[(?:[^\]\\\n]|\\[^\n])*\])[^\\/\[\n]*)*\/[a-z]*`],
  values('true false null undefined NaN Infinity'),
  ['keyword', words('await break catch class const continue debugger delete do else enum export extends finally for function if implements import in instanceof interface let new return static super switch this throw try typeof var void while with yield', FIELD)],
  ['keyword', re`(?<![${N}$@.#-])(?:case(?![${N}$?:=-])|default(?![${N}$?:=-]|[ ]?[,})])|default(?=:[ \t]*(?:${STOP}|[{/]|return|throw|break|continue)))`],
  // These are often names as well, like `type` and `from`. What stands behind them says which.
  ['keyword', re`(?<![${N}$@.#-])(?:from(?=[ ]*["'])|type(?=[ ]+(?:${NAME}[ ]*(?:[=<,}]|${STOP})|[{*]))|(?:abstract|async|declare|infer|keyof|namespace|override|private|protected|public|readonly|unique|asserts|accessor)(?=[ ]+[${L}$\[{(*#])|async(?=\()|constructor(?=[ ]?\()|(?:get|set)(?=[ ]+[${L}$\[#][${N}$\].]*[ ]*\())`],
  ['keyword', re`(?=[aiso])(?<=[^ \n,({\[:=][ ])(?:as|satisfies|is|of)(?=[ ][^=?:.,;)&| ])`],
  // The same goes for these: only behind a colon and the like they are types.
  ['type', re`(?=[abnosu])(?<![${N}$])(?:(?<=:[ ]?)${SMALL_TYPES}|(?<=(?:[|&<(\[=,]|=>|[ ](?:as|is|extends|keyof|readonly|satisfies|in))[ ]?)${SMALL_TYPES}(?![ ]?=(?!>)))(?![${N}$?:-]|[ ]?(?:[(.+*]|\/(?!\/))|[ ]-)`],
  NUMBER,
  ['type', re`@[${L}][${N}.]*`],
  CALL,
  ['function', re`(?<=[ ])(?<=(?:const|let|var)[ ])${NAME}(?=(?:: [^=\n]+)?[ ]=[ ](?:async[ ])?(?:\([^()\n]*\)(?:: [^=\n]+)?|${NAME})[ ]=>)`],
  CAPITAL,
];

/** Behind a type in angle brackets, code can go on with these. Then it is no text. */
const GOES_ON = `(?!${any('extends implements as satisfies is in of export import const let var function class interface type return declare async if for while')}[ ])`;
/** The words between two tags. The first of them ends with a quote, a bracket or on a line of its own, or it is a short one. */
const BETWEEN_TAGS = re`(?<=>)(?:(?<=["'}/]>)|(?<=\n[ \t]{0,60}>)|(?<=(?:[ \n({>}?:&|,]|(?<![\s\S]))<\/?(?:[A-Za-z][${N}.-]{0,60})?>))[ \t\n]*${GOES_ON}(?:[${N}\u2018\u2019\u201c\u201d\u2026!?$#%*+-]|&(?=[a-z#]))[^<>{}=\`]*(?=[<{]|${END})`;
/** A sentence that goes on behind a word in bold, and one behind something in curly brackets. */
const BEHIND_A_TAG = re`(?<=>)(?<=<\/[A-Za-z][${N}.-]{0,60}>)[ ]?[,.:;(][^<>{}=\`'"\n]*(?=[<{])|(?<=\})[^<>{}\n;=()]*[A-Za-z][^<>{}\n;=()]*(?=<\/)`;
const REACT: CodeRule[] = [['plain', `${BETWEEN_TAGS}|${BEHIND_A_TAG}`], ['keyword', re`(?<=<\/?)(?!${SMALL_TYPES}(?:>|[ ][|&]))[a-z][${N}.-]*(?=[ \n>/]|${END})`], ...TYPESCRIPT];

// ─── Kotlin and Swift ────────────────────────────────────────────────────────

const KOTLIN_MODIFIERS = 'abstract actual annotation companion const data enum expect external final infix inline inner internal lateinit open operator override private protected public sealed suspend tailrec value vararg';
const KOTLIN: CodeRule[] = [
  SLASHES,
  ['string', re`${THREE}|(?<!\\)"[^"\\\n$]*(?:(?:\\[^\n]|\$(?!\{)|\$\{[^{}"\n]*(?:(?:"[^"\n]*"|\{[^{}\n]*\})[^{}"\n]*)*\})[^"\\\n$]*)*"|${LETTER}`],
  ['type', re`@[${L}][${N}.]*`],
  // A name in backticks can be a whole sentence.
  ['function', re`\`[^\`\n]*\`(?=[ ]?\()`],
  ['plain', re`\`[^\`\n]*\``],
  values('true false null'),
  ['keyword', words('as break class continue do else for fun if import in interface is object package return super this throw try typealias val var when while', FIELD)],
  // In front of a declaration these say more about it. Everywhere else they are names, like `value` and `data`.
  ['keyword', re`(?<![${N}$@.])(?:${any(KOTLIN_MODIFIERS)}(?=[ \n]+${any(`${KOTLIN_MODIFIERS} class constructor fun get interface object set val var`)}(?![${N}$(])|[ ]\()|(?:vararg|reified|crossinline|noinline)(?=[ ][${L}]))`],
  ['keyword', re`(?<![${N}$@.])(?:suspend(?=[ ]*[({])|init(?=[ ]*\{)|constructor(?=[ ]*\()|(?:catch|finally)(?=[ ]*[({])|out(?=[ ][A-Z])|where(?=[ ][A-Z][${N}]*[ ]?:))|(?<=[ ])by(?=[ ][${L}])|(?=[gs]et\()(?<=${START}[ \t]{0,60}(?:(?:private|internal|protected|inline)[ ])?)(?:get|set)`],
  NUMBER,
  MADE,
  CALL,
  BLOCK,
  ['function', re`(?<![${N}$])(?<!:[ ])[a-z_][${N}]*(?=[ ]\{)|(?<=::)[a-z_][${N}]*`],
  CAPITAL,
];

/** Round brackets with a text in them, or with others of them, four deep. */
const round = (inner: string): string => re`\([^()"\n]*(?:(?:"[^"\n]*"|${inner})[^()"\n]*)*\)`;
const ROUND = round(round(round(re`\([^()"\n]*\)`)));
const SWIFT: CodeRule[] = [
  SLASHES,
  ['string', re`(#+)"(?:[\s\S]*?"\1|[\s\S]*)|${THREE}|(?<!\\)"[^"\\\n]*(?:\\(?:${ROUND}|[^(\n])[^"\\\n]*)*"`],
  ['type', re`@[${L}][${N}]*`],
  ['keyword', '#[a-z]+[A-Za-z]*'],
  values('true false nil'),
  ['keyword', words('associatedtype break catch class continue defer deinit do else enum extension fallthrough fileprivate final func guard if import init inout internal lazy let mutating nonisolated nonmutating override precedencegroup private protocol public repeat required rethrows return self Self static struct subscript super switch throw throws try typealias unowned var weak while', re`\??:|=(?!=)`)],
  // In front of a colon these are the name of what a call gets: `move(for: view)`.
  ['keyword', re`(?<![${N}$@.#-]|[(,][ ]?)(?:as|await|async|for|in|is|where)(?![${N}$:(-])|(?<![${N}.])(?:(?:await|async)(?=[ ][${L}{(])|case(?![${N}:])|default(?=:)|(?:actor|open|indirect|convenience|dynamic|isolated|sending)(?=[ ][${L}]+[ ]?[${L}{:]?))`],
  ['keyword', re`(?=[gswd])(?<![${N}])${INDENT}(?:get|set|willSet|didSet)(?=[ ]*[{(]|[ ]*${STOP})|(?<=[:<>(,=][ ]?|->[ ])(?:any|some)(?=[ ][A-Z])`],
  NUMBER,
  MADE,
  CALL,
  BLOCK,
  // `if isOpen {` is no call. `.map { $0.name }` is one, and so is `.overlay {` on a line of its own.
  ['function', re`(?=[a-z])(?<=\.)(?:(?<=(?:${START}[ \t]{0,60}|[)}])\.)[a-z][${N}]*(?=[ ]\{)|[a-z][${N}]*(?=[ ]\{[ ](?:\$0|[${L}][${N}]*[ ]in[ ])))`],
  CAPITAL,
];

// ─── Python, Rust, Go and SQL ────────────────────────────────────────────────

const PYTHON_TYPES = 'bool bytes dict float frozenset int list object set str tuple';
const PYTHON: CodeRule[] = [
  HASH,
  ['string', re`(?<![${N}])[rRbBfFuU]{0,2}(?:${THREE}|'''[\s\S]*?(?:'''|${END})|${DOUBLE}|${SINGLE})`],
  ['type', re`(?=@)${INDENT}@[${N}.]+`],
  values('True False None'),
  ['keyword', words('and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield self cls', '=(?!=)')],
  // `match = …` is a name.
  ['keyword', re`(?=[mc]a)(?<![${N}])${INDENT}(?:match|case)(?=[ ](?!=)[^\n]*:[ ]*(?:#${REST})?${STOP})`],
  // `size: int = 8`, but `list = []` is a name.
  ['type', re`(?<=(?::|->)[ ])${any(PYTHON_TYPES)}(?![${N}])|${words(PYTHON_TYPES, '[ ]?=(?!=)|:')}`],
  NUMBER,
  MADE,
  CALL,
  CAPITAL,
];

const RUST: CodeRule[] = [
  SLASHES,
  ['string', re`b?r(#*)"(?:[\s\S]*?"\1|[\s\S]*)|(?<!\\)b?"[^"\\]*(?:\\[\s\S][^"\\]*)*(?:"|${END})|b?${LETTER}`],
  ['type', re`#!?\[[^\n\]]*\]|'[a-z_][a-z0-9_]*(?![a-z0-9_'])`],
  values('true false'),
  ['keyword', words('as async await break const continue crate dyn else enum extern fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait type unsafe use where while', '=(?!=)|:(?!:)')],
  ['keyword', re`(?<=\.)await(?![${N}(])`],
  ['type', words('bool char f32 f64 i8 i16 i32 i64 i128 isize str u8 u16 u32 u64 u128 usize')],
  NUMBER,
  ['function', re`(?<![${N}])[a-z_][${N}]*(?:!(?=[ ]?[(\[{])|(?=(?:::<[^>\n]*>)?\())`],
  CAPITAL,
];

const GO_TYPES = 'any bool byte complex64 complex128 error float32 float64 int int8 int16 int32 int64 rune string uint uint8 uint16 uint32 uint64 uintptr';
const GO: CodeRule[] = [
  SLASHES,
  ['string', re`${DOUBLE}|\`[^\`]*(?:\`|${END})|${LETTER}`],
  values('true false nil iota'),
  ['keyword', words('break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var')],
  ['type', re`(?<=(?<![${N}.])(?:var|const)[ ][${N}]{1,40}[ ])${any(GO_TYPES)}(?![${N}])|${words(GO_TYPES, re`:|[ ]:?=|\.`)}`],
  ['type', re`(?<=\.\.\.)[a-z][a-z0-9]*|(?<=(?<![${N}.])type[ ])${NAME}`],
  NUMBER,
  CALL,
  // In front of a colon it is a field: `Server{Addr: addr}`.
  ['type', re`(?<![${N}])[A-Z](?:[${N}]*[a-z][${N}]*)?(?![${N}]|:(?!=))`],
];

/** In small letters and in large ones. */
const both = (all: string): string => `${all} ${all.toUpperCase()}`;
const SQL: CodeRule[] = [
  ['comment', re`--${REST}|\/\*[\s\S]*?(?:\*\/|${END})`],
  ['string', `'[^']*(?:''[^']*)*(?:'|${END})`],
  // The name of a table or a column.
  ['plain', '"[^"\\n]*"|`[^`\\n]*`'],
  ['keyword', re`(?<![${N}])(?:not null|is null|is not null|no action|set null|NOT NULL|IS NULL|IS NOT NULL|NO ACTION|SET NULL)(?![${N}])`],
  values(both('null true false')),
  ['type', words(both('bigint bigserial boolean bytea char date decimal double integer int json jsonb numeric precision real serial smallint text time timestamp timestamptz uuid varchar vector'), re`[ ]?\.`)],
  // Some words have a bracket behind them, and are no function.
  ['function', re`(?<![${N}])[${L}][${N}]*(?=\()(?<!${any(both('in on by as key and or not set values exists unique check using over filter index table'))})`],
  ['keyword', words(both('add after all alter analyze and as asc before begin between by cascade case check column commit conflict constraint create cross current database default delete desc distinct do drop each else end except execute exists explain extension filter first for foreign from full function grant group having if ilike in index inner insert intersect into is join key language last lateral left like limit local materialized natural not nothing nulls of off offset on only or order outer over partition policy preceding primary procedure recursive references rename replace restrict returning returns revoke right rollback row rows schema select sequence set table temporary then to transaction trigger truncate union unique update using values view when where window with'))],
  NUMBER,
];

// ─── the shell ───────────────────────────────────────────────────────────────

/** Where a command begins: with a line that is no second part of the one above, behind a sign, behind the label of a `case`, or behind a word like `then`. */
const COMMAND = re`(?=[${L}./~])(?<![${N}./~+:-])(?:${INDENT}(?<!\\\n[ \t]{0,60})|(?<=(?:[|;&({!]|\$\()[ ]?)|(?<=${START}[$][ ])|(?<=\)[ ])(?<=${START}[ \t]{0,60}[^ \t()\n]{1,60}\)[ ])|(?<=(?<![${N}-])(?:if|then|do|else|elif|while|until|sudo|exec|time|xargs|nohup|env)[ ]))`;
/** A text in quotes can have a command in brackets in it, and that one such a text again, and so on, four deep. */
const quoted = (brackets: string): string => re`(?<!\\)"[^"\\$]*(?:(?:\\[\s\S]|\$(?!\()|\$${brackets})[^"\\$]*)*"`;
const brackets = (inner: string): string => re`\([^()"'\\]*(?:(?:\\[\s\S]|'[^']*'|${quoted(inner)}|${inner})[^()"'\\]*)*\)`;
const QUOTED = quoted(brackets(brackets(brackets(re`\([^()]*\)`))));
/** A text of several lines, from `<<EOF` to `EOF`. */
const LONG_TEXT = re`(?<!<)<<-?[ ]?(["']?)([A-Za-z_][A-Za-z0-9_]*)\1${REST}\n(?:(?:[\s\S]*?\n)?[ \t]*\2${STOP}|[\s\S]*)`;
const BASH: CodeRule[] = [
  HASH,
  ['string', LONG_TEXT],
  ['string', re`${QUOTED}|\$'[^'\\]*(?:\\[\s\S][^'\\]*)*'|'[^']*(?:'|${END})|(?<!\\)"[\s\S]*`],
  ['type', re`\$(?:\{(?:[^{}\n]|\{[^{}\n]*\})*\}|[A-Za-z_][A-Za-z0-9_]*|[0-9?#@*$!-])`],
  ['keyword', re`${COMMAND}${any('if then else elif fi for while until do done case esac function select return exit export local readonly declare set unset shift trap break continue')}(?![${N}=./-]|[ ]*\))|(?<=(?<![${N}-])(?:for|case|select)[ ][^ \n;]{1,80}[ ])in(?=[ \n]|${END})`],
  ['function', re`${COMMAND}[${L}./~][${N}./~+:-]*(?![${N}=]|[ ]*\)|\+=|\[)`],
  ['number', re`(?<=[ \t\n=])-?[0-9]+(?=[ \t\n;)]|${END})`],
];
/** A command that somebody looks over before it runs, or after it. Only the programs have a color, the texts in quotes and the numbers. So one sees at once what runs. */
const COMMANDS: CodeRule[] = BASH.map(([kind, find]) => [kind === 'keyword' || kind === 'type' || find === LONG_TEXT ? 'plain' : kind, find]);

// ─── JSON, YAML, CSS and HTML ────────────────────────────────────────────────

const JSON_RULES: CodeRule[] = [SLASHES, ['keyword', re`${DOUBLE}(?=[ \t\n]*:)`], ['string', DOUBLE], ['number', re`(?<![${N}.])-?[0-9][0-9.eE+-]*`], values('true false null')];

const YAML: CodeRule[] = [
  HASH,
  // Behind `|` and `>` stands a text of several lines, as far as they begin where its first one does. Nothing in it is a setting.
  ['plain', re`(?=[ ])(?<=\n)(?<=\n[^#\n]{0,200}[ ][|>][+-]?[0-9]?\n)([ ]+)${REST}(?:\n(?:\1${REST}|[ \t]*${STOP}))*`],
  ['keyword', re`(?=[${N}./$@*"'-])(?<![^ \n{,])(?<=${START}[ ]{0,80}(?:-[ ]{1,4})?(?:-[ ]{1,4})?|[{,][ ]{0,4})(?!-[ ])(?:[${N}./$@*-][${N} ./$@*()-]*|${DOUBLE}|${SINGLE})(?=:(?:[ ]|${STOP}))`],
  ['string', re`(?<=[ \n\[{,(!])(?:${DOUBLE}|${SINGLE})`],
  ['type', re`(?<=[ ])[&*!][${N}.-]+(?=[ \n,\]}])`],
  ['number', re`(?=[tfnyo~0-9-])(?<=(?:[:,\[]|-)[ ]{1,4}|\[)(?:true|false|null|yes|no|on|off|~|-?[0-9][0-9_.]*)(?=[ ]*(?:[,\]}]|#|${STOP}))`],
];

const CSS_COMMENT: CodeRule = ['comment', re`\/\*[\s\S]*?(?:\*\/|${END})|(?<![^ \t\n;{}])\/\/${REST}`];
/** What stands in front of a curly bracket: `.card:hover > .title`. */
const SELECTOR: CodeRule[] = [
  CSS_COMMENT,
  ['string', `${DOUBLE}|${SINGLE}`],
  ['number', re`(?<![${N}.#-])[0-9]+(?:\.[0-9]+)?(?:%|n(?![a-z]))?`],
  ['type', re`[.#]?[A-Za-z_-][${N}-]*|&?::?[a-z-]+|&`],
];
/** It begins where something else is over: with the code, behind a bracket or a semicolon, or behind a comment. It is no `color: red`. */
const SELECTS = re`(?:(?<=(?<![\s\S])|[{};]|\*\/)|(?<=\n)(?<=\/\/[^\n]{0,200}\n))(?![ \t\n]*-{0,2}[A-Za-z][${N}-]*[ ]*:[ \t\n])`;
const CSS: CodeRule[] = [
  CSS_COMMENT,
  ['>selector', re`${SELECTS}[^;{}@/"']*(?:(?:"[^"\n]*"|'[^'\n]*'|\/(?![*/]))[^;{}@/"']*)*(?=\{|${END})`],
  ['string', `${DOUBLE}|${SINGLE}`],
  // `color: red` sets something, and `a:hover {` does not.
  ['keyword', re`@[a-zA-Z-]+|![a-z]+|(?<=[{; \t\n])-{0,2}[A-Za-z][${N}-]*(?=[ ]*:(?:[ \t\n](?![^;}\n]*\{)|[^ \t\n:;{}][^;{}\n]*[;}]))`],
  ['plain', re`--[${N}-]+`],
  ['number', re`#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})(?![${N}-])|(?<![${N}#-])[+-]?(?:[0-9]+\.?[0-9]*|\.[0-9]+)(?:%|[a-z]+)?`],
  ['function', re`(?<![${N}-])[${N}-]+(?=\()`],
];

const HTML: CodeRule[] = [
  ['comment', re`<!--[\s\S]*?(?:-->|${END})`],
  ['>css', re`(?<=>)(?<=<style[^<>]{0,200}>)[\s\S]*?(?=<\/style|${END})`],
  ['>typescript', re`(?<=>)(?<=<script[^<>]{0,300}>)[\s\S]*?(?=<\/script|${END})`],
  ['keyword', re`(?<=<[/!]?)[A-Za-z][${N}:.-]*`],
  ['function', re`(?<=[ \t\n])[${N}:@.*#-]+(?==["'{])`],
  ['string', re`(?<==)(?:"[^"]*(?:"|${END})|'[^']*(?:'|${END}))`],
  ['number', '&#?[A-Za-z0-9]+;'],
];

// ─── settings, Docker, GraphQL, Markdown and Lisp ────────────────────────────

/** One setting on each line: TOML, INI, the units of systemd, `.properties`, and the lists of files that Git leaves out. */
const TOML: CodeRule[] = [
  ['comment', re`(?<![^ \t\n])#${REST}|(?=;)${INDENT};${REST}`],
  ['type', re`(?=\[)${INDENT}\[\[?[A-Za-z0-9_"'][^\n\]]*\]\]?(?=[ \t]*(?:#${REST})?${STOP})`],
  ['string', re`(?<![${N}])(?:${THREE}|'''[\s\S]*?(?:'''|${END}))`],
  ['keyword', re`(?=[${N}"'./-])(?:${INDENT}|(?<=[{,][ ]{0,4}))(?:${DOUBLE}|${SINGLE}|[${N}./-]+)(?=[ \t]*[=:](?!//))`],
  ['string', re`(?<![${N}])(?:${DOUBLE}|${SINGLE})`],
  // Only as the whole value. A path has numbers in it, too.
  ['number', re`(?=[tf0-9+-])(?<=[=:,\[][ ]{0,4})(?:true|false|[+-]?(?:0[xob][0-9a-fA-F_]+|[0-9][0-9_]*(?:\.[0-9_]+)?(?:[eE][+-]?[0-9]+)?))(?=[ \t]*(?:[,\]}#;]|${STOP}))`],
];

const DOCKER: CodeRule[] = [
  ['comment', re`(?=#)${INDENT}#${REST}`],
  // What it runs is a command, also over several lines.
  ['>bash', re`(?<=${START}[ \t]{0,20}(?:RUN|run)[ ](?!\[))(?:[^\\\n]|\\[\s\S])+`],
  ['keyword', re`(?=[A-Za-z])${INDENT}(?:${any('FROM RUN CMD LABEL MAINTAINER EXPOSE ENV ADD COPY ENTRYPOINT VOLUME USER WORKDIR ARG ONBUILD STOPSIGNAL HEALTHCHECK SHELL')}|${any('from run cmd label maintainer expose env add copy entrypoint volume user workdir arg onbuild stopsignal healthcheck shell')})(?=[ \t])|(?<=[ ])(?:AS|as)(?=[ ])|(?<=(?:ONBUILD|HEALTHCHECK)[ ][^\n]{0,80})${any('RUN CMD COPY ADD NONE')}(?=[ ]|${STOP})`],
  ['string', re`${DOUBLE}|${SINGLE}`],
  ['type', re`\$(?:\{[^{}\n]*\}|[A-Za-z_][A-Za-z0-9_]*)|(?<=[ ])--[a-z-]+(?==|[ ])`],
  ['number', re`(?<![${N}.:/-])[0-9]+(?:\.[0-9]+)*[smh]?(?![${N}.:/-])`],
];

const GRAPHQL: CodeRule[] = [
  HASH,
  ['string', re`${THREE}|${DOUBLE}`],
  ['plain', re`\$[${N}]+`],
  ['type', re`@[A-Za-z_][${N}]*|(?<![${N}$])ID(?![${N}])`],
  values('true false null'),
  // They begin a line. Further in, any of them can be the name of a field.
  ['keyword', re`(?=[a-z])(?:${START}|(?<=${START}extend[ ]))${any('directive enum extend fragment input interface mutation query scalar schema subscription type union')}(?![${N}:])|(?<=[ ])(?:implements|repeatable)(?=[ ])|(?<=\.\.\.[ ]?|${START}fragment[ ][${N}]{1,60}[ ]|${START}directive[ ][^\n]{1,200}[ ])on(?=[ ])`],
  NUMBER,
  CALL,
  CAPITAL,
];

/** Code between two lines of ` ``` `, in the colors of its own language. */
const fenced = (language: string, names: string): CodeRule => [`>${language}`, re`(?<=${START}[ ]{0,8}\`\`\`(?:${names})(?:[ ][^\n]{0,80})?\n)(?![ ]*\`\`\`)[\s\S]*?(?=\n[ ]{0,8}\`\`\`|${END})`];
const MARKDOWN: CodeRule[] = [
  // The settings at its beginning, between two lines of `---`.
  ['>yaml', re`(?<=(?<![\s\S])---\n)[\s\S]*?(?=\n---${STOP}|${END})`],
  fenced('typescript', 'ts|typescript|mts'),
  fenced('react', 'tsx|jsx|js|javascript|mjs'),
  fenced('bash', 'bash|sh|shell|zsh'),
  fenced('json', 'jsonc?|json5'),
  fenced('kotlin', 'kotlin|kts?'),
  fenced('swift', 'swift'),
  fenced('python', 'python|py'),
  fenced('yaml', 'ya?ml'),
  fenced('sql', 'sql'),
  fenced('css', 'css'),
  fenced('html', 'html|xml|svg'),
  ['comment', re`<!--[\s\S]*?(?:-->|${END})|(?=[\`~])${INDENT}(?:\`\`\`|~~~)${REST}|(?=>)${INDENT}>${REST}|(?=[-*_])${START}(?:---+|\*\*\*+|___+)[ ]*${STOP}`],
  ['keyword', re`(?=#)${START}#{1,6}[ ]${REST}`],
  ['string', re`(?<!\`)\`\`[^\n]+?\`\`(?!\`)|(?<!\`)\`[^\`\n]+\`(?!\`)`],
  ['number', re`(?=[-*+0-9])${INDENT}(?:[-*+]|[0-9]{1,3}[.)])(?=[ ])(?:[ ]\[[ xX]\](?=[ ]))?`],
  ['type', re`(?<=\]\()[^()\n ]+(?=[ )])|<https?:[^>\n ]+>|(?<=${START}\[[^\]\n]{1,80}\]:[ ]{0,4})[^ \n]+`],
  ['function', re`(?=\[)!?\[[^\[\]\n]+\](?=\()`],
];

/** What can stand in a name in Lisp is nearly everything: `string-upcase`, `1+`, `*standard-output*`. */
const ATOM = re`[^ \t\n()\[\]{}"';,\`|#]`;
const LISP: CodeRule[] = [
  ['comment', re`(?<!\\);${REST}|#\|[\s\S]*?(?:\|#|${END})`],
  // One letter, `#\a` or `#\Space`. A quote or a bracket can be one, too.
  ['string', re`#\\(?:[A-Za-z][A-Za-z0-9_-]*|[\s\S])|(?<!\\)"[^"\\]*(?:\\[\s\S][^"\\]*)*(?:"|${END})`],
  ['type', re`(?<!${ATOM})(?:#?:|&)[A-Za-z*+%][^ \t\n()\[\]{}"';,\`|]*`],
  ['number', re`(?<!${ATOM}|#)(?:nil|NIL|t|T|true|false)(?!${ATOM})|(?<!${ATOM}|#)(?:[+-]?[0-9]+(?:/[0-9]+|\.[0-9]*)?(?:[esfdlESFDL][+-]?[0-9]+)?|\.[0-9]+)(?!${ATOM})|#[xXbBoO][0-9a-fA-F/+-]+`],
  // The name of what is made, behind the word that makes it.
  ['type', re`(?<=\((?:defclass|defstruct|deftype|defpackage|in-package|define-condition|defprotocol|defrecord|ns)[ ]\(?)${ATOM}+`],
  ['keyword', re`(?<=\()${any('and block case catch cond ccase ctypecase declaim declare defclass defconstant defgeneric define-condition define-compiler-macro define-modify-macro define-setf-expander define-symbol-macro defmacro defmethod defn defn- def defmulti defpackage defparameter defprotocol defrecord defsetf defstruct deftype defun defvar destructuring-bind do do* dolist dotimes ecase etypecase eval-when flet fn for go handler-bind handler-case if ignore-errors in-package labels lambda let let* locally loop macrolet multiple-value-bind multiple-value-call multiple-value-prog1 multiple-value-setq ns or prog prog* prog1 prog2 progn progv quote recur restart-bind restart-case return return-from setf setq symbol-macrolet tagbody the throw try typecase unless unwind-protect when with-accessors with-open-file with-open-stream with-output-to-string with-slots').replaceAll('*', '[*]')}(?!${ATOM})`],
  // The first word in brackets is what gets called. Behind `defun` and `lambda`, and in a list with a quote, it is only a name.
  ['function', re`(?=[^ \t\n()\[\]{}"';,\`|#0-9:&])(?<=(?<!['\`])\()(?<!\((?:lambda|(?:defun|defmacro|defgeneric|defmethod)[ ]${ATOM}{1,60})[ ]\()${ATOM}+|(?<=\()1[+-](?!${ATOM})|(?<=\((?:defun|defmacro|defgeneric|defmethod|defn-?)[ ])${ATOM}+`],
];

/** The rules of each language, by the name that its sign has. */
export const CODE_RULES: Readonly<Record<string, readonly CodeRule[]>> = {
  typescript: TYPESCRIPT,
  react: REACT,
  kotlin: KOTLIN,
  swift: SWIFT,
  python: PYTHON,
  rust: RUST,
  go: GO,
  sql: SQL,
  bash: BASH,
  command: COMMANDS,
  json: JSON_RULES,
  yaml: YAML,
  css: CSS,
  selector: SELECTOR,
  html: HTML,
  // TypeScript above, between two lines, and HTML below. A tag with a large letter is a part of the app.
  astro: [['>typescript', re`(?<![\s\S])---\n[\s\S]*?(?:\n---${STOP}|${END})`], ['type', re`(?<=<\/?)[A-Z][${N}.]*`], ...HTML],
  toml: TOML,
  docker: DOCKER,
  graphql: GRAPHQL,
  markdown: MARKDOWN,
  lisp: LISP,
  // What somebody has typed stands behind a `$`. Everything else is what came back.
  console: [['>bash', re`(?<=${START}[$%][ ])[^\\\n]+(?:\\[\s\S][^\\\n]*)*`]],
};

/** Languages that have the rules of another one. JavaScript can have tags in it, whatever its file is called. */
export const SAME_RULES: Readonly<Record<string, string>> = {
  javascript: 'react',
  'shell-session': 'console',
  scss: 'css',
  sass: 'css',
  less: 'css',
  xml: 'html',
  svelte: 'astro',
  vue: 'astro',
  postgres: 'sql',
  postgresql: 'sql',
  mysql: 'sql',
  sqlite: 'sql',
  psql: 'sql',
  mdx: 'markdown',
  gradle: 'kotlin',
  clojure: 'lisp',
  'common-lisp': 'lisp',
  cl: 'lisp',
  lsp: 'lisp',
  asd: 'lisp',
  el: 'lisp',
  // What has one setting on each line, and no sign of its own.
  ini: 'toml',
  cfg: 'toml',
  conf: 'toml',
  properties: 'toml',
  service: 'toml',
  timer: 'toml',
  socket: 'toml',
  xcconfig: 'toml',
  editorconfig: 'toml',
  gitconfig: 'toml',
  npmrc: 'toml',
  gitignore: 'toml',
  gitattributes: 'toml',
  dockerignore: 'toml',
  prettierignore: 'toml',
  npmignore: 'toml',
  codeowners: 'toml',
};
