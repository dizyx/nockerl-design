package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Composable
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.graphics.isSpecified
import androidx.compose.ui.graphics.painter.Painter
import androidx.compose.ui.graphics.vector.rememberVectorPainter
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.onPlaced
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.LinkAnnotation
import androidx.compose.ui.text.LinkInteractionListener
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.text.TextLinkStyles
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextGeometricTransform
import androidx.compose.ui.text.withLink
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import com.dizyx.nockerl.design.tokens.NockerlColors
import com.dizyx.nockerl.design.tokens.NockerlMono
import com.dizyx.nockerl.design.tokens.Radius

/**
 * Writes the **name of a file** into a text, like a reply in a chat. A tap on it opens the file. It has the letters of
 * code on their small ground, is as cyan as every link, and the sign of its language stands in front.
 *
 * It looks like that in a [NockerlProseText]. [nockerlFileName] says which words of a text are the name of a file.
 *
 * The name stands in quotes that nobody sees. They have the room for the sign, and hold that to the first letter of the
 * name. Whoever copies the text gets them too, and in a terminal the path still works.
 *
 * @param file its path, and the lines behind it.
 * @param onOpen called with a tap, or with the Enter key. `from` is the place of the name, so that a [NockerlFileViewer]
 *   can grow out of it.
 */
fun AnnotatedString.Builder.appendNockerlFileLink(
    file: NockerlFileName,
    onOpen: (from: NockerlPlace) -> Unit,
) {
    withLink(LinkAnnotation.Clickable(tag = file.path, linkInteractionListener = OpensFile(file, onOpen))) {
        withStyle(quote(BEFORE_SIGN + SIGN + BEHIND_SIGN)) { append('"') }
        append(file.path)
        if (file.line != null) append(":${file.line}")
        if (file.line != null && file.lastLine != null) append("-${file.lastLine}")
        withStyle(quote(BEHIND_NAME)) { append('"') }
    }
}

/** A quote that nobody sees. It is so [wide], for letters of 1. */
private fun quote(wide: Float) =
    SpanStyle(color = Color.Transparent, textGeometricTransform = TextGeometricTransform(scaleX = wide / MONO_LETTER))

/** What a tap on the name does. A text knows from it that these words are the name of a file. */
internal class OpensFile(
    val file: NockerlFileName,
    private val onOpen: (NockerlPlace) -> Unit,
) : LinkInteractionListener {
    /** The text that shows the name says where that stands. */
    val place = NockerlPlace()

    override fun onClick(link: LinkAnnotation) = onOpen(place)

    override fun equals(other: Any?) = other is OpensFile && other.file == file && other.onOpen === onOpen

    override fun hashCode() = 31 * file.hashCode() + onOpen.hashCode()
}

/**
 * The names of files in a [text], with their signs. They only have something to do when there is one.
 *
 * @param layout what the text looks like in this moment.
 */
@Composable
internal fun rememberFilesInText(
    text: AnnotatedString,
    look: CodeLook,
    layout: () -> TextLayoutResult?,
): FilesInText {
    val names = remember(text) { text.files() }
    val signs = names.map { rememberVectorPainter(fileSign(it.item.file.path)) }
    val screen = remember { TextOnScreen(layout) }
    // From now on, these names stand here.
    SideEffect { for ((opens, start, end) in names) opens.place.stands = NameInText(screen, look, start, end) }
    return FilesInText(names, signs, screen, look)
}

private fun AnnotatedString.files(): List<AnnotatedString.Range<OpensFile>> =
    getLinkAnnotations(0, length).mapNotNull { (link, start, end) ->
        (link.linkInteractionListener as? OpensFile)?.let { AnnotatedString.Range(it, start, end) }
    }

/** The ink of a name: so much cyan is in the one of the words. */
private fun NockerlColors.ofName(part: Float): Color = accentPrimary.copy(alpha = part).compositeOver(onCard)

/** Where a text is on the screen, and where its letters are in it. */
internal class TextOnScreen(
    val layout: () -> TextLayoutResult?,
) {
    var coordinates: LayoutCoordinates? = null
}

