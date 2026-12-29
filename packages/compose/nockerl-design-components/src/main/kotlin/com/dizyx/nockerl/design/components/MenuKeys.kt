package com.dizyx.nockerl.design.components

import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEvent
import androidx.compose.ui.input.key.isAltPressed
import androidx.compose.ui.input.key.isCtrlPressed
import androidx.compose.ui.input.key.isMetaPressed
import androidx.compose.ui.input.key.isShiftPressed
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.utf16CodePoint

/**
 * The letters that somebody types to get to an entry of a list, like "op" for "Open the project". The same letter again and
 * again goes from one entry to the next.
 */
internal class TypedLetters {
    private var letters = ""
    private var last = 0L

    /** Somebody is in the middle of a word. Then a space belongs to it, and does not choose anything. */
    fun goOn(now: Long): Boolean = letters.isNotEmpty() && now - last <= PAUSE

    /**
     * One more letter. It says which of these [names] begins with all of them, from the one at [from] on, or -1. A name that
     * nobody can choose is `null`.
     */
    fun add(
        letter: String,
        names: List<String?>,
        from: Int,
        now: Long,
    ): Int {
        letters = if (goOn(now)) letters + letter else letter
        last = now
        val isOne = letters.all { it.equals(letters.first(), ignoreCase = true) }
        val word = if (isOne) letters.take(1) else letters
        val first = if (isOne) from + 1 else maxOf(from, 0)
        return names.indices
            .map { (first + it) % names.size }
            .firstOrNull { names[it]?.startsWith(word, ignoreCase = true) == true }
            ?: -1
    }

    private companion object {
        /** After such a pause, the next letter begins anew, in milliseconds. */
        const val PAUSE = 600L
    }
}

/** What a key asks for in a menu. */
internal enum class MenuMove { NEXT, BEFORE, FIRST, LAST, INTO, OUT }

/** What this key does in a menu, or nothing. The arrow that points where the text runs to opens the list of an entry. */
internal fun KeyEvent.menuMove(isMirrored: Boolean): MenuMove? =
    when (key) {
        Key.DirectionDown -> MenuMove.NEXT
        Key.DirectionUp -> MenuMove.BEFORE
        Key.Tab -> if (isShiftPressed) MenuMove.BEFORE else MenuMove.NEXT
        Key.MoveHome -> MenuMove.FIRST
        Key.MoveEnd -> MenuMove.LAST
        Key.DirectionRight -> if (isMirrored) MenuMove.OUT else MenuMove.INTO
        Key.DirectionLeft -> if (isMirrored) MenuMove.INTO else MenuMove.OUT
        else -> null
    }

/** The letter that this key writes. With Ctrl, Alt or Meta it is a shortcut of the app. */
internal val KeyEvent.letter: String?
    get() {
        if (isCtrlPressed || isAltPressed || isMetaPressed) return null
        val point = utf16CodePoint
        return if (Character.isLetterOrDigit(point)) String(Character.toChars(point)) else null
    }
