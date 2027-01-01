package com.dizyx.nockerl.design.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.Radius
import com.dizyx.nockerl.design.tokens.Space

/**
 * The newest pictures, one below the other, each with what it belongs to and when it was. They share the height of the card.
 *
 * @param picture loads one. It is only asked for the ones that have room.
 * @param canOpen whether one leads somewhere, by its id.
 */
@Composable
internal fun WidgetPictures(
    body: NockerlWidgetBody.Pictures,
    picture: (@Composable (src: String) -> Unit)?,
    onOpen: ((id: String) -> Unit)?,
    canOpen: (id: String) -> Boolean,
) {
    val there = remember { RowsThere() }
    val isLarge = LocalWidgetIsLarge.current
    CardRows(
        ids = body.pictures.map { it.id },
        more = body.more,
        above = PICTURE_AROUND,
        look = RowsLook.Grows(List(body.pictures.size) { Dp.Infinity }, beyond = PICTURE_AROUND),
        there = there,
    ) { i, place ->
        val its = body.pictures[i]
        val opens = onOpen?.takeIf { canOpen(its.id) }?.let { open -> { open(its.id) } }
        OnePicture(its, opens, isLarge, place) { if (isLarge || there.hasRoom(i)) picture?.invoke(its.src) }
    }
}

@Composable
private fun OnePicture(
    its: NockerlWidgetBody.Pictures.Picture,
    onOpen: (() -> Unit)?,
    isLarge: Boolean,
    modifier: Modifier,
    picture: @Composable () -> Unit,
) {
    val touches = remember { MutableInteractionSource() }
    val isPressed by touches.collectIsPressedAsState()
    val isReached by touches.collectIsFocusedAsState()
    val rowKey = "${its.of}, ${its.at}"
    val said = listOf(its.of, its.at).filter { it.isNotEmpty() }.joinToString()
    val button =
        if (onOpen == null) {
            Modifier
        } else {
            Modifier.clickable(touches, indication = null, role = Role.Button, onClick = onOpen)
        }
    val colors = LocalNockerlColors.current
    val shape = RoundedCornerShape(Radius.small)
    // The thin edge belongs to a picture in both themes, whatever is in it.
    val edge =
        if (isReached) {
            Modifier.border(Space.space05, colors.accentPrimary, shape)
        } else {
            Modifier.border(1.dp, colors.onCard.copy(alpha = EDGE_INK), shape)
        }
    Layout(
        contents =
            listOf(
                {
                    Box(
                        modifier =
                            Modifier
                                .glideDrawn("picture", row = rowKey, slot = "${its.id}:pic")
                                .alpha(if (isPressed) PRESSED else 1f)
                                .clip(shape)
                                .background(colors.onCard.copy(alpha = GROUND_INK))
                                .then(edge),
                        propagateMinConstraints = true,
                    ) { picture() }
                },
                {
                    Row(horizontalArrangement = Arrangement.spacedBy(Space.space2)) {
                        val style = cardSmall().copy(fontWeight = FontWeight.Light)
                        val ink = colors.onCardMuted
                        Text(
                            its.of,
                            Modifier
                                .weight(1f)
                                .glideWord(
                                    "word ${its.of}",
                                    row = rowKey,
                                    slot = "${its.id}:of",
                                    fontSize = style.fontSize,
                                    cut = true,
                                ),
                            ink,
                            overflow = TextOverflow.Ellipsis,
                            maxLines = 1,
                            style = style,
                        )
                        Text(
                            its.at,
                            Modifier.glideWord(
                                "word ${its.at}",
                                row = rowKey,
                                slot = "${its.id}:at",
                                fontSize = style.fontSize,
                            ),
                            color = ink,
                            softWrap = false,
                            maxLines = 1,
                            style = style,
                        )
                    }
                },
            ),
        modifier = modifier.then(button).clearAndSetSemantics { contentDescription = said },
        measurePolicy = remember(isLarge) { PictureLayout(isLarge) },
    )
}

/** The picture has all of the height that its words leave, or a 16:10 frame in a large card. */
private class PictureLayout(
    private val isLarge: Boolean,
) : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize = arrangeIn(parts, width, 0..Constraints.Infinity)

    override fun Density.arrangeIn(
        parts: List<List<Part>>,
        width: Int,
        high: IntRange,
    ): IntSize {
        val (picture, words) = parts.map { it.single() }
        val (around, between) = PICTURE_AROUND.roundToPx() to Space.space1.roundToPx()
        val wide = if (width == Constraints.Infinity) maxOf(words.wanted, WIDE.roundToPx()) else width
        words.across(wide)
        val besides = 2 * around + between + words.height
        val picWanted = if (isLarge) (wide * 10f / 16f).toInt() else LEAST.roundToPx()
        val all = (besides + picWanted).coerceIn(high)
        picture.fill(IntSize(wide, all.without(besides))).at(0, around)
        words.at(0, all - around - words.height)
        return IntSize(wide, all)
    }
}

/** Free above a picture and below its words. Both belong to it for a finger. */
private val PICTURE_AROUND = 5.dp

/** So high is each of several pictures at least. */
private val LEAST = 56.dp

/** So wide would one like to be. */
private val WIDE = 160.dp

/** So much of the ink of the card is on the ground of a picture, and on its edge. */
private const val GROUND_INK = 0.06f
private const val EDGE_INK = 0.1f

/** How much of a picture is there under a finger. */
private const val PRESSED = 0.85f
