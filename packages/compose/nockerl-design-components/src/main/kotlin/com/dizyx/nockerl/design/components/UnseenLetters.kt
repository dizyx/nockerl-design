package com.dizyx.nockerl.design.components

import android.icu.lang.UCharacter
import android.icu.lang.UProperty
import android.os.Build
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.InlineTextContent
import androidx.compose.foundation.text.appendInlineContent
import androidx.compose.foundation.text.selection.DisableSelection
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.text
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.Placeholder
import androidx.compose.ui.text.PlaceholderVerticalAlign
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.Radius
import com.dizyx.nockerl.design.tokens.nockerlMono
import com.dizyx.nockerl.design.tokens.softInk

/*
 * Letters that nobody sees. A text can have some that take no room, or that turn around the direction of
 * what follows. Then somebody reads something else than what he allows. So wherever a card shows what a
 * tool was given, each of them has a small amber label with its number in its place: "U+202E".
 *
 * The letter itself is still in the text, so that a selection copies it. Below its label it has no effect:
 * Android takes it for a picture when it looks for the direction of the text.
 */

/** With its styles, when it has some. */
internal fun CharSequence.annotated(): AnnotatedString = this as? AnnotatedString ?: AnnotatedString(toString())

/** The text with labels. `Text` gets what they look like from [labelsIn]. */
internal fun AnnotatedString.withLabels(): AnnotatedString {
    val unseen = text.unseen()
    if (unseen.isEmpty()) return this
    return buildAnnotatedString {
        var from = 0
        for (range in unseen) {
            append(this@withLabels.subSequence(from, range.first))
            val letters = text.substring(range)
            pushStringAnnotation(SAID, saidFor(letters))
            appendInlineContent(id = "${labelOf(letters).length}", alternateText = letters)
            pop()
            from = range.last + 1
        }
        append(this@withLabels.subSequence(from, text.length))
    }
}

/**
 * What the labels in a [text] look like, for `Text`.
 *
 * @param size how large the letters around them are. The labels don't change with it.
 * @param ground lies below them, where the words are on a color. Amber could not be read on two others.
 */
@Composable
internal fun labelsIn(
    text: AnnotatedString,
    size: TextUnit = CODE,
    ground: Color = Color.Transparent,
): Map<String, InlineTextContent> {
    val lengths =
        remember(text) {
            text.labels().map { labelOf(text.text.substring(it.start, it.end)).length }.distinct()
        }
    return lengths.associate { "$it" to label(letters = it, size, ground) }
}

private fun AnnotatedString.labels(): List<AnnotatedString.Range<String>> = getStringAnnotations(SAID, 0, length)

/** What a screen reader says for a text with labels. */
internal fun AnnotatedString.said(): String =
    buildString {
        var from = 0
        for (label in labels()) {
            append(this@said.text, from, label.start).append(' ').append(label.item).append(' ')
            from = label.end
        }
        append(this@said.text, from, this@said.length)
    }

/** Lets a screen reader say what stands on the labels of a [text]. */
internal fun Modifier.sayingLabels(text: AnnotatedString): Modifier =
    if (text.labels().isEmpty()) this else clearAndSetSemantics { this.text = AnnotatedString(text.said()) }

/** It has the room of so many [letters] of a code. Its own are smaller, so there is some free beside them. */
@Composable
private fun label(
    letters: Int,
    size: TextUnit,
    ground: Color,
): InlineTextContent {
    val colors = LocalNockerlColors.current
    val amber = colors.statusWarning
    val small =
        MaterialTheme.typography.bodySmall
            .nockerlMono()
            .copy(fontSize = 10.sp, lineHeight = 12.sp)
    val code = CODE.value / size.value
    val room = Placeholder((letters * LETTER * code).em, code.em, PlaceholderVerticalAlign.TextCenter)
    return InlineTextContent(room) { unseen ->
        Box(
            modifier =
                Modifier
                    .fillMaxSize()
                    .padding(horizontal = 1.dp)
                    .background(amber.copy(alpha = WASH).compositeOver(ground), RoundedCornerShape(Radius.track))
                    .clearAndSetSemantics {},
            contentAlignment = Alignment.Center,
        ) {
            // A selection takes the letter below it, and not the words on the label.
            DisableSelection {
                Text(text = labelOf(unseen), style = small, color = colors.softInk(amber), softWrap = false)
            }
        }
    }
}

/** What stands on a label. Several [letters] in a row have one, so that a hidden text does not fill the card. */
internal fun labelOf(letters: String): String {
    val more = letters.codePointCount(0, letters.length) - 1
    return if (more == 0) numberOf(letters) else "${numberOf(letters)} +$more"
}

