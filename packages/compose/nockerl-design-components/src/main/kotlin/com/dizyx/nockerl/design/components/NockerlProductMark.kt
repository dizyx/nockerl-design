package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

/** Nockerl and its products. Each of them has a sign of its own. */
enum class NockerlProduct {
    /** Nockerl itself: the peaks on their line, here in a square like the other signs. */
    NOCKERL,

    /** Nockerl Voice: a microphone. */
    VOICE,

    /** Nockerl Security: a padlock. */
    SECURITY,

    /** Nockerl CtxMS: a document. */
    CTXMS,

    /** Nockerl Design: a palette. */
    DESIGN,
    ;

    /** Its whole name, like "Nockerl Voice". */
    val fullName: String
        get() = drawing.name

    internal val drawing: MarkDrawing
        get() =
            when (this) {
                NOCKERL -> MarkDrawings.nockerl
                VOICE -> MarkDrawings.voice
                SECURITY -> MarkDrawings.security
                CTXMS -> MarkDrawings.ctxms
                DESIGN -> MarkDrawings.design
            }

    /** What stands behind "Nockerl" in its name, like "Voice". Nockerl itself has nothing there. */
    internal val word: String
        get() = fullName.removePrefix("Nockerl").trim()
}

/** The product with this word in its name, or `null` when the word is none of ours. */
internal fun nockerlProductOf(word: String?): NockerlProduct? =
    NockerlProduct.entries.firstOrNull { it != NockerlProduct.NOCKERL && it.word.equals(word, ignoreCase = true) }

/**
 * The **sign of a product**: a drawing in one ink, with one cyan line around it.
 *
 * It follows the theme of the app, as [NockerlLogo] does. In front of the product's name
 * [NockerlLockup] shows it by itself.
 *
 * @param product whose sign it is.
 * @param modifier outer modifier.
 * @param size the edge of the square that it fills.
 * @param tone force the colors for a dark or a light surface, or `null` (default) to
 *   follow the theme.
 * @param contentDescription the a11y name, by default the whole name of the product, or
 *   `null` when a word beside it already names it (then the sign is decoration).
 */
@Composable
fun NockerlProductMark(
    product: NockerlProduct,
    modifier: Modifier = Modifier,
    size: Dp = 24.dp,
    tone: NockerlLogoTone? = null,
    contentDescription: String? = product.fullName,
) {
    Mark(
        drawing = product.drawing,
        height = size,
        tone = tone,
        contentDescription = contentDescription,
        modifier = modifier,
    )
}

/**
 * What stands in front of "Nockerl" and a [word]: the sign of the product with that word in
 * its name, and the peaks for any other word or none.
 *
 * @param named whether a screen reader gets its name. It should when there is no text beside it.
 */
@Composable
internal fun LeadingMark(
    word: String?,
    size: Dp,
    named: Boolean,
    tone: NockerlLogoTone? = null,
) {
    val drawing = nockerlProductOf(word)?.drawing ?: MarkDrawings.logo
    Mark(
        drawing = drawing,
        height = size,
        tone = tone,
        contentDescription = drawing.name.takeIf { named },
    )
}
