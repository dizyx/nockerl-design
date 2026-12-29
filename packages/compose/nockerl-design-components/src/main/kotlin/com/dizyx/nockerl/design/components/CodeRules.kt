package com.dizyx.nockerl.design.components

/*
 * Which word of a code gets which color. These are the rules of the web: `bun run code:rules` writes this file from
 * packages/react/src/codeRules.ts, and a test says when it is old.
 */

/**
 * All rules of a language, with a `|` between them, are one regular expression, and each is a [group] of it. So the
 * first one that fits at a place counts. Its [kind] is one of the six colors. `plain` stays gray, and `>css` leaves
 * what it has found to the rules of that language.
 */
internal class CodeRule(
    val kind: String,
    val group: Int,
    val find: String,
)

internal val CodeRules: Map<String, List<CodeRule>> =
    mapOf(
        "typescript" to
            listOf(
                CodeRule("comment", 1, "((?<![\\s\\S])#![^\\n]*)"),
                CodeRule("comment", 2, "(\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?(?:\\*\\/|(?![\\s\\S])))"),
                CodeRule(
                    "string",
                    3,
                    "((?<!\\\\)\"[^\"\\\\\\n]*(?:\\\\[^\\n][^\"\\\\\\n]*)*\"|(?<!\\\\)'[^'\\\\\\n]*(?:\\\\" +
                        "[^\\n][^'\\\\\\n]*)*'|(?<!\\\\)\\`[^\\`\\\\\$]*(?:(?:\\\\[\\s\\S]|\\\$(?!\\{)|\\\$\\{" +
                        "[^{}\\`]*(?:(?:(?<!\\\\)\\`[^\\`\\\\\$]*(?:(?:\\\\[\\s\\S]|\\\$(?!\\{)|\\\$\\{[^{}\\`]*(?:" +
                        "(?:(?<!\\\\)\\`[^\\`\\\\\$]*(?:(?:\\\\[\\s\\S]|\\\$(?!\\{)|\\\$\\{[^{}\\`]*(?:(?:`[^`]*`" +
                        "|\\{[^{}\\`]*(?:(?:`[^`]*`|\\{[^{}\\`]*\\})[^{}\\`]*)*\\})[^{}\\`]*)*\\})" +
                        "[^\\`\\\\\$]*)*\\`|\\{[^{}\\`]*(?:(?:(?<!\\\\)\\`[^\\`\\\\\$]*(?:(?:\\\\[\\s\\S]|\\\$" +
                        "(?!\\{)|\\\$\\{[^{}\\`]*(?:(?:`[^`]*`|\\{[^{}\\`]*(?:(?:`[^`]*`|\\{[^{}\\`]*\\})" +
                        "[^{}\\`]*)*\\})[^{}\\`]*)*\\})[^\\`\\\\\$]*)*\\`|\\{[^{}\\`]*\\})[^{}\\`]*)*\\})" +
                        "[^{}\\`]*)*\\})[^\\`\\\\\$]*)*\\`|\\{[^{}\\`]*(?:(?:(?<!\\\\)\\`[^\\`\\\\\$]*(?:(?:\\\\" +
                        "[\\s\\S]|\\\$(?!\\{)|\\\$\\{[^{}\\`]*(?:(?:(?<!\\\\)\\`[^\\`\\\\\$]*(?:(?:\\\\[\\s\\S]" +
                        "|\\\$(?!\\{)|\\\$\\{[^{}\\`]*(?:(?:`[^`]*`|\\{[^{}\\`]*(?:(?:`[^`]*`|\\{[^{}\\`]*\\})" +
                        "[^{}\\`]*)*\\})[^{}\\`]*)*\\})[^\\`\\\\\$]*)*\\`|\\{[^{}\\`]*(?:(?:(?<!\\\\)\\`" +
                        "[^\\`\\\\\$]*(?:(?:\\\\[\\s\\S]|\\\$(?!\\{)|\\\$\\{[^{}\\`]*(?:(?:`[^`]*`|\\{[^{}\\`]*(?:" +
                        "(?:`[^`]*`|\\{[^{}\\`]*\\})[^{}\\`]*)*\\})[^{}\\`]*)*\\})[^\\`\\\\\$]*)*\\`|\\{" +
                        "[^{}\\`]*\\})[^{}\\`]*)*\\})[^{}\\`]*)*\\})[^\\`\\\\\$]*)*\\`|\\{[^{}\\`]*\\})" +
                        "[^{}\\`]*)*\\})[^{}\\`]*)*\\})[^\\`\\\\\$]*)*\\`|(?<!\\\\)\\`[\\s\\S]*)",
                ),
                CodeRule(
                    "string",
                    4,
                    "((?=\\/)(?<=(?:[(=,:!&|?{;\\[]|return|=>)(?:[ ]|\\n[ \\t]{0,60})?)\\/(?![*/>])" +
                        "[^\\\\/\\[\\n]*(?:(?:\\\\[^\\n]|\\[(?:[^\\]\\\\\\n]|\\\\[^\\n])*\\])[^\\\\/\\[\\n]*)*\\/" +
                        "[a-z]*)",
                ),
                CodeRule(
                    "number",
                    5,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$@.#-])(?:true|false|null|undefined|NaN|Infinity)(?!" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9\$-]|\\??:(?!:)|=(?![=>]))|(?<=(?<!" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9.-])case[ ])(?:true|false|null|undefined|NaN|Infinity)(?=:))",
                ),
                CodeRule(
                    "keyword",
                    6,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$@.#-])(?:await|break|catch|class|const|continue|debugger" +
                        "|delete|do|else|enum|export|extends|finally|for|function|if|implements|import|in" +
                        "|instanceof|interface|let|new|return|static|super|switch|this|throw|try|typeof|var|void" +
                        "|while|with|yield)(?![A-Za-z_\\u00c0-\\ud7ff0-9\$-]|\\??:(?!:)|=(?![=>])))",
                ),
                CodeRule(
                    "keyword",
                    7,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$@.#-])(?:case(?![A-Za-z_\\u00c0-\\ud7ff0-9\$?:=-])" +
                        "|default(?![A-Za-z_\\u00c0-\\ud7ff0-9\$?:=-]|[ ]?[,})])|default(?=:[ \\t]*(?:(?![^\\n])" +
                        "|[{/]|return|throw|break|continue))))",
                ),
                CodeRule(
                    "keyword",
                    8,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$@.#-])(?:from(?=[ ]*[\"'])|type(?=[ ]+(?:(?<!" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9\$])[A-Za-z_\\u00c0-\\ud7ff\$][A-Za-z_\\u00c0-\\ud7ff0-9\$]*[ ]*" +
                        "(?:[=<,}]|(?![^\\n]))|[{*]))|(?:abstract|async|declare|infer|keyof|namespace|override" +
                        "|private|protected|public|readonly|unique|asserts|accessor)(?=[ ]+" +
                        "[A-Za-z_\\u00c0-\\ud7ff\$\\[{(*#])|async(?=\\()|constructor(?=[ ]?\\()|(?:get|set)(?=[ ]+" +
                        "[A-Za-z_\\u00c0-\\ud7ff\$\\[#][A-Za-z_\\u00c0-\\ud7ff0-9\$\\].]*[ ]*\\()))",
                ),
                CodeRule("keyword", 9, "((?=[aiso])(?<=[^ \\n,({\\[:=][ ])(?:as|satisfies|is|of)(?=[ ][^=?:.,;)&| ]))"),
                CodeRule(
                    "type",
                    10,
                    "((?=[abnosu])(?<![A-Za-z_\\u00c0-\\ud7ff0-9\$])(?:(?<=:[ ]?)(?:any|bigint|boolean|never" +
                        "|number|object|string|symbol|unknown)|(?<=(?:[|&<(\\[=,]|=>|[ ](?:as|is|extends|keyof" +
                        "|readonly|satisfies|in))[ ]?)(?:any|bigint|boolean|never|number|object|string|symbol" +
                        "|unknown)(?![ ]?=(?!>)))(?![A-Za-z_\\u00c0-\\ud7ff0-9\$?:-]|[ ]?(?:[(.+*]|\\/(?!\\/))" +
                        "|[ ]-))",
                ),
                CodeRule(
                    "number",
                    11,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$.])(?:0[xXbBoO][0-9a-fA-F_]+|[0-9][0-9_]*(?:\\.[0-9]" +
                        "[0-9_]*)?(?:[eE][+-]?[0-9]+)?|\\.[0-9]+)[A-Za-z_\\u00c0-\\ud7ff0-9]*)",
                ),
                CodeRule("type", 12, "(@[A-Za-z_\\u00c0-\\ud7ff][A-Za-z_\\u00c0-\\ud7ff0-9.]*)"),
                CodeRule(
                    "function",
                    13,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$])[A-Za-z_\\u00c0-\\ud7ff\$]" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9\$]*(?=(?:<[^()=;\\n]*>)?\\())",
                ),
                CodeRule(
                    "function",
                    14,
                    "((?<=[ ])(?<=(?:const|let|var)[ ])(?<![A-Za-z_\\u00c0-\\ud7ff0-9\$])" +
                        "[A-Za-z_\\u00c0-\\ud7ff\$][A-Za-z_\\u00c0-\\ud7ff0-9\$]*(?=(?:: [^=\\n]+)?[ ]=[ ](?:async" +
                        "[ ])?(?:\\([^()\\n]*\\)(?:: [^=\\n]+)?|(?<![A-Za-z_\\u00c0-\\ud7ff0-9\$])" +
                        "[A-Za-z_\\u00c0-\\ud7ff\$][A-Za-z_\\u00c0-\\ud7ff0-9\$]*)[ ]=>))",
                ),
                CodeRule(
                    "type",
                    15,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$])[A-Z](?:[A-Za-z_\\u00c0-\\ud7ff0-9\$]*[a-z]" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9\$]*)?(?![A-Za-z_\\u00c0-\\ud7ff0-9\$]))",
                ),
            ),
        "react" to
            listOf(
                CodeRule(
                    "plain",
                    1,
                    "((?<=>)(?:(?<=[\"'}/]>)|(?<=\\n[ \\t]{0,60}>)|(?<=(?:[ \\n({>}?:&|,]|(?<![\\s\\S]))<\\/?" +
                        "(?:[A-Za-z][A-Za-z_\\u00c0-\\ud7ff0-9.-]{0,60})?>))[ \\t\\n]*(?!(?:extends|implements|as" +
                        "|satisfies|is|in|of|export|import|const|let|var|function|class|interface|type|return" +
                        "|declare|async|if|for|while)[ ])(?:" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9\\u2018\\u2019\\u201c\\u201d\\u2026!?\$#%*+-]|&(?=[a-z#]))" +
                        "[^<>{}=\\`]*(?=[<{]|(?![\\s\\S]))|(?<=>)(?<=<\\/[A-Za-z]" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9.-]{0,60}>)[ ]?[,.:;(][^<>{}=\\`'\"\\n]*(?=[<{])|(?<=\\})" +
                        "[^<>{}\\n;=()]*[A-Za-z][^<>{}\\n;=()]*(?=<\\/))",
                ),
                CodeRule(
                    "keyword",
                    2,
                    "((?<=<\\/?)(?!(?:any|bigint|boolean|never|number|object|string|symbol|unknown)(?:>|[ ]" +
                        "[|&]))[a-z][A-Za-z_\\u00c0-\\ud7ff0-9.-]*(?=[ \\n>/]|(?![\\s\\S])))",
                ),
                CodeRule("comment", 3, "((?<![\\s\\S])#![^\\n]*)"),
                CodeRule("comment", 4, "(\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?(?:\\*\\/|(?![\\s\\S])))"),
                CodeRule(
                    "string",
                    5,
                    "((?<!\\\\)\"[^\"\\\\\\n]*(?:\\\\[^\\n][^\"\\\\\\n]*)*\"|(?<!\\\\)'[^'\\\\\\n]*(?:\\\\" +
                        "[^\\n][^'\\\\\\n]*)*'|(?<!\\\\)\\`[^\\`\\\\\$]*(?:(?:\\\\[\\s\\S]|\\\$(?!\\{)|\\\$\\{" +
                        "[^{}\\`]*(?:(?:(?<!\\\\)\\`[^\\`\\\\\$]*(?:(?:\\\\[\\s\\S]|\\\$(?!\\{)|\\\$\\{[^{}\\`]*(?:" +
                        "(?:(?<!\\\\)\\`[^\\`\\\\\$]*(?:(?:\\\\[\\s\\S]|\\\$(?!\\{)|\\\$\\{[^{}\\`]*(?:(?:`[^`]*`" +
                        "|\\{[^{}\\`]*(?:(?:`[^`]*`|\\{[^{}\\`]*\\})[^{}\\`]*)*\\})[^{}\\`]*)*\\})" +
                        "[^\\`\\\\\$]*)*\\`|\\{[^{}\\`]*(?:(?:(?<!\\\\)\\`[^\\`\\\\\$]*(?:(?:\\\\[\\s\\S]|\\\$" +
                        "(?!\\{)|\\\$\\{[^{}\\`]*(?:(?:`[^`]*`|\\{[^{}\\`]*(?:(?:`[^`]*`|\\{[^{}\\`]*\\})" +
                        "[^{}\\`]*)*\\})[^{}\\`]*)*\\})[^\\`\\\\\$]*)*\\`|\\{[^{}\\`]*\\})[^{}\\`]*)*\\})" +
                        "[^{}\\`]*)*\\})[^\\`\\\\\$]*)*\\`|\\{[^{}\\`]*(?:(?:(?<!\\\\)\\`[^\\`\\\\\$]*(?:(?:\\\\" +
                        "[\\s\\S]|\\\$(?!\\{)|\\\$\\{[^{}\\`]*(?:(?:(?<!\\\\)\\`[^\\`\\\\\$]*(?:(?:\\\\[\\s\\S]" +
                        "|\\\$(?!\\{)|\\\$\\{[^{}\\`]*(?:(?:`[^`]*`|\\{[^{}\\`]*(?:(?:`[^`]*`|\\{[^{}\\`]*\\})" +
                        "[^{}\\`]*)*\\})[^{}\\`]*)*\\})[^\\`\\\\\$]*)*\\`|\\{[^{}\\`]*(?:(?:(?<!\\\\)\\`" +
                        "[^\\`\\\\\$]*(?:(?:\\\\[\\s\\S]|\\\$(?!\\{)|\\\$\\{[^{}\\`]*(?:(?:`[^`]*`|\\{[^{}\\`]*(?:" +
                        "(?:`[^`]*`|\\{[^{}\\`]*\\})[^{}\\`]*)*\\})[^{}\\`]*)*\\})[^\\`\\\\\$]*)*\\`|\\{" +
                        "[^{}\\`]*\\})[^{}\\`]*)*\\})[^{}\\`]*)*\\})[^\\`\\\\\$]*)*\\`|\\{[^{}\\`]*\\})" +
                        "[^{}\\`]*)*\\})[^{}\\`]*)*\\})[^\\`\\\\\$]*)*\\`|(?<!\\\\)\\`[\\s\\S]*)",
                ),
                CodeRule(
                    "string",
                    6,
                    "((?=\\/)(?<=(?:[(=,:!&|?{;\\[]|return|=>)(?:[ ]|\\n[ \\t]{0,60})?)\\/(?![*/>])" +
                        "[^\\\\/\\[\\n]*(?:(?:\\\\[^\\n]|\\[(?:[^\\]\\\\\\n]|\\\\[^\\n])*\\])[^\\\\/\\[\\n]*)*\\/" +
                        "[a-z]*)",
                ),
                CodeRule(
                    "number",
                    7,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$@.#-])(?:true|false|null|undefined|NaN|Infinity)(?!" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9\$-]|\\??:(?!:)|=(?![=>]))|(?<=(?<!" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9.-])case[ ])(?:true|false|null|undefined|NaN|Infinity)(?=:))",
                ),
                CodeRule(
                    "keyword",
                    8,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$@.#-])(?:await|break|catch|class|const|continue|debugger" +
                        "|delete|do|else|enum|export|extends|finally|for|function|if|implements|import|in" +
                        "|instanceof|interface|let|new|return|static|super|switch|this|throw|try|typeof|var|void" +
                        "|while|with|yield)(?![A-Za-z_\\u00c0-\\ud7ff0-9\$-]|\\??:(?!:)|=(?![=>])))",
                ),
                CodeRule(
                    "keyword",
                    9,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$@.#-])(?:case(?![A-Za-z_\\u00c0-\\ud7ff0-9\$?:=-])" +
                        "|default(?![A-Za-z_\\u00c0-\\ud7ff0-9\$?:=-]|[ ]?[,})])|default(?=:[ \\t]*(?:(?![^\\n])" +
                        "|[{/]|return|throw|break|continue))))",
                ),
                CodeRule(
                    "keyword",
                    10,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$@.#-])(?:from(?=[ ]*[\"'])|type(?=[ ]+(?:(?<!" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9\$])[A-Za-z_\\u00c0-\\ud7ff\$][A-Za-z_\\u00c0-\\ud7ff0-9\$]*[ ]*" +
                        "(?:[=<,}]|(?![^\\n]))|[{*]))|(?:abstract|async|declare|infer|keyof|namespace|override" +
                        "|private|protected|public|readonly|unique|asserts|accessor)(?=[ ]+" +
                        "[A-Za-z_\\u00c0-\\ud7ff\$\\[{(*#])|async(?=\\()|constructor(?=[ ]?\\()|(?:get|set)(?=[ ]+" +
                        "[A-Za-z_\\u00c0-\\ud7ff\$\\[#][A-Za-z_\\u00c0-\\ud7ff0-9\$\\].]*[ ]*\\()))",
                ),
                CodeRule(
                    "keyword",
                    11,
                    "((?=[aiso])(?<=[^ \\n,({\\[:=][ ])(?:as|satisfies|is|of)(?=[ ][^=?:.,;)&| ]))",
                ),
                CodeRule(
                    "type",
                    12,
                    "((?=[abnosu])(?<![A-Za-z_\\u00c0-\\ud7ff0-9\$])(?:(?<=:[ ]?)(?:any|bigint|boolean|never" +
                        "|number|object|string|symbol|unknown)|(?<=(?:[|&<(\\[=,]|=>|[ ](?:as|is|extends|keyof" +
                        "|readonly|satisfies|in))[ ]?)(?:any|bigint|boolean|never|number|object|string|symbol" +
                        "|unknown)(?![ ]?=(?!>)))(?![A-Za-z_\\u00c0-\\ud7ff0-9\$?:-]|[ ]?(?:[(.+*]|\\/(?!\\/))" +
                        "|[ ]-))",
                ),
                CodeRule(
                    "number",
                    13,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$.])(?:0[xXbBoO][0-9a-fA-F_]+|[0-9][0-9_]*(?:\\.[0-9]" +
                        "[0-9_]*)?(?:[eE][+-]?[0-9]+)?|\\.[0-9]+)[A-Za-z_\\u00c0-\\ud7ff0-9]*)",
                ),
                CodeRule("type", 14, "(@[A-Za-z_\\u00c0-\\ud7ff][A-Za-z_\\u00c0-\\ud7ff0-9.]*)"),
                CodeRule(
                    "function",
                    15,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$])[A-Za-z_\\u00c0-\\ud7ff\$]" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9\$]*(?=(?:<[^()=;\\n]*>)?\\())",
                ),
                CodeRule(
                    "function",
                    16,
                    "((?<=[ ])(?<=(?:const|let|var)[ ])(?<![A-Za-z_\\u00c0-\\ud7ff0-9\$])" +
                        "[A-Za-z_\\u00c0-\\ud7ff\$][A-Za-z_\\u00c0-\\ud7ff0-9\$]*(?=(?:: [^=\\n]+)?[ ]=[ ](?:async" +
                        "[ ])?(?:\\([^()\\n]*\\)(?:: [^=\\n]+)?|(?<![A-Za-z_\\u00c0-\\ud7ff0-9\$])" +
                        "[A-Za-z_\\u00c0-\\ud7ff\$][A-Za-z_\\u00c0-\\ud7ff0-9\$]*)[ ]=>))",
                ),
                CodeRule(
                    "type",
                    17,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$])[A-Z](?:[A-Za-z_\\u00c0-\\ud7ff0-9\$]*[a-z]" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9\$]*)?(?![A-Za-z_\\u00c0-\\ud7ff0-9\$]))",
                ),
            ),
        "kotlin" to
            listOf(
                CodeRule("comment", 1, "(\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?(?:\\*\\/|(?![\\s\\S])))"),
                CodeRule(
                    "string",
                    2,
                    "(\"\"\"[\\s\\S]*?(?:\"\"\"|(?![\\s\\S]))|(?<!\\\\)\"[^\"\\\\\\n\$]*(?:(?:\\\\[^\\n]|\\\$" +
                        "(?!\\{)|\\\$\\{[^{}\"\\n]*(?:(?:\"[^\"\\n]*\"|\\{[^{}\\n]*\\})[^{}\"\\n]*)*\\})" +
                        "[^\"\\\\\\n\$]*)*\"|'(?:[^'\\\\\\n]|\\\\[^\\n][^'\\\\\\n]*)')",
                ),
                CodeRule("type", 3, "(@[A-Za-z_\\u00c0-\\ud7ff][A-Za-z_\\u00c0-\\ud7ff0-9.]*)"),
                CodeRule("function", 4, "(\\`[^\\`\\n]*\\`(?=[ ]?\\())"),
                CodeRule("plain", 5, "(\\`[^\\`\\n]*\\`)"),
                CodeRule(
                    "number",
                    6,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$@.#-])(?:true|false|null)(?!" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9\$-]|\\??:(?!:)|=(?![=>]))|(?<=(?<!" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9.-])case[ ])(?:true|false|null)(?=:))",
                ),
                CodeRule(
                    "keyword",
                    7,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$@.#-])(?:as|break|class|continue|do|else|for|fun|if" +
                        "|import|in|interface|is|object|package|return|super|this|throw|try|typealias|val|var|when" +
                        "|while)(?![A-Za-z_\\u00c0-\\ud7ff0-9\$-]|\\??:(?!:)|=(?![=>])))",
                ),
                CodeRule(
                    "keyword",
                    8,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$@.])(?:(?:abstract|actual|annotation|companion|const|data" +
                        "|enum|expect|external|final|infix|inline|inner|internal|lateinit|open|operator|override" +
                        "|private|protected|public|sealed|suspend|tailrec|value|vararg)(?=[ \\n]+(?:abstract|actual" +
                        "|annotation|companion|const|data|enum|expect|external|final|infix|inline|inner|internal" +
                        "|lateinit|open|operator|override|private|protected|public|sealed|suspend|tailrec|value" +
                        "|vararg|class|constructor|fun|get|interface|object|set|val|var)(?!" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9\$(])|[ ]\\()|(?:vararg|reified|crossinline|noinline)(?=[ ]" +
                        "[A-Za-z_\\u00c0-\\ud7ff])))",
                ),
                CodeRule(
                    "keyword",
                    9,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$@.])(?:suspend(?=[ ]*[({])|init(?=[ ]*\\{)|constructor(?=" +
                        "[ ]*\\()|(?:catch|finally)(?=[ ]*[({])|out(?=[ ][A-Z])|where(?=[ ][A-Z]" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9]*[ ]?:))|(?<=[ ])by(?=[ ][A-Za-z_\\u00c0-\\ud7ff])|(?=" +
                        "[gs]et\\()(?<=(?<![^\\n])[ \\t]{0,60}(?:(?:private|internal|protected|inline)[ ])?)(?:get" +
                        "|set))",
                ),
                CodeRule(
                    "number",
                    10,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$.])(?:0[xXbBoO][0-9a-fA-F_]+|[0-9][0-9_]*(?:\\.[0-9]" +
                        "[0-9_]*)?(?:[eE][+-]?[0-9]+)?|\\.[0-9]+)[A-Za-z_\\u00c0-\\ud7ff0-9]*)",
                ),
                CodeRule(
                    "type",
                    11,
                    "((?=[A-Z])(?<=[ ])(?<=(?<![A-Za-z_\\u00c0-\\ud7ff0-9.])(?:class|interface|object|struct" +
                        "|enum|protocol|extension|actor)[ ])[A-Z][A-Za-z_\\u00c0-\\ud7ff0-9]*)",
                ),
                CodeRule(
                    "function",
                    12,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$])[A-Za-z_\\u00c0-\\ud7ff\$]" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9\$]*(?=(?:<[^()=;\\n]*>)?\\())",
                ),
                CodeRule(
                    "function",
                    13,
                    "((?=[A-Z])(?:(?<=(?<![^\\n])[ \\t]{0,60})|(?<=(?:(?<![=!<>])=|[{(])[ ]?|return[ ]))[A-Z]" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9]*(?=[ ]\\{))",
                ),
                CodeRule(
                    "function",
                    14,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$])(?<!:[ ])[a-z_][A-Za-z_\\u00c0-\\ud7ff0-9]*(?=[ ]\\{)" +
                        "|(?<=::)[a-z_][A-Za-z_\\u00c0-\\ud7ff0-9]*)",
                ),
                CodeRule(
                    "type",
                    15,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$])[A-Z](?:[A-Za-z_\\u00c0-\\ud7ff0-9\$]*[a-z]" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9\$]*)?(?![A-Za-z_\\u00c0-\\ud7ff0-9\$]))",
                ),
            ),
        "swift" to
            listOf(
                CodeRule("comment", 1, "(\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?(?:\\*\\/|(?![\\s\\S])))"),
                CodeRule(
                    "string",
                    2,
                    "((#+)\"(?:[\\s\\S]*?\"\\3|[\\s\\S]*)|\"\"\"[\\s\\S]*?(?:\"\"\"|(?![\\s\\S]))|(?<!\\\\)\"" +
                        "[^\"\\\\\\n]*(?:\\\\(?:\\([^()\"\\n]*(?:(?:\"[^\"\\n]*\"|\\([^()\"\\n]*(?:(?:\"[^\"\\n]*\"" +
                        "|\\([^()\"\\n]*(?:(?:\"[^\"\\n]*\"|\\([^()\"\\n]*\\))[^()\"\\n]*)*\\))[^()\"\\n]*)*\\))[^" +
                        "()\"\\n]*)*\\)|[^(\\n])[^\"\\\\\\n]*)*\")",
                ),
                CodeRule("type", 4, "(@[A-Za-z_\\u00c0-\\ud7ff][A-Za-z_\\u00c0-\\ud7ff0-9]*)"),
                CodeRule("keyword", 5, "(#[a-z]+[A-Za-z]*)"),
                CodeRule(
                    "number",
                    6,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$@.#-])(?:true|false|nil)(?![A-Za-z_\\u00c0-\\ud7ff0-9\$-]" +
                        "|\\??:(?!:)|=(?![=>]))|(?<=(?<![A-Za-z_\\u00c0-\\ud7ff0-9.-])case[ ])(?:true|false|nil)" +
                        "(?=:))",
                ),
                CodeRule(
                    "keyword",
                    7,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$@.#-])(?:associatedtype|break|catch|class|continue|defer" +
                        "|deinit|do|else|enum|extension|fallthrough|fileprivate|final|func|guard|if|import|init" +
                        "|inout|internal|lazy|let|mutating|nonisolated|nonmutating|override|precedencegroup|private" +
                        "|protocol|public|repeat|required|rethrows|return|self|Self|static|struct|subscript|super" +
                        "|switch|throw|throws|try|typealias|unowned|var|weak|while)(?!" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9\$-]|\\??:|=(?!=)))",
                ),
                CodeRule(
                    "keyword",
                    8,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$@.#-]|[(,][ ]?)(?:as|await|async|for|in|is|where)(?!" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9\$:(-])|(?<![A-Za-z_\\u00c0-\\ud7ff0-9.])(?:(?:await|async)(?=" +
                        "[ ][A-Za-z_\\u00c0-\\ud7ff{(])|case(?![A-Za-z_\\u00c0-\\ud7ff0-9:])|default(?=:)|(?:actor" +
                        "|open|indirect|convenience|dynamic|isolated|sending)(?=[ ][A-Za-z_\\u00c0-\\ud7ff]+[ ]?" +
                        "[A-Za-z_\\u00c0-\\ud7ff{:]?)))",
                ),
                CodeRule(
                    "keyword",
                    9,
                    "((?=[gswd])(?<![A-Za-z_\\u00c0-\\ud7ff0-9])(?<=(?<![^\\n])[ \\t]{0,60})(?:get|set|willSet" +
                        "|didSet)(?=[ ]*[{(]|[ ]*(?![^\\n]))|(?<=[:<>(,=][ ]?|->[ ])(?:any|some)(?=[ ][A-Z]))",
                ),
                CodeRule(
                    "number",
                    10,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$.])(?:0[xXbBoO][0-9a-fA-F_]+|[0-9][0-9_]*(?:\\.[0-9]" +
                        "[0-9_]*)?(?:[eE][+-]?[0-9]+)?|\\.[0-9]+)[A-Za-z_\\u00c0-\\ud7ff0-9]*)",
                ),
                CodeRule(
                    "type",
                    11,
                    "((?=[A-Z])(?<=[ ])(?<=(?<![A-Za-z_\\u00c0-\\ud7ff0-9.])(?:class|interface|object|struct" +
                        "|enum|protocol|extension|actor)[ ])[A-Z][A-Za-z_\\u00c0-\\ud7ff0-9]*)",
                ),
                CodeRule(
                    "function",
                    12,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$])[A-Za-z_\\u00c0-\\ud7ff\$]" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9\$]*(?=(?:<[^()=;\\n]*>)?\\())",
                ),
                CodeRule(
                    "function",
                    13,
                    "((?=[A-Z])(?:(?<=(?<![^\\n])[ \\t]{0,60})|(?<=(?:(?<![=!<>])=|[{(])[ ]?|return[ ]))[A-Z]" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9]*(?=[ ]\\{))",
                ),
                CodeRule(
                    "function",
                    14,
                    "((?=[a-z])(?<=\\.)(?:(?<=(?:(?<![^\\n])[ \\t]{0,60}|[)}])\\.)[a-z]" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9]*(?=[ ]\\{)|[a-z][A-Za-z_\\u00c0-\\ud7ff0-9]*(?=[ ]\\{[ ]" +
                        "(?:\\\$0|[A-Za-z_\\u00c0-\\ud7ff][A-Za-z_\\u00c0-\\ud7ff0-9]*[ ]in[ ]))))",
                ),
                CodeRule(
                    "type",
                    15,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$])[A-Z](?:[A-Za-z_\\u00c0-\\ud7ff0-9\$]*[a-z]" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9\$]*)?(?![A-Za-z_\\u00c0-\\ud7ff0-9\$]))",
                ),
            ),
        "python" to
            listOf(
                CodeRule("comment", 1, "((?<![^ \\t\\n;])#[^\\n]*)"),
                CodeRule(
                    "string",
                    2,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9])[rRbBfFuU]{0,2}(?:\"\"\"[\\s\\S]*?(?:\"\"\"|(?![\\s\\S]))" +
                        "|'''[\\s\\S]*?(?:'''|(?![\\s\\S]))|(?<!\\\\)\"[^\"\\\\\\n]*(?:\\\\[^\\n][^\"\\\\\\n]*)*\"" +
                        "|(?<!\\\\)'[^'\\\\\\n]*(?:\\\\[^\\n][^'\\\\\\n]*)*'))",
                ),
                CodeRule("type", 3, "((?=@)(?<=(?<![^\\n])[ \\t]{0,60})@[A-Za-z_\\u00c0-\\ud7ff0-9.]+)"),
                CodeRule(
                    "number",
                    4,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$@.#-])(?:True|False|None)(?!" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9\$-]|\\??:(?!:)|=(?![=>]))|(?<=(?<!" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9.-])case[ ])(?:True|False|None)(?=:))",
                ),
                CodeRule(
                    "keyword",
                    5,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$@.#-])(?:and|as|assert|async|await|break|class|continue" +
                        "|def|del|elif|else|except|finally|for|from|global|if|import|in|is|lambda|nonlocal|not|or" +
                        "|pass|raise|return|try|while|with|yield|self|cls)(?![A-Za-z_\\u00c0-\\ud7ff0-9\$-]|=" +
                        "(?!=)))",
                ),
                CodeRule(
                    "keyword",
                    6,
                    "((?=[mc]a)(?<![A-Za-z_\\u00c0-\\ud7ff0-9])(?<=(?<![^\\n])[ \\t]{0,60})(?:match|case)(?=[ ]" +
                        "(?!=)[^\\n]*:[ ]*(?:#[^\\n]*)?(?![^\\n])))",
                ),
                CodeRule(
                    "type",
                    7,
                    "((?<=(?::|->)[ ])(?:bool|bytes|dict|float|frozenset|int|list|object|set|str|tuple)(?!" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9])|(?<![A-Za-z_\\u00c0-\\ud7ff0-9\$@.#-])(?:bool|bytes|dict" +
                        "|float|frozenset|int|list|object|set|str|tuple)(?![A-Za-z_\\u00c0-\\ud7ff0-9\$-]|[ ]?=" +
                        "(?!=)|:))",
                ),
                CodeRule(
                    "number",
                    8,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$.])(?:0[xXbBoO][0-9a-fA-F_]+|[0-9][0-9_]*(?:\\.[0-9]" +
                        "[0-9_]*)?(?:[eE][+-]?[0-9]+)?|\\.[0-9]+)[A-Za-z_\\u00c0-\\ud7ff0-9]*)",
                ),
                CodeRule(
                    "type",
                    9,
                    "((?=[A-Z])(?<=[ ])(?<=(?<![A-Za-z_\\u00c0-\\ud7ff0-9.])(?:class|interface|object|struct" +
                        "|enum|protocol|extension|actor)[ ])[A-Z][A-Za-z_\\u00c0-\\ud7ff0-9]*)",
                ),
                CodeRule(
                    "function",
                    10,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$])[A-Za-z_\\u00c0-\\ud7ff\$]" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9\$]*(?=(?:<[^()=;\\n]*>)?\\())",
                ),
                CodeRule(
                    "type",
                    11,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$])[A-Z](?:[A-Za-z_\\u00c0-\\ud7ff0-9\$]*[a-z]" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9\$]*)?(?![A-Za-z_\\u00c0-\\ud7ff0-9\$]))",
                ),
            ),
        "rust" to
            listOf(
                CodeRule("comment", 1, "(\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?(?:\\*\\/|(?![\\s\\S])))"),
                CodeRule(
                    "string",
                    2,
                    "(b?r(#*)\"(?:[\\s\\S]*?\"\\3|[\\s\\S]*)|(?<!\\\\)b?\"[^\"\\\\]*(?:\\\\[\\s\\S][^\"\\\\]*)*" +
                        "(?:\"|(?![\\s\\S]))|b?'(?:[^'\\\\\\n]|\\\\[^\\n][^'\\\\\\n]*)')",
                ),
                CodeRule("type", 4, "(#!?\\[[^\\n\\]]*\\]|'[a-z_][a-z0-9_]*(?![a-z0-9_']))"),
                CodeRule(
                    "number",
                    5,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$@.#-])(?:true|false)(?![A-Za-z_\\u00c0-\\ud7ff0-9\$-]" +
                        "|\\??:(?!:)|=(?![=>]))|(?<=(?<![A-Za-z_\\u00c0-\\ud7ff0-9.-])case[ ])(?:true|false)(?=:))",
                ),
                CodeRule(
                    "keyword",
                    6,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$@.#-])(?:as|async|await|break|const|continue|crate|dyn" +
                        "|else|enum|extern|fn|for|if|impl|in|let|loop|match|mod|move|mut|pub|ref|return|self|Self" +
                        "|static|struct|super|trait|type|unsafe|use|where|while)(?![A-Za-z_\\u00c0-\\ud7ff0-9\$-]|=" +
                        "(?!=)|:(?!:)))",
                ),
                CodeRule("keyword", 7, "((?<=\\.)await(?![A-Za-z_\\u00c0-\\ud7ff0-9(]))"),
                CodeRule(
                    "type",
                    8,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$@.#-])(?:bool|char|f32|f64|i8|i16|i32|i64|i128|isize|str" +
                        "|u8|u16|u32|u64|u128|usize)(?![A-Za-z_\\u00c0-\\ud7ff0-9\$-]))",
                ),
                CodeRule(
                    "number",
                    9,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$.])(?:0[xXbBoO][0-9a-fA-F_]+|[0-9][0-9_]*(?:\\.[0-9]" +
                        "[0-9_]*)?(?:[eE][+-]?[0-9]+)?|\\.[0-9]+)[A-Za-z_\\u00c0-\\ud7ff0-9]*)",
                ),
                CodeRule(
                    "function",
                    10,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9])[a-z_][A-Za-z_\\u00c0-\\ud7ff0-9]*(?:!(?=[ ]?[(\\[{])|(?=" +
                        "(?:::<[^>\\n]*>)?\\()))",
                ),
                CodeRule(
                    "type",
                    11,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$])[A-Z](?:[A-Za-z_\\u00c0-\\ud7ff0-9\$]*[a-z]" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9\$]*)?(?![A-Za-z_\\u00c0-\\ud7ff0-9\$]))",
                ),
            ),
        "go" to
            listOf(
                CodeRule("comment", 1, "(\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?(?:\\*\\/|(?![\\s\\S])))"),
                CodeRule(
                    "string",
                    2,
                    "((?<!\\\\)\"[^\"\\\\\\n]*(?:\\\\[^\\n][^\"\\\\\\n]*)*\"|\\`[^\\`]*(?:\\`|(?![\\s\\S]))|'" +
                        "(?:[^'\\\\\\n]|\\\\[^\\n][^'\\\\\\n]*)')",
                ),
                CodeRule(
                    "number",
                    3,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$@.#-])(?:true|false|nil|iota)(?!" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9\$-]|\\??:(?!:)|=(?![=>]))|(?<=(?<!" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9.-])case[ ])(?:true|false|nil|iota)(?=:))",
                ),
                CodeRule(
                    "keyword",
                    4,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$@.#-])(?:break|case|chan|const|continue|default|defer" +
                        "|else|fallthrough|for|func|go|goto|if|import|interface|map|package|range|return|select" +
                        "|struct|switch|type|var)(?![A-Za-z_\\u00c0-\\ud7ff0-9\$-]))",
                ),
                CodeRule(
                    "type",
                    5,
                    "((?<=(?<![A-Za-z_\\u00c0-\\ud7ff0-9.])(?:var|const)[ ][A-Za-z_\\u00c0-\\ud7ff0-9]{1,40}" +
                        "[ ])(?:any|bool|byte|complex64|complex128|error|float32|float64|int|int8|int16|int32|int64" +
                        "|rune|string|uint|uint8|uint16|uint32|uint64|uintptr)(?![A-Za-z_\\u00c0-\\ud7ff0-9])|(?<!" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9\$@.#-])(?:any|bool|byte|complex64|complex128|error|float32" +
                        "|float64|int|int8|int16|int32|int64|rune|string|uint|uint8|uint16|uint32|uint64|uintptr)" +
                        "(?![A-Za-z_\\u00c0-\\ud7ff0-9\$-]|:|[ ]:?=|\\.))",
                ),
                CodeRule(
                    "type",
                    6,
                    "((?<=\\.\\.\\.)[a-z][a-z0-9]*|(?<=(?<![A-Za-z_\\u00c0-\\ud7ff0-9.])type[ ])(?<!" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9\$])[A-Za-z_\\u00c0-\\ud7ff\$][A-Za-z_\\u00c0-\\ud7ff0-9\$]*)",
                ),
                CodeRule(
                    "number",
                    7,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$.])(?:0[xXbBoO][0-9a-fA-F_]+|[0-9][0-9_]*(?:\\.[0-9]" +
                        "[0-9_]*)?(?:[eE][+-]?[0-9]+)?|\\.[0-9]+)[A-Za-z_\\u00c0-\\ud7ff0-9]*)",
                ),
                CodeRule(
                    "function",
                    8,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$])[A-Za-z_\\u00c0-\\ud7ff\$]" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9\$]*(?=(?:<[^()=;\\n]*>)?\\())",
                ),
                CodeRule(
                    "type",
                    9,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9])[A-Z](?:[A-Za-z_\\u00c0-\\ud7ff0-9]*[a-z]" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9]*)?(?![A-Za-z_\\u00c0-\\ud7ff0-9]|:(?!=)))",
                ),
            ),
        "sql" to
            listOf(
                CodeRule("comment", 1, "(--[^\\n]*|\\/\\*[\\s\\S]*?(?:\\*\\/|(?![\\s\\S])))"),
                CodeRule("string", 2, "('[^']*(?:''[^']*)*(?:'|(?![\\s\\S])))"),
                CodeRule("plain", 3, "(\"[^\"\\n]*\"|`[^`\\n]*`)"),
                CodeRule(
                    "keyword",
                    4,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9])(?:not null|is null|is not null|no action|set null" +
                        "|NOT NULL|IS NULL|IS NOT NULL|NO ACTION|SET NULL)(?![A-Za-z_\\u00c0-\\ud7ff0-9]))",
                ),
                CodeRule(
                    "number",
                    5,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$@.#-])(?:null|true|false|NULL|TRUE|FALSE)(?!" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9\$-]|\\??:(?!:)|=(?![=>]))|(?<=(?<!" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9.-])case[ ])(?:null|true|false|NULL|TRUE|FALSE)(?=:))",
                ),
                CodeRule(
                    "type",
                    6,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$@.#-])(?:bigint|bigserial|boolean|bytea|char|date|decimal" +
                        "|double|integer|int|json|jsonb|numeric|precision|real|serial|smallint|text|time|timestamp" +
                        "|timestamptz|uuid|varchar|vector|BIGINT|BIGSERIAL|BOOLEAN|BYTEA|CHAR|DATE|DECIMAL|DOUBLE" +
                        "|INTEGER|INT|JSON|JSONB|NUMERIC|PRECISION|REAL|SERIAL|SMALLINT|TEXT|TIME|TIMESTAMP" +
                        "|TIMESTAMPTZ|UUID|VARCHAR|VECTOR)(?![A-Za-z_\\u00c0-\\ud7ff0-9\$-]|[ ]?\\.))",
                ),
                CodeRule(
                    "function",
                    7,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9])[A-Za-z_\\u00c0-\\ud7ff][A-Za-z_\\u00c0-\\ud7ff0-9]*" +
                        "(?=\\()(?<!(?:in|on|by|as|key|and|or|not|set|values|exists|unique|check|using|over|filter" +
                        "|index|table|IN|ON|BY|AS|KEY|AND|OR|NOT|SET|VALUES|EXISTS|UNIQUE|CHECK|USING|OVER|FILTER" +
                        "|INDEX|TABLE)))",
                ),
                CodeRule(
                    "keyword",
                    8,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$@.#-])(?:add|after|all|alter|analyze|and|as|asc|before" +
                        "|begin|between|by|cascade|case|check|column|commit|conflict|constraint|create|cross" +
                        "|current|database|default|delete|desc|distinct|do|drop|each|else|end|except|execute|exists" +
                        "|explain|extension|filter|first|for|foreign|from|full|function|grant|group|having|if|ilike" +
                        "|in|index|inner|insert|intersect|into|is|join|key|language|last|lateral|left|like|limit" +
                        "|local|materialized|natural|not|nothing|nulls|of|off|offset|on|only|or|order|outer|over" +
                        "|partition|policy|preceding|primary|procedure|recursive|references|rename|replace|restrict" +
                        "|returning|returns|revoke|right|rollback|row|rows|schema|select|sequence|set|table" +
                        "|temporary|then|to|transaction|trigger|truncate|union|unique|update|using|values|view|when" +
                        "|where|window|with|ADD|AFTER|ALL|ALTER|ANALYZE|AND|AS|ASC|BEFORE|BEGIN|BETWEEN|BY|CASCADE" +
                        "|CASE|CHECK|COLUMN|COMMIT|CONFLICT|CONSTRAINT|CREATE|CROSS|CURRENT|DATABASE|DEFAULT|DELETE" +
                        "|DESC|DISTINCT|DO|DROP|EACH|ELSE|END|EXCEPT|EXECUTE|EXISTS|EXPLAIN|EXTENSION|FILTER|FIRST" +
                        "|FOR|FOREIGN|FROM|FULL|FUNCTION|GRANT|GROUP|HAVING|IF|ILIKE|IN|INDEX|INNER|INSERT" +
                        "|INTERSECT|INTO|IS|JOIN|KEY|LANGUAGE|LAST|LATERAL|LEFT|LIKE|LIMIT|LOCAL|MATERIALIZED" +
                        "|NATURAL|NOT|NOTHING|NULLS|OF|OFF|OFFSET|ON|ONLY|OR|ORDER|OUTER|OVER|PARTITION|POLICY" +
                        "|PRECEDING|PRIMARY|PROCEDURE|RECURSIVE|REFERENCES|RENAME|REPLACE|RESTRICT|RETURNING" +
                        "|RETURNS|REVOKE|RIGHT|ROLLBACK|ROW|ROWS|SCHEMA|SELECT|SEQUENCE|SET|TABLE|TEMPORARY|THEN|TO" +
                        "|TRANSACTION|TRIGGER|TRUNCATE|UNION|UNIQUE|UPDATE|USING|VALUES|VIEW|WHEN|WHERE|WINDOW" +
                        "|WITH)(?![A-Za-z_\\u00c0-\\ud7ff0-9\$-]))",
                ),
                CodeRule(
                    "number",
                    9,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$.])(?:0[xXbBoO][0-9a-fA-F_]+|[0-9][0-9_]*(?:\\.[0-9]" +
                        "[0-9_]*)?(?:[eE][+-]?[0-9]+)?|\\.[0-9]+)[A-Za-z_\\u00c0-\\ud7ff0-9]*)",
                ),
            ),
        "bash" to
            listOf(
                CodeRule("comment", 1, "((?<![^ \\t\\n;])#[^\\n]*)"),
                CodeRule(
                    "string",
                    2,
                    "((?<!<)<<-?[ ]?([\"']?)([A-Za-z_][A-Za-z0-9_]*)\\3[^\\n]*\\n(?:(?:[\\s\\S]*?\\n)?" +
                        "[ \\t]*\\4(?![^\\n])|[\\s\\S]*))",
                ),
                CodeRule(
                    "string",
                    5,
                    "((?<!\\\\)\"[^\"\\\\\$]*(?:(?:\\\\[\\s\\S]|\\\$(?!\\()|\\\$\\([^()\"'\\\\]*(?:(?:\\\\" +
                        "[\\s\\S]|'[^']*'|(?<!\\\\)\"[^\"\\\\\$]*(?:(?:\\\\[\\s\\S]|\\\$(?!\\()|\\\$\\([^" +
                        "()\"'\\\\]*(?:(?:\\\\[\\s\\S]|'[^']*'|(?<!\\\\)\"[^\"\\\\\$]*(?:(?:\\\\[\\s\\S]|\\\$" +
                        "(?!\\()|\\\$\\([^()\"'\\\\]*(?:(?:\\\\[\\s\\S]|'[^']*'|(?<!\\\\)\"[^\"\\\\\$]*(?:(?:\\\\" +
                        "[\\s\\S]|\\\$(?!\\()|\\\$\\([^()]*\\))[^\"\\\\\$]*)*\"|\\([^()]*\\))[^()\"'\\\\]*)*\\))" +
                        "[^\"\\\\\$]*)*\"|\\([^()\"'\\\\]*(?:(?:\\\\[\\s\\S]|'[^']*'|(?<!\\\\)\"[^\"\\\\\$]*(?:" +
                        "(?:\\\\[\\s\\S]|\\\$(?!\\()|\\\$\\([^()]*\\))[^\"\\\\\$]*)*\"|\\([^()]*\\))[^" +
                        "()\"'\\\\]*)*\\))[^()\"'\\\\]*)*\\))[^\"\\\\\$]*)*\"|\\([^()\"'\\\\]*(?:(?:\\\\[\\s\\S]|'" +
                        "[^']*'|(?<!\\\\)\"[^\"\\\\\$]*(?:(?:\\\\[\\s\\S]|\\\$(?!\\()|\\\$\\([^()\"'\\\\]*(?:" +
                        "(?:\\\\[\\s\\S]|'[^']*'|(?<!\\\\)\"[^\"\\\\\$]*(?:(?:\\\\[\\s\\S]|\\\$(?!\\()|\\\$\\([^" +
                        "()]*\\))[^\"\\\\\$]*)*\"|\\([^()]*\\))[^()\"'\\\\]*)*\\))[^\"\\\\\$]*)*\"|\\([^()\"'\\\\]*" +
                        "(?:(?:\\\\[\\s\\S]|'[^']*'|(?<!\\\\)\"[^\"\\\\\$]*(?:(?:\\\\[\\s\\S]|\\\$(?!\\()|\\\$\\([^" +
                        "()]*\\))[^\"\\\\\$]*)*\"|\\([^()]*\\))[^()\"'\\\\]*)*\\))[^()\"'\\\\]*)*\\))[^" +
                        "()\"'\\\\]*)*\\))[^\"\\\\\$]*)*\"|\\\$'[^'\\\\]*(?:\\\\[\\s\\S][^'\\\\]*)*'|'[^']*(?:'|(?!" +
                        "[\\s\\S]))|(?<!\\\\)\"[\\s\\S]*)",
                ),
                CodeRule(
                    "type",
                    6,
                    "(\\\$(?:\\{(?:[^{}\\n]|\\{[^{}\\n]*\\})*\\}|[A-Za-z_][A-Za-z0-9_]*|[0-9?#@*\$!-]))",
                ),
                CodeRule(
                    "keyword",
                    7,
                    "((?=[A-Za-z_\\u00c0-\\ud7ff./~])(?<![A-Za-z_\\u00c0-\\ud7ff0-9./~+:-])(?:(?<=(?<![^\\n])" +
                        "[ \\t]{0,60})(?<!\\\\\\n[ \\t]{0,60})|(?<=(?:[|;&({!]|\\\$\\()[ ]?)|(?<=(?<![^\\n])[\$]" +
                        "[ ])|(?<=\\)[ ])(?<=(?<![^\\n])[ \\t]{0,60}[^ \\t()\\n]{1,60}\\)[ ])|(?<=(?<!" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9-])(?:if|then|do|else|elif|while|until|sudo|exec|time|xargs" +
                        "|nohup|env)[ ]))(?:if|then|else|elif|fi|for|while|until|do|done|case|esac|function|select" +
                        "|return|exit|export|local|readonly|declare|set|unset|shift|trap|break|continue)(?!" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9=./-]|[ ]*\\))|(?<=(?<![A-Za-z_\\u00c0-\\ud7ff0-9-])(?:for|case" +
                        "|select)[ ][^ \\n;]{1,80}[ ])in(?=[ \\n]|(?![\\s\\S])))",
                ),
                CodeRule(
                    "function",
                    8,
                    "((?=[A-Za-z_\\u00c0-\\ud7ff./~])(?<![A-Za-z_\\u00c0-\\ud7ff0-9./~+:-])(?:(?<=(?<![^\\n])" +
                        "[ \\t]{0,60})(?<!\\\\\\n[ \\t]{0,60})|(?<=(?:[|;&({!]|\\\$\\()[ ]?)|(?<=(?<![^\\n])[\$]" +
                        "[ ])|(?<=\\)[ ])(?<=(?<![^\\n])[ \\t]{0,60}[^ \\t()\\n]{1,60}\\)[ ])|(?<=(?<!" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9-])(?:if|then|do|else|elif|while|until|sudo|exec|time|xargs" +
                        "|nohup|env)[ ]))[A-Za-z_\\u00c0-\\ud7ff./~][A-Za-z_\\u00c0-\\ud7ff0-9./~+:-]*(?!" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9=]|[ ]*\\)|\\+=|\\[))",
                ),
                CodeRule("number", 9, "((?<=[ \\t\\n=])-?[0-9]+(?=[ \\t\\n;)]|(?![\\s\\S])))"),
            ),
        "command" to
            listOf(
                CodeRule("comment", 1, "((?<![^ \\t\\n;])#[^\\n]*)"),
                CodeRule(
                    "plain",
                    2,
                    "((?<!<)<<-?[ ]?([\"']?)([A-Za-z_][A-Za-z0-9_]*)\\3[^\\n]*\\n(?:(?:[\\s\\S]*?\\n)?" +
                        "[ \\t]*\\4(?![^\\n])|[\\s\\S]*))",
                ),
                CodeRule(
                    "string",
                    5,
                    "((?<!\\\\)\"[^\"\\\\\$]*(?:(?:\\\\[\\s\\S]|\\\$(?!\\()|\\\$\\([^()\"'\\\\]*(?:(?:\\\\" +
                        "[\\s\\S]|'[^']*'|(?<!\\\\)\"[^\"\\\\\$]*(?:(?:\\\\[\\s\\S]|\\\$(?!\\()|\\\$\\([^" +
                        "()\"'\\\\]*(?:(?:\\\\[\\s\\S]|'[^']*'|(?<!\\\\)\"[^\"\\\\\$]*(?:(?:\\\\[\\s\\S]|\\\$" +
                        "(?!\\()|\\\$\\([^()\"'\\\\]*(?:(?:\\\\[\\s\\S]|'[^']*'|(?<!\\\\)\"[^\"\\\\\$]*(?:(?:\\\\" +
                        "[\\s\\S]|\\\$(?!\\()|\\\$\\([^()]*\\))[^\"\\\\\$]*)*\"|\\([^()]*\\))[^()\"'\\\\]*)*\\))" +
                        "[^\"\\\\\$]*)*\"|\\([^()\"'\\\\]*(?:(?:\\\\[\\s\\S]|'[^']*'|(?<!\\\\)\"[^\"\\\\\$]*(?:" +
                        "(?:\\\\[\\s\\S]|\\\$(?!\\()|\\\$\\([^()]*\\))[^\"\\\\\$]*)*\"|\\([^()]*\\))[^" +
                        "()\"'\\\\]*)*\\))[^()\"'\\\\]*)*\\))[^\"\\\\\$]*)*\"|\\([^()\"'\\\\]*(?:(?:\\\\[\\s\\S]|'" +
                        "[^']*'|(?<!\\\\)\"[^\"\\\\\$]*(?:(?:\\\\[\\s\\S]|\\\$(?!\\()|\\\$\\([^()\"'\\\\]*(?:" +
                        "(?:\\\\[\\s\\S]|'[^']*'|(?<!\\\\)\"[^\"\\\\\$]*(?:(?:\\\\[\\s\\S]|\\\$(?!\\()|\\\$\\([^" +
                        "()]*\\))[^\"\\\\\$]*)*\"|\\([^()]*\\))[^()\"'\\\\]*)*\\))[^\"\\\\\$]*)*\"|\\([^()\"'\\\\]*" +
                        "(?:(?:\\\\[\\s\\S]|'[^']*'|(?<!\\\\)\"[^\"\\\\\$]*(?:(?:\\\\[\\s\\S]|\\\$(?!\\()|\\\$\\([^" +
                        "()]*\\))[^\"\\\\\$]*)*\"|\\([^()]*\\))[^()\"'\\\\]*)*\\))[^()\"'\\\\]*)*\\))[^" +
                        "()\"'\\\\]*)*\\))[^\"\\\\\$]*)*\"|\\\$'[^'\\\\]*(?:\\\\[\\s\\S][^'\\\\]*)*'|'[^']*(?:'|(?!" +
                        "[\\s\\S]))|(?<!\\\\)\"[\\s\\S]*)",
                ),
                CodeRule(
                    "plain",
                    6,
                    "(\\\$(?:\\{(?:[^{}\\n]|\\{[^{}\\n]*\\})*\\}|[A-Za-z_][A-Za-z0-9_]*|[0-9?#@*\$!-]))",
                ),
                CodeRule(
                    "plain",
                    7,
                    "((?=[A-Za-z_\\u00c0-\\ud7ff./~])(?<![A-Za-z_\\u00c0-\\ud7ff0-9./~+:-])(?:(?<=(?<![^\\n])" +
                        "[ \\t]{0,60})(?<!\\\\\\n[ \\t]{0,60})|(?<=(?:[|;&({!]|\\\$\\()[ ]?)|(?<=(?<![^\\n])[\$]" +
                        "[ ])|(?<=\\)[ ])(?<=(?<![^\\n])[ \\t]{0,60}[^ \\t()\\n]{1,60}\\)[ ])|(?<=(?<!" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9-])(?:if|then|do|else|elif|while|until|sudo|exec|time|xargs" +
                        "|nohup|env)[ ]))(?:if|then|else|elif|fi|for|while|until|do|done|case|esac|function|select" +
                        "|return|exit|export|local|readonly|declare|set|unset|shift|trap|break|continue)(?!" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9=./-]|[ ]*\\))|(?<=(?<![A-Za-z_\\u00c0-\\ud7ff0-9-])(?:for|case" +
                        "|select)[ ][^ \\n;]{1,80}[ ])in(?=[ \\n]|(?![\\s\\S])))",
                ),
                CodeRule(
                    "function",
                    8,
                    "((?=[A-Za-z_\\u00c0-\\ud7ff./~])(?<![A-Za-z_\\u00c0-\\ud7ff0-9./~+:-])(?:(?<=(?<![^\\n])" +
                        "[ \\t]{0,60})(?<!\\\\\\n[ \\t]{0,60})|(?<=(?:[|;&({!]|\\\$\\()[ ]?)|(?<=(?<![^\\n])[\$]" +
                        "[ ])|(?<=\\)[ ])(?<=(?<![^\\n])[ \\t]{0,60}[^ \\t()\\n]{1,60}\\)[ ])|(?<=(?<!" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9-])(?:if|then|do|else|elif|while|until|sudo|exec|time|xargs" +
                        "|nohup|env)[ ]))[A-Za-z_\\u00c0-\\ud7ff./~][A-Za-z_\\u00c0-\\ud7ff0-9./~+:-]*(?!" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9=]|[ ]*\\)|\\+=|\\[))",
                ),
                CodeRule("number", 9, "((?<=[ \\t\\n=])-?[0-9]+(?=[ \\t\\n;)]|(?![\\s\\S])))"),
            ),
        "json" to
            listOf(
                CodeRule("comment", 1, "(\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?(?:\\*\\/|(?![\\s\\S])))"),
                CodeRule("keyword", 2, "((?<!\\\\)\"[^\"\\\\\\n]*(?:\\\\[^\\n][^\"\\\\\\n]*)*\"(?=[ \\t\\n]*:))"),
                CodeRule("string", 3, "((?<!\\\\)\"[^\"\\\\\\n]*(?:\\\\[^\\n][^\"\\\\\\n]*)*\")"),
                CodeRule("number", 4, "((?<![A-Za-z_\\u00c0-\\ud7ff0-9.])-?[0-9][0-9.eE+-]*)"),
                CodeRule(
                    "number",
                    5,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$@.#-])(?:true|false|null)(?!" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9\$-]|\\??:(?!:)|=(?![=>]))|(?<=(?<!" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9.-])case[ ])(?:true|false|null)(?=:))",
                ),
            ),
        "yaml" to
            listOf(
                CodeRule("comment", 1, "((?<![^ \\t\\n;])#[^\\n]*)"),
                CodeRule(
                    "plain",
                    2,
                    "((?=[ ])(?<=\\n)(?<=\\n[^#\\n]{0,200}[ ][|>][+-]?[0-9]?\\n)([ ]+)[^\\n]*(?:\\n(?:\\3" +
                        "[^\\n]*|[ \\t]*(?![^\\n])))*)",
                ),
                CodeRule(
                    "keyword",
                    4,
                    "((?=[A-Za-z_\\u00c0-\\ud7ff0-9./\$@*\"'-])(?<![^ \\n{,])(?<=(?<![^\\n])[ ]{0,80}(?:-" +
                        "[ ]{1,4})?(?:-[ ]{1,4})?|[{,][ ]{0,4})(?!-[ ])(?:[A-Za-z_\\u00c0-\\ud7ff0-9./\$@*-]" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9 ./\$@*()-]*|(?<!\\\\)\"[^\"\\\\\\n]*(?:\\\\[^\\n]" +
                        "[^\"\\\\\\n]*)*\"|(?<!\\\\)'[^'\\\\\\n]*(?:\\\\[^\\n][^'\\\\\\n]*)*')(?=:(?:[ ]|(?!" +
                        "[^\\n]))))",
                ),
                CodeRule(
                    "string",
                    5,
                    "((?<=[ \\n\\[{,(!])(?:(?<!\\\\)\"[^\"\\\\\\n]*(?:\\\\[^\\n][^\"\\\\\\n]*)*\"|(?<!\\\\)'" +
                        "[^'\\\\\\n]*(?:\\\\[^\\n][^'\\\\\\n]*)*'))",
                ),
                CodeRule("type", 6, "((?<=[ ])[&*!][A-Za-z_\\u00c0-\\ud7ff0-9.-]+(?=[ \\n,\\]}]))"),
                CodeRule(
                    "number",
                    7,
                    "((?=[tfnyo~0-9-])(?<=(?:[:,\\[]|-)[ ]{1,4}|\\[)(?:true|false|null|yes|no|on|off|~|-?[0-9]" +
                        "[0-9_.]*)(?=[ ]*(?:[,\\]}]|#|(?![^\\n]))))",
                ),
            ),
        "css" to
            listOf(
                CodeRule("comment", 1, "(\\/\\*[\\s\\S]*?(?:\\*\\/|(?![\\s\\S]))|(?<![^ \\t\\n;{}])\\/\\/[^\\n]*)"),
                CodeRule(
                    ">selector",
                    2,
                    "((?:(?<=(?<![\\s\\S])|[{};]|\\*\\/)|(?<=\\n)(?<=\\/\\/[^\\n]{0,200}\\n))(?!" +
                        "[ \\t\\n]*-{0,2}[A-Za-z][A-Za-z_\\u00c0-\\ud7ff0-9-]*[ ]*:[ \\t\\n])[^;{}@/\"']*(?:(?:\"" +
                        "[^\"\\n]*\"|'[^'\\n]*'|\\/(?![*/]))[^;{}@/\"']*)*(?=\\{|(?![\\s\\S])))",
                ),
                CodeRule(
                    "string",
                    3,
                    "((?<!\\\\)\"[^\"\\\\\\n]*(?:\\\\[^\\n][^\"\\\\\\n]*)*\"|(?<!\\\\)'[^'\\\\\\n]*(?:\\\\" +
                        "[^\\n][^'\\\\\\n]*)*')",
                ),
                CodeRule(
                    "keyword",
                    4,
                    "(@[a-zA-Z-]+|![a-z]+|(?<=[{; \\t\\n])-{0,2}[A-Za-z][A-Za-z_\\u00c0-\\ud7ff0-9-]*(?=[ ]*:" +
                        "(?:[ \\t\\n](?![^;}\\n]*\\{)|[^ \\t\\n:;{}][^;{}\\n]*[;}])))",
                ),
                CodeRule("plain", 5, "(--[A-Za-z_\\u00c0-\\ud7ff0-9-]+)"),
                CodeRule(
                    "number",
                    6,
                    "(#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})(?![A-Za-z_\\u00c0-\\ud7ff0-9-])|(?<!" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9#-])[+-]?(?:[0-9]+\\.?[0-9]*|\\.[0-9]+)(?:%|[a-z]+)?)",
                ),
                CodeRule("function", 7, "((?<![A-Za-z_\\u00c0-\\ud7ff0-9-])[A-Za-z_\\u00c0-\\ud7ff0-9-]+(?=\\())"),
            ),
        "selector" to
            listOf(
                CodeRule("comment", 1, "(\\/\\*[\\s\\S]*?(?:\\*\\/|(?![\\s\\S]))|(?<![^ \\t\\n;{}])\\/\\/[^\\n]*)"),
                CodeRule(
                    "string",
                    2,
                    "((?<!\\\\)\"[^\"\\\\\\n]*(?:\\\\[^\\n][^\"\\\\\\n]*)*\"|(?<!\\\\)'[^'\\\\\\n]*(?:\\\\" +
                        "[^\\n][^'\\\\\\n]*)*')",
                ),
                CodeRule("number", 3, "((?<![A-Za-z_\\u00c0-\\ud7ff0-9.#-])[0-9]+(?:\\.[0-9]+)?(?:%|n(?![a-z]))?)"),
                CodeRule("type", 4, "([.#]?[A-Za-z_-][A-Za-z_\\u00c0-\\ud7ff0-9-]*|&?::?[a-z-]+|&)"),
            ),
        "html" to
            listOf(
                CodeRule("comment", 1, "(<!--[\\s\\S]*?(?:-->|(?![\\s\\S])))"),
                CodeRule(">css", 2, "((?<=>)(?<=<style[^<>]{0,200}>)[\\s\\S]*?(?=<\\/style|(?![\\s\\S])))"),
                CodeRule(">typescript", 3, "((?<=>)(?<=<script[^<>]{0,300}>)[\\s\\S]*?(?=<\\/script|(?![\\s\\S])))"),
                CodeRule("keyword", 4, "((?<=<[/!]?)[A-Za-z][A-Za-z_\\u00c0-\\ud7ff0-9:.-]*)"),
                CodeRule("function", 5, "((?<=[ \\t\\n])[A-Za-z_\\u00c0-\\ud7ff0-9:@.*#-]+(?==[\"'{]))"),
                CodeRule("string", 6, "((?<==)(?:\"[^\"]*(?:\"|(?![\\s\\S]))|'[^']*(?:'|(?![\\s\\S]))))"),
                CodeRule("number", 7, "(&#?[A-Za-z0-9]+;)"),
            ),
        "astro" to
            listOf(
                CodeRule(">typescript", 1, "((?<![\\s\\S])---\\n[\\s\\S]*?(?:\\n---(?![^\\n])|(?![\\s\\S])))"),
                CodeRule("type", 2, "((?<=<\\/?)[A-Z][A-Za-z_\\u00c0-\\ud7ff0-9.]*)"),
                CodeRule("comment", 3, "(<!--[\\s\\S]*?(?:-->|(?![\\s\\S])))"),
                CodeRule(">css", 4, "((?<=>)(?<=<style[^<>]{0,200}>)[\\s\\S]*?(?=<\\/style|(?![\\s\\S])))"),
                CodeRule(">typescript", 5, "((?<=>)(?<=<script[^<>]{0,300}>)[\\s\\S]*?(?=<\\/script|(?![\\s\\S])))"),
                CodeRule("keyword", 6, "((?<=<[/!]?)[A-Za-z][A-Za-z_\\u00c0-\\ud7ff0-9:.-]*)"),
                CodeRule("function", 7, "((?<=[ \\t\\n])[A-Za-z_\\u00c0-\\ud7ff0-9:@.*#-]+(?==[\"'{]))"),
                CodeRule("string", 8, "((?<==)(?:\"[^\"]*(?:\"|(?![\\s\\S]))|'[^']*(?:'|(?![\\s\\S]))))"),
                CodeRule("number", 9, "(&#?[A-Za-z0-9]+;)"),
            ),
        "toml" to
            listOf(
                CodeRule("comment", 1, "((?<![^ \\t\\n])#[^\\n]*|(?=;)(?<=(?<![^\\n])[ \\t]{0,60});[^\\n]*)"),
                CodeRule(
                    "type",
                    2,
                    "((?=\\[)(?<=(?<![^\\n])[ \\t]{0,60})\\[\\[?[A-Za-z0-9_\"'][^\\n\\]]*\\]\\]?(?=[ \\t]*(?:#" +
                        "[^\\n]*)?(?![^\\n])))",
                ),
                CodeRule(
                    "string",
                    3,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9])(?:\"\"\"[\\s\\S]*?(?:\"\"\"|(?![\\s\\S]))|'''[\\s\\S]*?" +
                        "(?:'''|(?![\\s\\S]))))",
                ),
                CodeRule(
                    "keyword",
                    4,
                    "((?=[A-Za-z_\\u00c0-\\ud7ff0-9\"'./-])(?:(?<=(?<![^\\n])[ \\t]{0,60})|(?<=[{,][ ]{0,4}))" +
                        "(?:(?<!\\\\)\"[^\"\\\\\\n]*(?:\\\\[^\\n][^\"\\\\\\n]*)*\"|(?<!\\\\)'[^'\\\\\\n]*(?:\\\\" +
                        "[^\\n][^'\\\\\\n]*)*'|[A-Za-z_\\u00c0-\\ud7ff0-9./-]+)(?=[ \\t]*[=:](?!//)))",
                ),
                CodeRule(
                    "string",
                    5,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9])(?:(?<!\\\\)\"[^\"\\\\\\n]*(?:\\\\[^\\n][^\"\\\\\\n]*)*\"" +
                        "|(?<!\\\\)'[^'\\\\\\n]*(?:\\\\[^\\n][^'\\\\\\n]*)*'))",
                ),
                CodeRule(
                    "number",
                    6,
                    "((?=[tf0-9+-])(?<=[=:,\\[][ ]{0,4})(?:true|false|[+-]?(?:0[xob][0-9a-fA-F_]+|[0-9][0-9_]*" +
                        "(?:\\.[0-9_]+)?(?:[eE][+-]?[0-9]+)?))(?=[ \\t]*(?:[,\\]}#;]|(?![^\\n]))))",
                ),
            ),
        "docker" to
            listOf(
                CodeRule("comment", 1, "((?=#)(?<=(?<![^\\n])[ \\t]{0,60})#[^\\n]*)"),
                CodeRule(">bash", 2, "((?<=(?<![^\\n])[ \\t]{0,20}(?:RUN|run)[ ](?!\\[))(?:[^\\\\\\n]|\\\\[\\s\\S])+)"),
                CodeRule(
                    "keyword",
                    3,
                    "((?=[A-Za-z])(?<=(?<![^\\n])[ \\t]{0,60})(?:(?:FROM|RUN|CMD|LABEL|MAINTAINER|EXPOSE|ENV" +
                        "|ADD|COPY|ENTRYPOINT|VOLUME|USER|WORKDIR|ARG|ONBUILD|STOPSIGNAL|HEALTHCHECK|SHELL)|(?:from" +
                        "|run|cmd|label|maintainer|expose|env|add|copy|entrypoint|volume|user|workdir|arg|onbuild" +
                        "|stopsignal|healthcheck|shell))(?=[ \\t])|(?<=[ ])(?:AS|as)(?=[ ])|(?<=(?:ONBUILD" +
                        "|HEALTHCHECK)[ ][^\\n]{0,80})(?:RUN|CMD|COPY|ADD|NONE)(?=[ ]|(?![^\\n])))",
                ),
                CodeRule(
                    "string",
                    4,
                    "((?<!\\\\)\"[^\"\\\\\\n]*(?:\\\\[^\\n][^\"\\\\\\n]*)*\"|(?<!\\\\)'[^'\\\\\\n]*(?:\\\\" +
                        "[^\\n][^'\\\\\\n]*)*')",
                ),
                CodeRule("type", 5, "(\\\$(?:\\{[^{}\\n]*\\}|[A-Za-z_][A-Za-z0-9_]*)|(?<=[ ])--[a-z-]+(?==|[ ]))"),
                CodeRule(
                    "number",
                    6,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9.:/-])[0-9]+(?:\\.[0-9]+)*[smh]?(?!" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9.:/-]))",
                ),
            ),
        "graphql" to
            listOf(
                CodeRule("comment", 1, "((?<![^ \\t\\n;])#[^\\n]*)"),
                CodeRule(
                    "string",
                    2,
                    "(\"\"\"[\\s\\S]*?(?:\"\"\"|(?![\\s\\S]))|(?<!\\\\)\"[^\"\\\\\\n]*(?:\\\\[^\\n]" +
                        "[^\"\\\\\\n]*)*\")",
                ),
                CodeRule("plain", 3, "(\\\$[A-Za-z_\\u00c0-\\ud7ff0-9]+)"),
                CodeRule(
                    "type",
                    4,
                    "(@[A-Za-z_][A-Za-z_\\u00c0-\\ud7ff0-9]*|(?<![A-Za-z_\\u00c0-\\ud7ff0-9\$])ID(?!" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9]))",
                ),
                CodeRule(
                    "number",
                    5,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$@.#-])(?:true|false|null)(?!" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9\$-]|\\??:(?!:)|=(?![=>]))|(?<=(?<!" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9.-])case[ ])(?:true|false|null)(?=:))",
                ),
                CodeRule(
                    "keyword",
                    6,
                    "((?=[a-z])(?:(?<![^\\n])|(?<=(?<![^\\n])extend[ ]))(?:directive|enum|extend|fragment|input" +
                        "|interface|mutation|query|scalar|schema|subscription|type|union)(?!" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9:])|(?<=[ ])(?:implements|repeatable)(?=[ ])|(?<=\\.\\.\\.[ ]?" +
                        "|(?<![^\\n])fragment[ ][A-Za-z_\\u00c0-\\ud7ff0-9]{1,60}[ ]|(?<![^\\n])directive[ ]" +
                        "[^\\n]{1,200}[ ])on(?=[ ]))",
                ),
                CodeRule(
                    "number",
                    7,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$.])(?:0[xXbBoO][0-9a-fA-F_]+|[0-9][0-9_]*(?:\\.[0-9]" +
                        "[0-9_]*)?(?:[eE][+-]?[0-9]+)?|\\.[0-9]+)[A-Za-z_\\u00c0-\\ud7ff0-9]*)",
                ),
                CodeRule(
                    "function",
                    8,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$])[A-Za-z_\\u00c0-\\ud7ff\$]" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9\$]*(?=(?:<[^()=;\\n]*>)?\\())",
                ),
                CodeRule(
                    "type",
                    9,
                    "((?<![A-Za-z_\\u00c0-\\ud7ff0-9\$])[A-Z](?:[A-Za-z_\\u00c0-\\ud7ff0-9\$]*[a-z]" +
                        "[A-Za-z_\\u00c0-\\ud7ff0-9\$]*)?(?![A-Za-z_\\u00c0-\\ud7ff0-9\$]))",
                ),
            ),
        "markdown" to
            listOf(
                CodeRule(">yaml", 1, "((?<=(?<![\\s\\S])---\\n)[\\s\\S]*?(?=\\n---(?![^\\n])|(?![\\s\\S])))"),
                CodeRule(
                    ">typescript",
                    2,
                    "((?<=(?<![^\\n])[ ]{0,8}\\`\\`\\`(?:ts|typescript|mts)(?:[ ][^\\n]{0,80})?\\n)(?!" +
                        "[ ]*\\`\\`\\`)[\\s\\S]*?(?=\\n[ ]{0,8}\\`\\`\\`|(?![\\s\\S])))",
                ),
                CodeRule(
                    ">react",
                    3,
                    "((?<=(?<![^\\n])[ ]{0,8}\\`\\`\\`(?:tsx|jsx|js|javascript|mjs)(?:[ ][^\\n]{0,80})?\\n)(?!" +
                        "[ ]*\\`\\`\\`)[\\s\\S]*?(?=\\n[ ]{0,8}\\`\\`\\`|(?![\\s\\S])))",
                ),
                CodeRule(
                    ">bash",
                    4,
                    "((?<=(?<![^\\n])[ ]{0,8}\\`\\`\\`(?:bash|sh|shell|zsh)(?:[ ][^\\n]{0,80})?\\n)(?!" +
                        "[ ]*\\`\\`\\`)[\\s\\S]*?(?=\\n[ ]{0,8}\\`\\`\\`|(?![\\s\\S])))",
                ),
                CodeRule(
                    ">json",
                    5,
                    "((?<=(?<![^\\n])[ ]{0,8}\\`\\`\\`(?:jsonc?|json5)(?:[ ][^\\n]{0,80})?\\n)(?![ ]*\\`\\`\\`)" +
                        "[\\s\\S]*?(?=\\n[ ]{0,8}\\`\\`\\`|(?![\\s\\S])))",
                ),
                CodeRule(
                    ">kotlin",
                    6,
                    "((?<=(?<![^\\n])[ ]{0,8}\\`\\`\\`(?:kotlin|kts?)(?:[ ][^\\n]{0,80})?\\n)(?![ ]*\\`\\`\\`)" +
                        "[\\s\\S]*?(?=\\n[ ]{0,8}\\`\\`\\`|(?![\\s\\S])))",
                ),
                CodeRule(
                    ">swift",
                    7,
                    "((?<=(?<![^\\n])[ ]{0,8}\\`\\`\\`(?:swift)(?:[ ][^\\n]{0,80})?\\n)(?![ ]*\\`\\`\\`)" +
                        "[\\s\\S]*?(?=\\n[ ]{0,8}\\`\\`\\`|(?![\\s\\S])))",
                ),
                CodeRule(
                    ">python",
                    8,
                    "((?<=(?<![^\\n])[ ]{0,8}\\`\\`\\`(?:python|py)(?:[ ][^\\n]{0,80})?\\n)(?![ ]*\\`\\`\\`)" +
                        "[\\s\\S]*?(?=\\n[ ]{0,8}\\`\\`\\`|(?![\\s\\S])))",
                ),
                CodeRule(
                    ">yaml",
                    9,
                    "((?<=(?<![^\\n])[ ]{0,8}\\`\\`\\`(?:ya?ml)(?:[ ][^\\n]{0,80})?\\n)(?![ ]*\\`\\`\\`)" +
                        "[\\s\\S]*?(?=\\n[ ]{0,8}\\`\\`\\`|(?![\\s\\S])))",
                ),
                CodeRule(
                    ">sql",
                    10,
                    "((?<=(?<![^\\n])[ ]{0,8}\\`\\`\\`(?:sql)(?:[ ][^\\n]{0,80})?\\n)(?![ ]*\\`\\`\\`)" +
                        "[\\s\\S]*?(?=\\n[ ]{0,8}\\`\\`\\`|(?![\\s\\S])))",
                ),
                CodeRule(
                    ">css",
                    11,
                    "((?<=(?<![^\\n])[ ]{0,8}\\`\\`\\`(?:css)(?:[ ][^\\n]{0,80})?\\n)(?![ ]*\\`\\`\\`)" +
                        "[\\s\\S]*?(?=\\n[ ]{0,8}\\`\\`\\`|(?![\\s\\S])))",
                ),
                CodeRule(
                    ">html",
                    12,
                    "((?<=(?<![^\\n])[ ]{0,8}\\`\\`\\`(?:html|xml|svg)(?:[ ][^\\n]{0,80})?\\n)(?![ ]*\\`\\`\\`)" +
                        "[\\s\\S]*?(?=\\n[ ]{0,8}\\`\\`\\`|(?![\\s\\S])))",
                ),
                CodeRule(
                    "comment",
                    13,
                    "(<!--[\\s\\S]*?(?:-->|(?![\\s\\S]))|(?=[\\`~])(?<=(?<![^\\n])[ \\t]{0,60})(?:\\`\\`\\`" +
                        "|~~~)[^\\n]*|(?=>)(?<=(?<![^\\n])[ \\t]{0,60})>[^\\n]*|(?=[-*_])(?<![^\\n])(?:---+" +
                        "|\\*\\*\\*+|___+)[ ]*(?![^\\n]))",
                ),
                CodeRule("keyword", 14, "((?=#)(?<![^\\n])#{1,6}[ ][^\\n]*)"),
                CodeRule("string", 15, "((?<!\\`)\\`\\`[^\\n]+?\\`\\`(?!\\`)|(?<!\\`)\\`[^\\`\\n]+\\`(?!\\`))"),
                CodeRule(
                    "number",
                    16,
                    "((?=[-*+0-9])(?<=(?<![^\\n])[ \\t]{0,60})(?:[-*+]|[0-9]{1,3}[.)])(?=[ ])(?:[ ]\\[[ xX]\\]" +
                        "(?=[ ]))?)",
                ),
                CodeRule(
                    "type",
                    17,
                    "((?<=\\]\\()[^()\\n ]+(?=[ )])|<https?:[^>\\n ]+>|(?<=(?<![^\\n])\\[[^\\]\\n]{1,80}\\]:" +
                        "[ ]{0,4})[^ \\n]+)",
                ),
                CodeRule("function", 18, "((?=\\[)!?\\[[^\\[\\]\\n]+\\](?=\\())"),
            ),
        "lisp" to
            listOf(
                CodeRule("comment", 1, "((?<!\\\\);[^\\n]*|#\\|[\\s\\S]*?(?:\\|#|(?![\\s\\S])))"),
                CodeRule(
                    "string",
                    2,
                    "(#\\\\(?:[A-Za-z][A-Za-z0-9_-]*|[\\s\\S])|(?<!\\\\)\"[^\"\\\\]*(?:\\\\[\\s\\S][^\"\\\\]*)*" +
                        "(?:\"|(?![\\s\\S])))",
                ),
                CodeRule(
                    "type",
                    3,
                    "((?<![^ \\t\\n()\\[\\]{}\"';,\\`|#])(?:#?:|&)[A-Za-z*+%][^ \\t\\n()\\[\\]{}\"';,\\`|]*)",
                ),
                CodeRule(
                    "number",
                    4,
                    "((?<![^ \\t\\n()\\[\\]{}\"';,\\`|#]|#)(?:nil|NIL|t|T|true|false)(?![^ \\t\\n" +
                        "()\\[\\]{}\"';,\\`|#])|(?<![^ \\t\\n()\\[\\]{}\"';,\\`|#]|#)(?:[+-]?[0-9]+(?:/[0-9]+|\\." +
                        "[0-9]*)?(?:[esfdlESFDL][+-]?[0-9]+)?|\\.[0-9]+)(?![^ \\t\\n()\\[\\]{}\"';,\\`|#])|#" +
                        "[xXbBoO][0-9a-fA-F/+-]+)",
                ),
                CodeRule(
                    "type",
                    5,
                    "((?<=\\((?:defclass|defstruct|deftype|defpackage|in-package|define-condition|defprotocol" +
                        "|defrecord|ns)[ ]\\(?)[^ \\t\\n()\\[\\]{}\"';,\\`|#]+)",
                ),
                CodeRule(
                    "keyword",
                    6,
                    "((?<=\\()(?:and|block|case|catch|cond|ccase|ctypecase|declaim|declare|defclass|defconstant" +
                        "|defgeneric|define-condition|define-compiler-macro|define-modify-macro" +
                        "|define-setf-expander|define-symbol-macro|defmacro|defmethod|defn|defn-|def|defmulti" +
                        "|defpackage|defparameter|defprotocol|defrecord|defsetf|defstruct|deftype|defun|defvar" +
                        "|destructuring-bind|do|do[*]|dolist|dotimes|ecase|etypecase|eval-when|flet|fn|for|go" +
                        "|handler-bind|handler-case|if|ignore-errors|in-package|labels|lambda|let|let[*]|locally" +
                        "|loop|macrolet|multiple-value-bind|multiple-value-call|multiple-value-prog1" +
                        "|multiple-value-setq|ns|or|prog|prog[*]|prog1|prog2|progn|progv|quote|recur|restart-bind" +
                        "|restart-case|return|return-from|setf|setq|symbol-macrolet|tagbody|the|throw|try|typecase" +
                        "|unless|unwind-protect|when|with-accessors|with-open-file|with-open-stream" +
                        "|with-output-to-string|with-slots)(?![^ \\t\\n()\\[\\]{}\"';,\\`|#]))",
                ),
                CodeRule(
                    "function",
                    7,
                    "((?=[^ \\t\\n()\\[\\]{}\"';,\\`|#0-9:&])(?<=(?<!['\\`])\\()(?<!\\((?:lambda|(?:defun" +
                        "|defmacro|defgeneric|defmethod)[ ][^ \\t\\n()\\[\\]{}\"';,\\`|#]{1,60})[ ]\\()[^ \\t\\n" +
                        "()\\[\\]{}\"';,\\`|#]+|(?<=\\()1[+-](?![^ \\t\\n()\\[\\]{}\"';,\\`|#])|(?<=\\((?:defun" +
                        "|defmacro|defgeneric|defmethod|defn-?)[ ])[^ \\t\\n()\\[\\]{}\"';,\\`|#]+)",
                ),
            ),
        "console" to
            listOf(
                CodeRule(">bash", 1, "((?<=(?<![^\\n])[\$%][ ])[^\\\\\\n]+(?:\\\\[\\s\\S][^\\\\\\n]*)*)"),
            ),
    )

/** Languages that have the rules of another one. */
internal val SameCodeRules: Map<String, String> =
    mapOf(
        "javascript" to "react",
        "shell-session" to "console",
        "scss" to "css",
        "sass" to "css",
        "less" to "css",
        "xml" to "html",
        "svelte" to "astro",
        "vue" to "astro",
        "postgres" to "sql",
        "postgresql" to "sql",
        "mysql" to "sql",
        "sqlite" to "sql",
        "psql" to "sql",
        "mdx" to "markdown",
        "gradle" to "kotlin",
        "clojure" to "lisp",
        "common-lisp" to "lisp",
        "cl" to "lisp",
        "lsp" to "lisp",
        "asd" to "lisp",
        "el" to "lisp",
        "ini" to "toml",
        "cfg" to "toml",
        "conf" to "toml",
        "properties" to "toml",
        "service" to "toml",
        "timer" to "toml",
        "socket" to "toml",
        "xcconfig" to "toml",
        "editorconfig" to "toml",
        "gitconfig" to "toml",
        "npmrc" to "toml",
        "gitignore" to "toml",
        "gitattributes" to "toml",
        "dockerignore" to "toml",
        "prettierignore" to "toml",
        "npmignore" to "toml",
        "codeowners" to "toml",
    )
