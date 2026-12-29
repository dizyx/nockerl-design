package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier

/** One fact of a [NockerlKeyValue]. */
@Immutable
data class NockerlKeyValueItem(
    /** What it is: "Model", or the name of a parameter. */
    val label: String,
    /**
     * A text, a number, `true` or `false`, or a list of them. Without it, "Not set" stands there, and an empty text
     * says "Empty".
     */
    val value: Any? = null,
    /** In the letters for code: an id, a path, a number of tokens. In the regular size it can be copied. */
    val mono: Boolean = false,
    /** What is copied, when that is something else than the value. It brings the button, in the compact size, too. */
    val copyText: String? = null,
    /** Anything else instead of a value: a badge, a link, a name with its picture. */
    val content: (@Composable () -> Unit)? = null,
)

/** Where a [NockerlKeyValue] stands. */
enum class NockerlKeyValueSize {
    /** On a surface of its own, with lines between the facts. It has room at its sides. */
    REGULAR,

    /**
     * In a card. Its letters are smaller, its labels are only as wide as the widest of them, and it has no room at its
     * sides, because the card has some.
     */
    COMPACT,
}

/** Where the labels of a [NockerlKeyValue] stand. */
enum class NockerlKeyValueLayout {
    /** Beside the values, and above them when the list is narrower than 360dp. */
    AUTO,

    /** Beside the values. */
    ALIGNED,

    /** Above the values. On a surface of its own, a label is a small heading in capitals there. */
    STACKED,
}

/**
 * **Facts about one thing,** each a label and its value: what a tool was given, or what is known about a session.
 *
 * A value stands there exactly as it is, with every space, because somebody may have to allow it. When it has several
 * lines, it stands in a slim [NockerlCodeBlock]. A long text is cut after [maxLines], with "Show all" below it.
 *
 * On a surface of its own, everything in the letters for code has a copy button, and so has every long text. In a card
 * there is none, unless a fact has a `copyText`.
 *
 * @param items the facts, from the first to the last.
 * @param modifier outer modifier.
 * @param size [NockerlKeyValueSize.COMPACT] inside of a card.
 * @param layout where the labels stand.
 * @param maxLines a longer value is cut after so many lines.
 */
@Composable
fun NockerlKeyValue(
    items: List<NockerlKeyValueItem>,
    modifier: Modifier = Modifier,
    size: NockerlKeyValueSize = NockerlKeyValueSize.REGULAR,
    layout: NockerlKeyValueLayout = NockerlKeyValueLayout.AUTO,
    maxLines: Int = 4,
) {
    val labels = remember(items) { items.map { it.label } }
    val look = rememberFactLook(isCompact = size == NockerlKeyValueSize.COMPACT, layout, labels)
    val values = remember(items) { items.map { textOf(it.value) } }
    val isBox = { place: Int -> place >= 0 && items[place].content == null && values[place]?.contains('\n') == true }
    Column(modifier = modifier.fillMaxWidth()) {
        for ((place, item) in items.withIndex()) {
            Fact(
                item = item,
                value = values[place],
                look = look,
                maxLines = maxLines,
                isFirst = place == 0,
                isNearBox = isBox(place) || isBox(place - 1),
            )
        }
    }
}
