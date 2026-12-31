package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.text
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlLabelWeight
import com.dizyx.nockerl.design.tokens.Space
import com.dizyx.nockerl.design.tokens.nockerlMono

/** What a list of facts looks like. It is the same for all of its facts. */
@Immutable
internal class FactLook(
    val isCompact: Boolean,
    val layout: NockerlKeyValueLayout,
    val label: TextStyle,
    /** A label above its value is a small heading. Not in a card, where it is often the name of a field. */
    val heading: TextStyle?,
    val words: TextStyle,
    val code: TextStyle,
    /** How wide the labels are when they stand beside the values. */
    val column: Dp,
    /** Free at both sides. */
    val side: Dp,
    /** A narrower list has its labels above the values. */
    val narrow: Dp,
    /** One line of a value. */
    val line: Dp,
    /** The copy sign, and how large its button looks. */
    val sign: Dp,
    val button: Dp,
    /** Free behind the copy sign. In a card it stands in one line with the ones of the code boxes above and below. */
    val end: Dp,
    /** So much lower a label begins than the value beside it. Then the letters of both stand on one line. */
    val besideWords: Dp,
    val besideCode: Dp,
    val besideBox: Dp,
)

/** @param labels all of them. In a card they are only as wide as the widest one. */
@Composable
internal fun rememberFactLook(
    isCompact: Boolean,
    layout: NockerlKeyValueLayout,
    labels: List<String>,
): FactLook {
    val type = MaterialTheme.typography
    val measurer = rememberTextMeasurer(cacheSize = 1)
    val density = LocalDensity.current
    return remember(isCompact, layout, labels, type, measurer, density) {
        val line = if (isCompact) 18.sp else 20.sp
        val weight = if (isCompact) FontWeight.Light else NockerlLabelWeight
        val label = type.bodySmall.copy(fontWeight = weight, lineHeight = line).withFullLines()
        val words = (if (isCompact) type.bodySmall else type.bodyMedium).copy(lineHeight = line).withFullLines()
        val code = type.bodySmall.copy(lineHeight = line).nockerlMono()
        with(density) {
            // What stands beside letters of 12 grows with them when somebody has set a larger font.
            val grown = 12.sp.toDp() / 12.dp

            fun letter(style: TextStyle): TextLayoutResult = measurer.measure("x", style)

            fun feet(style: TextStyle): Dp = letter(style).firstBaseline.toDp()

            fun widest(most: Dp): Dp {
                val shown = labels.map { AnnotatedString(it).asShown() }
                // Only the text knows how wide the sign for a letter is that nobody sees.
                if (shown.any { it.said() != it.text }) return most
                val widths = shown.map { measurer.measure(it.breakingBetweenWords(), label).size.width }
                return minOf(most, (widths.maxOrNull() ?: 0).toDp())
            }
            val sign = (if (isCompact) 14.dp else 16.dp) * grown
            val button = (if (isCompact) 24.dp else 28.dp) * grown
            FactLook(
                isCompact = isCompact,
                layout = layout,
                label = label,
                heading = label.copy(fontSize = 10.sp).takeUnless { isCompact },
                words = words,
                code = code,
                column = if (isCompact) widest(most = 96.dp * grown) else 112.dp * grown,
                side = if (isCompact) 0.dp else Space.space4,
                narrow = 360.dp * grown,
                line = letter(words).size.height.toDp(),
                sign = sign,
                button = button,
                // In the bar of a code box, a sign of 16 stands 12 in front of the edge. This one has the same middle.
                end = if (isCompact) EDGE + Space.space3 + (16.dp * grown - sign) / 2 else Space.space4,
                besideWords = feet(words) - feet(label),
                besideCode = feet(code) - feet(label),
                // In a slim box without a name, the code begins 8 below the edge.
                besideBox = EDGE + Space.space2 + feet(type.bodySmall.nockerlMono()) - feet(label),
            )
        }
    }
}

/** The kinds of values, as far as their place is concerned. */
internal enum class FactValue { WORDS, CODE, BOX, OWN }

/** A value as a text, and a list with a comma between its texts and no brackets around them. */
internal fun textOf(value: Any?): String? =
    when (value) {
        null -> null
        is Iterable<*> -> value.joinToString { textOf(it).toString() }
        is Array<*> -> value.joinToString { textOf(it).toString() }
        else -> value.toString()
    }

