package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.onPlaced
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.unit.Dp

/**
 * Where the lines are in something that scrolls. When not all of it has room, its edge goes through the middle of a line,
 * so that one sees that there is more. Each text and each code in it [says its lines][saysItsLines].
 */
@Stable
internal class LinesInside {
    private data class Said(
        val top: Float,
        val lines: Lines,
    )

    private val texts = mutableStateMapOf<Any, Said>()
    private var all: LayoutCoordinates? = null
    private var height by mutableIntStateOf(0)

    /** For all that scrolls, as high as it is. */
    val place: Modifier =
        Modifier.onPlaced {
            all = it
            height = it.size.height
        }

    fun say(
        who: Any,
        place: LayoutCoordinates,
        lines: Lines,
    ) {
        val top = all?.takeIf { it.isAttached }?.localPositionOf(place, Offset.Zero)?.y ?: return
        val said = Said(top, lines)
        // Only something new, or all of it would be measured again and again.
        if (Snapshot.withoutReadObservation { texts[who] } != said) texts[who] = said
    }

    fun forget(who: Any) {
        texts.remove(who)
    }

    /** The middle of the last line that has so much [room]. `null` when all of it has, or when nobody knows any lines. */
    fun cutFor(room: Int): Int? =
        if (height <= room) {
            null
        } else {
            texts.values
                .mapNotNull { (top, lines) -> lines.lastMiddle(room - top)?.let { it + top } }
                .maxOrNull()
                ?.toInt()
        }
}

/** The lines of one text, in pixels from its top. */
internal interface Lines {
    /** The middle of the last one that has so much [room], or `null` when not even the first one has it. */
    fun lastMiddle(room: Float): Float?

    /** The [first ones][most] that have letters in them: which line it is, and from where to where it goes. */
    fun first(most: Int): List<IndexedValue<ClosedFloatingPointRange<Float>>>
}

/** So many lines below each other, all of them equally high. */
internal data class EvenLines(
    private val count: Int,
    private val height: Int,
) : Lines {
    override fun lastMiddle(room: Float): Float? {
        val half = height / 2f
        if (count == 0 || room < half) return null
        return half + ((room - half) / height).toInt().coerceAtMost(count - 1) * height
    }

    override fun first(most: Int) =
        List(minOf(count, most)) { IndexedValue(it, (it * height).toFloat()..((it + 1) * height).toFloat()) }
}

/** The lines of a text as it was laid out. */
internal data class TextLines(
    val text: TextLayoutResult,
) : Lines {
    override fun lastMiddle(room: Float): Float? =
        (0..<text.lineCount).map { (text.getLineTop(it) + text.getLineBottom(it)) / 2 }.lastOrNull { it <= room }

    override fun first(most: Int) =
        (0..<text.lineCount)
            .asSequence()
            .filter { text.getLineRight(it) - text.getLineLeft(it) >= 1f }
            .take(most)
            .map { IndexedValue(it, text.getLineTop(it)..text.getLineBottom(it)) }
            .toList()
}

/** Only what scrolls inside of something that nobody sees all of at once asks for them. */
internal val LocalLinesInside = compositionLocalOf<LinesInside?> { null }

/**
 * Says where the [lines] of this text are, to whoever cuts a part of it off.
 *
 * @param high how high one of them is, as its style says it. So that is known before the text has a size.
 */
@Composable
internal fun Modifier.saysItsLines(
    high: Dp,
    lines: () -> Lines?,
): Modifier = saysItsFirstLines(high, lines).saysItsLinesToAScroll(lines)

@Composable
private fun Modifier.saysItsLinesToAScroll(lines: () -> Lines?): Modifier {
    val inside = LocalLinesInside.current ?: return this
    val who = remember { Any() }
    DisposableEffect(inside, who) { onDispose { inside.forget(who) } }
    return onPlaced { place -> lines()?.let { inside.say(who, place, it) } }
}
