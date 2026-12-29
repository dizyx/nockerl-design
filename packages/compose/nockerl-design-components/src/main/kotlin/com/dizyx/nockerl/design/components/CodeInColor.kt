package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import kotlin.math.max

/**
 * The colors of a code that is on the screen. Its beginning has them at once, so a short code never shows up in gray. All
 * the rest is read beside the app, and only as far as somebody looks.
 *
 * While the code grows, whatever has a color keeps it.
 */
@Stable
internal class CodeInColor(
    code: String,
    private val rules: String,
) {
    /** What should have colors. */
    var code by mutableStateOf(code)

    /** So many lines somebody wants to see. */
    private var wanted by mutableIntStateOf(0)

    private var read = code
    private var reader = CodeReader(code, rules)
    private var words by mutableStateOf(reader.read(code.linesIn(AT_ONCE)))

    fun wants(line: Int) {
        if (line >= wanted) wanted = line + 1
    }

    /** How many of the lines up to this one have their colors. When it is more than before, somebody has to look again. */
    fun readyUpTo(line: Int): Int = minOf(words.finished, line + 1)

    fun inLine(line: Int): List<CodeWord> = words.inLine(line)

    /** Runs for as long as the code is on the screen. Then nobody else uses the reader. */
    suspend fun live() =
        snapshotFlow { code to wanted }.collect { (code, lines) ->
            if (code == read && words.finished >= lines) return@collect
            words =
                withContext(Dispatchers.Default) {
                    if (code != read) reader = reader.grown(code) ?: CodeReader(code, rules)
                    read = code
                    reader.read(max(lines, words.finished))
                }
        }

    private companion object {
        /** So many letters are read before one sees the code for the first time. That takes a millisecond or two. */
        const val AT_ONCE = 2_000
    }
}

/** How many lines there are in the first [letters], and one more. */
private fun String.linesIn(letters: Int): Int = (0..<minOf(length, letters)).count { this[it] == '\n' } + 1

/**
 * The colors for a [code], or none without [rules].
 *
 * It can still be growing, because somebody is writing it right now. With its next letter a word is often another one, and
 * its color would jump. So a line gets its colors when it is finished, or when nothing has come for a while.
 */
@Composable
internal fun rememberCodeInColor(
    code: String,
    rules: String?,
): CodeInColor? {
    if (rules == null) return null
    val growing = remember { Growing(code) }
    growing.show(code)
    LaunchedEffect(code) {
        if (growing.isReady) return@LaunchedEffect
        delay(PAUSE)
        growing.rest()
    }
    val ready = growing.ready
    // Another code has colors of its own from its first line on.
    val colors = key(growing.codes) { remember(rules) { CodeInColor(ready, rules) } }
    SideEffect { colors.code = ready }
    LaunchedEffect(colors) { colors.live() }
    return colors
}

/** A code that gets longer, and how much of it stands still. */
@Stable
private class Growing(
    private var code: String,
) {
    /** So much of it was there when nothing had come for a while. */
    private var still by mutableIntStateOf(code.length)

    /** Counts how often another code has taken the place of the old one. */
    var codes = 0
        private set

    /** Up to the end of the last finished line, and all of it when it stands still. */
    val ready: String get() = code.take(max(still, code.lastIndexOf('\n') + 1))
    val isReady: Boolean get() = still == code.length || code.endsWith('\n')

    fun show(now: String) {
        if (now == code) return
        if (code.isEmpty() || !now.startsWith(code)) {
            codes++
            still = now.length
        }
        code = now
    }

    fun rest() {
        still = code.length
    }
}

/** So long after its last letter, a line that nobody has finished gets its colors as well. */
private const val PAUSE = 500L