/**
 * One fact: the label, its value, and the copy sign.
 *
 * @param value the value of the [item] as a text.
 * @param isNearBox whether this value or the one above it stands in a code box. A box needs more room.
 */
@Composable
internal fun Fact(
    item: NockerlKeyValueItem,
    value: String?,
    look: FactLook,
    maxLines: Int,
    isFirst: Boolean,
    isNearBox: Boolean,
) {
    val colors = LocalNockerlColors.current
    val kind =
        when {
            item.content != null -> FactValue.OWN
            value != null && '\n' in value -> FactValue.BOX
            item.mono && !value.isNullOrEmpty() -> FactValue.CODE
            else -> FactValue.WORDS
        }
    val line = if (look.isCompact || isFirst) Modifier else Modifier.line(colors.cardHairline, atTop = true)
    val layout = remember(look, kind, isFirst, isNearBox) { FactLayout(look, kind, isFirst, isNearBox) }
    Layout(
        contents =
            listOf(
                { FactLabel(item.label, look, layout.label) },
                // In front of the value, because a screen reader comes to it before "Show all".
                { FactCopy(item, value, kind, look) },
                { FactContent(item, value, kind, look, maxLines) },
            ),
        // A screen reader says the label and the value together, then the buttons, and then the next fact.
        modifier = Modifier.fillMaxWidth().semantics(mergeDescendants = true) { isTraversalGroup = true }.then(line),
        measurePolicy = layout,
    )
}

private class FactLayout(
    private val look: FactLook,
    private val kind: FactValue,
    private val isFirst: Boolean,
    private val isNearBox: Boolean,
) : ArrangedLayout() {
    private var isStacked = false

    /** The label with its two looks. Only here somebody knows which one it needs, before it says how large it is. */
    val label: ArrangedLayout =
        object : ArrangedLayout() {
            override fun Density.arrange(
                parts: List<List<Part>>,
                width: Int,
            ): IntSize {
                val (words, heading) = parts.map { it.firstOrNull() }
                val shown = heading?.takeIf { isStacked } ?: words ?: return IntSize.Zero
                shown.fit(width).at(0, 0)
                return IntSize(shown.width, shown.height)
            }
        }

    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize {
        val (label, copy, value) = parts.map { it.firstOrNull() }
        if (label == null || value == null) return IntSize.Zero
        isStacked =
            when (look.layout) {
                NockerlKeyValueLayout.AUTO -> width < look.narrow.roundToPx()
                NockerlKeyValueLayout.ALIGNED -> false
                NockerlKeyValueLayout.STACKED -> true
            }
        val side = look.side.roundToPx()
        val inner = width.without(2 * side)
        val column = look.column.roundToPx()
        val left = if (isStacked) 0 else column + Space.space4.roundToPx()
        val end = look.end.roundToPx()
        val right = if (copy == null) 0 else copy.fit(inner).width + Space.space2.roundToPx() + end - side
        label.fit(if (isStacked) inner else column)
        value.fit(inner.without(left + right))

        val top = above().roundToPx()
        val lower = if (isStacked) 0 else lower(label, value)
        val labelAt = top + maxOf(0, lower)
        val below = label.height + (if (kind == FactValue.BOX) Space.space1 else Space.space05).roundToPx()
        val valueAt = top + if (isStacked) below else maxOf(0, -lower)
        val wished = maxOf(if (isStacked) label.width else 0, left + value.width + right)
        val all = if (width == Constraints.Infinity) 2 * side + wished else width
        label.at(side, labelAt)
        value.at(side + left, valueAt)
        copy?.at(all - end - copy.width, valueAt + (look.line.roundToPx() - copy.height) / 2)
        val bottom =
            if (kind == FactValue.OWN && !isStacked) {
                // Nobody knows beforehand where its letters stand. So they only move the label, and not what is below.
                top + maxOf(label.height, value.height)
            } else {
                maxOf(labelAt + label.height, valueAt + value.height)
            }
        return IntSize(all, bottom + (if (look.isCompact) 0.dp else Space.space3).roundToPx())
    }

    private fun above(): Dp =
        when {
            !look.isCompact -> Space.space3 + if (isFirst) 0.dp else EDGE
            isFirst -> 0.dp
            isStacked || isNearBox -> Space.space2
            else -> Space.space1
        }

    /** How much lower the label begins than the value. Beside something without letters it goes to the middle. */
    private fun Density.lower(
        label: Part,
        value: Part,
    ): Int =
        when (kind) {
            FactValue.WORDS -> look.besideWords.roundToPx()
            FactValue.CODE -> look.besideCode.roundToPx()
            FactValue.BOX -> look.besideBox.roundToPx()
            FactValue.OWN -> value.feet?.let { it - (label.feet ?: it) } ?: ((value.height - label.height) / 2)
        }
}