private fun saidFor(letters: String): String {
    val count = letters.codePointCount(0, letters.length)
    val first = numberOf(letters)
    return if (count == 1) "invisible character $first" else "$count invisible characters, the first is $first"
}

/** The number of the first letter, as Unicode writes it: "U+202E". */
private fun numberOf(letters: String): String {
    val number = letters.codePointAt(0).toString(radix = 16).uppercase()
    return "U+" + number.padStart(4, '0')
}

/** Where letters are that nobody sees. Several in a row are one range. */
private fun String.unseen(): List<IntRange> {
    if (none(Char::mayBeUnseen)) return emptyList()
    val found = mutableListOf<IntRange>()
    var index = 0
    while (index < length) {
        val end = endOfUnseen(index)
        if (end > index) found += index..<end
        index = if (end > index) end else endOfSeen(index)
    }
    return found
}

/** Where the letters that nobody sees end, when some begin at [start]. */
internal fun String.endOfUnseen(start: Int): Int {
    var end = start
    while (end < length && this[end].mayBeUnseen() && isUnseen(end)) end += Character.charCount(codePointAt(end))
    return end
}

/** Most texts have none of these, and then nobody has to look more closely. */
internal fun Char.mayBeUnseen(): Boolean =
    when {
        this in ' '..'~' || this == '\n' || this == '\t' -> false
        code < 0xA0 || code == 0xAD -> true
        else -> code >= 0x300
    }

/** What controls or formats a text, what separates lines or paragraphs, and what Unicode says not to show. */
private fun String.isUnseen(index: Int): Boolean {
    val letter = codePointAt(index)
    return when (Character.getType(letter).toByte()) {
        // Everybody sees a tab and a line break.
        Character.CONTROL -> this[index] !in "\t\n" && !startsWith("\r\n", index)

        Character.FORMAT, Character.LINE_SEPARATOR, Character.PARAGRAPH_SEPARATOR -> true

        else -> UCharacter.hasBinaryProperty(letter, UProperty.DEFAULT_IGNORABLE_CODE_POINT)
    }
}

/**
 * Where a letter ends that can be seen. An emoji can have some inside that nobody sees by themselves:
 * they choose its look, and hold a family together. They belong to it and need no label.
 */
internal fun String.endOfSeen(start: Int): Int {
    val letter = codePointAt(start)
    val end = start + Character.charCount(letter)
    val region = if (letter == BLACK_FLAG) REGIONS.find { startsWith(it, end) } else null
    return when {
        region != null -> end + region.length
        this[start] in "0123456789#*" && startsWith(KEY, end) -> end + KEY.length
        isPicture(letter) -> endOfPicture(end)
        else -> end
    }
}

private fun String.endOfPicture(afterFirst: Int): Int {
    var end = afterLook(afterFirst)
    while (startsWith(JOINER, end) && end + 1 < length && isPicture(codePointAt(end + 1))) {
        end = afterLook(end + 1 + Character.charCount(codePointAt(end + 1)))
    }
    return end
}

/** An emoji can say that it wants to be a plain sign, or in color. */
private fun String.afterLook(index: Int): Int =
    if (startsWith("\uFE0E", index) || startsWith("\uFE0F", index)) index + 1 else index

/** Whether it is an emoji, or a color of skin behind one. */
private fun isPicture(letter: Int): Boolean =
    when {
        letter < FIRST_PICTURE -> false

        letter in SkinTones -> true

        Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q ->
            UCharacter.hasBinaryProperty(letter, UProperty.EXTENDED_PICTOGRAPHIC)

        else -> Character.getType(letter).toByte() == Character.OTHER_SYMBOL
    }

internal val SkinTones = 0x1F3FB..0x1F3FF

/** The copyright sign. */
private const val FIRST_PICTURE = 0xA9

private const val SAID = "said"

/** How large the letters of a code are, and how wide each of them is for that. */
private val CODE = 12.sp
private const val LETTER = 0.612f

private const val WASH = 0.14f

/** Makes one emoji out of two. */
private const val JOINER = "\u200D"

/** Makes a key of a phone out of a digit. */
private const val KEY = "\uFE0F\u20E3"

/** The flags of England, Scotland and Wales are a black one, and behind it a name that nobody sees. */
private const val BLACK_FLAG = 0x1F3F4
private val REGIONS =
    listOf("gbeng", "gbsct", "gbwls").map { name ->
        buildString {
            for (letter in name) appendCodePoint(0xE0000 + letter.code)
            appendCodePoint(0xE007F)
        }
    }
