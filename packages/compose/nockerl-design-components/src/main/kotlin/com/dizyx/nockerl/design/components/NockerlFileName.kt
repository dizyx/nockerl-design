package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Immutable

/** A file of a project, and the lines that somebody means in it. */
@Immutable
data class NockerlFileName(
    /** From the folder of the project on, like `src/main/kotlin/Peak.kt`. */
    val path: String,
    /** The line it is about, or the first of several. */
    val line: Int? = null,
    /** The last of them. */
    val lastLine: Int? = null,
)

/**
 * A word of a reply as **the name of a file**, or `null` when it can be none. It also says which lines are meant, as in
 * `Peak.kt:31-40`.
 *
 * It only says what is worth asking for. Which files there are, the app knows. And it keeps no secret: a server has to
 * refuse one by itself, also when somebody types its address. The web has the same rules, and both have the same table as
 * their test.
 */
fun nockerlFileName(text: String): NockerlFileName? {
    if (text.length > LONGEST) return null
    val about = ABOUT.matchEntire(text)?.groupValues ?: return null
    val path = about[1].removePrefix("./")
    val parts = path.split('/')
    // Outside of the project, or hidden in it.
    val isHidden = path.startsWith('~') || parts.any { it.isEmpty() || it.startsWith('.') }
    if (isHidden || !PATH.matches(path)) return null
    val name = parts.last()
    val ending = ENDING.find(name)?.run { groupValues[1].lowercase() }
    val isKnown = ending != null && (parts.size > 1 || ending in ENDINGS)
    if (!isKnown && name !in WHOLE || isSecret(name.lowercase(), ending.orEmpty())) return null
    val lines = about.drop(2).filter { it.isNotEmpty() }.map { it.toInt() }
    val first = lines.firstOrNull()?.takeIf { it > 0 }
    return NockerlFileName(path, first, lines.getOrNull(1)?.takeIf { first != null && it > first })
}

/** The name of a file, and how it ends: `backoff` and `.test.ts`. Without an ending, the second one is empty. */
internal fun stemAndEnding(name: String): Pair<String, String> {
    val (stem, ending) = WITH_ENDING.matchEntire(name)?.destructured ?: return name to ""
    return stem to ending
}

/** Called like a key or a password. The whole word counts, so `keyboard.ts` is none. Code is only about it, as in `reset-password.tsx`. */
private fun isSecret(
    name: String,
    ending: String,
): Boolean {
    if (ending in LOCKED || KEY_OF_SOMEBODY.containsMatchIn(name)) return true
    return ending !in WITH_CODE && name.split('.').any { it.split('_', '-').last() in SECRET }
}

private fun words(all: String): Set<String> = all.trim().split(Regex("\\s+")).toSet()

/** How files end that have code in them. */
private const val CODE = """
    ts tsx mts cts js jsx mjs cjs html htm css scss sass less vue svelte astro py pyi rb php lua r rs go c h cc cpp cxx hpp
    hh m mm swift kt kts java gradle scala cs vb fs fsx hs ex exs erl hrl dart jl lisp lsp cl asd el clj cljs cljc sql
    graphql gql prisma proto sh bash zsh fish bat ps1
"""

/** How all the others end that one meets in a project. */
private const val OTHERS = """
    md mdx markdown txt rst adoc tex json jsonc json5 jsonl ndjson yaml yml toml xml ini cfg conf properties edn lock csv
    tsv log diff patch ipynb plist strings xcstrings entitlements xcconfig svg png jpg jpeg gif webp avif heic ico icns pdf
    mp4 mov webm mp3 wav m4a zip tar gz tgz ttf otf woff woff2 wasm db sqlite apk aab jar dmg docx xlsx pptx
"""
private val WITH_CODE = words(CODE)
private val ENDINGS = WITH_CODE + words(OTHERS)

/** They have no ending. */
private val WHOLE =
    words(
        """
        Dockerfile Containerfile Makefile Justfile Procfile Brewfile Gemfile Podfile Rakefile Jenkinsfile Vagrantfile
        LICENSE README CHANGELOG CODEOWNERS gradlew
        """,
    )

/** A key ends like that, and so do a safe and the settings of a server. */
private val LOCKED = words("key pem p8 p12 pfx jks keystore kdbx ppk env")

/** What else has a password in it is called like it, as in `api-token.txt`. */
private val SECRET = words("key keys password passwords passwd secret secrets credential credentials token")
private val KEY_OF_SOMEBODY = Regex("^id_(?:rsa|dsa|ecdsa|ed25519)")

/** What it is about stands behind the name: `:31`, `:31-40`, `:31:5` from a compiler, or `#L31-L40` as on GitHub. */
private val ABOUT =
    Regex("(.+?)(?::([0-9]{1,7})(?:-([0-9]{1,7})|:[0-9]+)?|#L([0-9]{1,7})(?:-L([0-9]{1,7}))?)?")

/** Letters of every language, numbers, and the signs that stand in names of files. No space, or every command would be one. */
private val PATH = Regex("""[\p{L}\p{M}\p{N}_@+$=,\&!~%\^.()\[\]/\-]+""")

/** No path on Linux is longer. So a longer word is no file, and nobody has to look at each of its letters. */
private const val LONGEST = 4096

/**
 * What stands behind the last dot, with at least one letter in it. No two parts of it can take the same letters, or a long
 * word would take a very long time.
 */
private val ENDING = Regex("[.]([0-9]*[A-Za-z][A-Za-z0-9]*)$")

/** An ending can have two parts: `.test.tsx`. */
private val WITH_ENDING = Regex("(.+?)((?:[.][a-z]{1,10})?[.][A-Za-z0-9]{1,12})")