/** A screen reader says the normal word, also when it is shown in capitals. */
@Composable
private fun FactLabel(
    label: String,
    look: FactLook,
    layout: ArrangedLayout,
) {
    val said = remember(label) { AnnotatedString(label).asShown().said() }
    Layout(
        contents =
            listOf(
                { LabelWords(label, look.label) },
                { if (look.heading != null) LabelWords(label.uppercase(), look.heading) },
            ),
        modifier = Modifier.clearAndSetSemantics { text = AnnotatedString(said) },
        measurePolicy = layout,
    )
}

/** A name like `run_in_background` or `newString` breaks between its words. Nobody hears it here, see [FactLabel]. */
@Composable
private fun LabelWords(
    label: String,
    style: TextStyle,
) {
    val shown = remember(label) { AnnotatedString(label).asShown().breakingBetweenWords() }
    Text(
        text = shown,
        modifier = Modifier.clearAndSetSemantics {},
        style = style,
        color = LocalNockerlColors.current.onCardMuted,
        inlineContent = labelsIn(shown),
    )
}

internal fun AnnotatedString.breakingBetweenWords(): AnnotatedString {
    val places = BETWEEN_WORDS.findAll(text).map { it.range.first }
    return buildAnnotatedString {
        var from = 0
        // A label can also begin or end with one of these signs, and there is nothing to break.
        for (place in places - setOf(0, this@breakingBetweenWords.length)) {
            append(this@breakingBetweenWords.subSequence(from, place))
            append(MAY_BREAK)
            from = place
        }
        append(this@breakingBetweenWords.subSequence(from, this@breakingBetweenWords.length))
    }
}

private val BETWEEN_WORDS = Regex("""(?<=[/\\_.-])|(?<=[a-z\d])(?=[A-Z])""")

/** A space without a width. A line can end there. */
private const val MAY_BREAK = '\u200B'

@Composable
private fun FactContent(
    item: NockerlKeyValueItem,
    value: String?,
    kind: FactValue,
    look: FactLook,
    maxLines: Int,
) {
    val colors = LocalNockerlColors.current
    val style = if (item.mono) look.code else look.words
    when {
        item.content != null ->
            CompositionLocalProvider(LocalTextStyle provides style, LocalContentColor provides colors.onCard) {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(Space.space2),
                    verticalAlignment = Alignment.CenterVertically,
                ) { item.content.invoke() }
            }

        value.isNullOrEmpty() ->
            Text(if (value == null) "Not set" else "Empty", style = look.words, color = colors.onCardMuted)

        kind == FactValue.BOX ->
            CompositionLocalProvider(LocalOthersAreNear provides true) {
                NockerlCodeBlock(
                    code = value,
                    wrap = true,
                    maxLines = maxLines,
                    copyText = item.copyText,
                    size = NockerlCodeBlockSize.SLIM,
                )
            }

        else ->
            // The copy signs of the facts around it are so near that words to mark would take their finger.
            CompositionLocalProvider(LocalCanBeMarked provides false) {
                CutText(
                    text = remember(value) { AnnotatedString(value).asShown() },
                    lines = maxLines,
                    about = item.label,
                    style = style,
                    color = colors.onCard,
                )
            }
    }
}

/**
 * On a surface of its own, everything in the letters for code can be copied, and every long text. In a card that is
 * only so when somebody asks for it. A code box has a button of its own.
 */
@Composable
private fun FactCopy(
    item: NockerlKeyValueItem,
    value: String?,
    kind: FactValue,
    look: FactLook,
) {
    if (kind == FactValue.BOX || kind != FactValue.OWN && value.isNullOrEmpty()) return
    val own = value?.takeIf { !look.isCompact && (kind == FactValue.CODE || it.length > LONG) }
    val text = item.copyText ?: own ?: return
    CompositionLocalProvider(LocalOthersAreNear provides true) {
        CopySign(
            text = { text },
            name = "Copy ${item.label}",
            color = LocalNockerlColors.current.onCardMuted,
            sign = look.sign,
            size = look.button,
        )
    }
}

/** From here on, somebody may want to copy a text. */
private const val LONG = 80