/** Where a name stands in its text. When it breaks, the widest of its pieces counts. */
private class NameInText(
    private val screen: TextOnScreen,
    private val look: CodeLook,
    private val start: Int,
    private val end: Int,
) : StandsSomewhere {
    override fun coordinates() = screen.coordinates?.takeIf { it.isAttached }

    override fun piece(): Rect {
        // While somebody still writes the text, there is more and more of it behind the name.
        val text = screen.layout()?.takeIf { end <= it.layoutInput.text.length } ?: return Rect.Zero
        return text.boxes(start, end, look, hasRoom = true).maxByOrNull { it.width } ?: Rect.Zero
    }
}

internal class FilesInText(
    private val names: List<AnnotatedString.Range<OpensFile>>,
    private val signs: List<Painter>,
    private val screen: TextOnScreen,
    private val look: CodeLook,
) {
    /** For the text that they stand in. */
    val modifier: Modifier = if (names.isEmpty()) Modifier else Modifier.onPlaced { screen.coordinates = it }

    /** The same words, with the letters of code for the names. */
    fun written(
        words: AnnotatedString,
        colors: NockerlColors,
    ): AnnotatedString {
        if (names.isEmpty()) return words
        val letters =
            SpanStyle(
                color = colors.ofName(INK),
                fontFamily = NockerlMono,
                fontWeight = FontWeight.Normal,
                fontSize = look.code.em,
            )
        val touched = SpanStyle(color = colors.ofName(INK_TOUCHED))
        // Nobody sees this ground. It only says that the keyboard is here.
        val reached = SpanStyle(background = Color.Transparent)
        val styles = TextLinkStyles(letters, focusedStyle = reached, hoveredStyle = touched, pressedStyle = touched)
        return words.mapAnnotations { part ->
            val link = part.item as? LinkAnnotation.Clickable
            if (link?.linkInteractionListener !is OpensFile) return@mapAnnotations part
            val same = LinkAnnotation.Clickable(link.tag, styles, link.linkInteractionListener)
            AnnotatedString.Range(same, part.start, part.end)
        }
    }

    /** Draws the grounds of the names, and their signs. */
    fun DrawScope.draw(colors: NockerlColors) {
        val text = screen.layout() ?: return
        names.forEachIndexed { i, name ->
            // Only the letters know whether a finger is on them, or the keyboard.
            val spans = text.layoutInput.text.spanStyles
            val (now) = spans.findLast { it.start == name.start && it.end == name.end } ?: return@forEachIndexed
            val isTouched = now.color == colors.ofName(INK_TOUCHED)
            for (box in text.boxes(name.start, name.end, look, hasRoom = true)) {
                val ground = now.color.copy(alpha = if (isTouched) GROUND_TOUCHED else GROUND)
                drawRoundRect(ground, box.topLeft, box.size, CornerRadius(Radius.track.toPx()))
                if (now.background.isSpecified) drawRing(box, colors.accentPrimary)
            }
            val em = text.letters * look.code
            val size = SIGN * em
            val left = text.getBoundingBox(name.start).left + BEFORE_SIGN * em
            val feet = text.getLineBaseline(text.getLineForOffset(name.start)) + BELOW_FEET * em
            translate(left, feet - size) {
                with(signs[i]) { draw(Size(size, size), colorFilter = ColorFilter.tint(now.color)) }
            }
        }
    }
}

private fun DrawScope.drawRing(
    box: Rect,
    color: Color,
) {
    val (thick, away) = 2.dp.toPx() to 3.dp.toPx()
    val around = box.inflate(away)
    val round = CornerRadius(Radius.track.toPx() + away)
    drawRoundRect(color, around.topLeft, around.size, round, style = Stroke(thick))
}

/** How much cyan is in the ink of a name, and in the one that a finger is on. */
private const val INK = 0.85f
private const val INK_TOUCHED = 0.65f

/** How much of the ink is in the ground behind it. */
private const val GROUND = 0.1f
private const val GROUND_TOUCHED = 0.16f

/** From the edge of the ground to the sign, and on to the name and to the other edge. All of it for letters of 1. */
private const val BEFORE_SIGN = 0.45f
private const val SIGN = 1.163f
private const val BEHIND_SIGN = 0.5f
private const val BEHIND_NAME = 0.5f

/** So far the sign goes below the feet of the letters. */
private const val BELOW_FEET = 0.2f

/** How wide every letter of Space Mono is, for letters of 1. */
private const val MONO_LETTER = 0.612f
