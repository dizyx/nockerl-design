package com.dizyx.nockerl.design.components

import androidx.compose.foundation.LocalIndication
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextIndent
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlBorder
import com.dizyx.nockerl.design.tokens.NockerlColors
import com.dizyx.nockerl.design.tokens.NockerlControlShape
import com.dizyx.nockerl.design.tokens.NockerlLabelWeight

/**
 * What a [tile][NockerlRadioVariant.TILE] of a [NockerlRadioGroup] says about its option, besides the name and the
 * description.
 *
 * @property icon a sign before the name.
 * @property used how much of something is gone, from 0 to 1, as a line below the name. It is yellow from 0.85 on, and red
 *   when nothing is left.
 * @property note a second, gray line below the description. Where there is room, it stands beside it.
 * @property noteIcon a small sign before the [note], like the one for "Try again".
 * @property state something runs there, or something is not right.
 * @property disabledBecause why nobody can choose this option. These words take the place of everything below the name.
 */
@Immutable
data class NockerlRadioTile(
    val icon: ImageVector? = null,
    val used: Float? = null,
    val note: String? = null,
    val noteIcon: ImageVector? = null,
    val state: NockerlRadioTileState = NockerlRadioTileState.READY,
    val disabledBecause: String? = null,
)

/** How the option of a [NockerlRadioTile] is doing. */
enum class NockerlRadioTileState {
    /** All is well, and nothing stands before the description. */
    READY,

    /** It takes a moment: a ring turns before the description. */
    BUSY,

    /** Something is not right: a yellow triangle stands before the description. */
    WARNING,
}

/** The tiles of a group, beside each other. */
@Composable
internal fun <T> RadioTiles(
    options: List<T>,
    modifier: Modifier,
    option: @Composable (one: T, noteBeside: Dp) -> Unit,
) {
    val wide = WIDE.grownWith(12.sp)
    val least = EDGES + LEAST_WORDS.grownWith(14.sp)
    // As wide as one of them is when all of them together are wide.
    val each = (wide - FAR * (options.size - 1)) / maxOf(options.size, 1)
    Layout(
        contents = listOf { for (one in options) option(one, each) },
        modifier = modifier.selectableGroup(),
        measurePolicy = remember(least, wide) { BesideEachOther(least, NEAR, FAR, wide) },
    )
}

/**
 * One tile. All of it is one button.
 *
 * @param noteBeside from this width on, the note stands beside the description, and not below it.
 */
@Composable
internal fun RadioTile(
    words: String,
    description: String?,
    tile: NockerlRadioTile,
    look: RadioLook,
    noteBeside: Dp,
    onSelect: () -> Unit,
) {
    val colors = LocalNockerlColors.current
    val source = remember { MutableInteractionSource() }
    val edge =
        when {
            look.isChosen -> colors.accentPrimary
            look.isInvalid -> colors.statusError
            else -> colors.chromeHairline
        }
    val why = tile.disabledBecause
    Column(
        modifier =
            Modifier
                // With a reason, one can read all of it. Only the name is gray.
                .alpha(if (look.isEnabled || why != null) 1f else PALE)
                .ringForKeys(source, corner = CORNER)
                .clip(NockerlControlShape)
                .background(colors.canvasAlt)
                .border(if (look.isChosen) NockerlBorder.widthFloating else 1.dp, edge, NockerlControlShape)
                .selectable(
                    selected = look.isChosen,
                    interactionSource = source,
                    indication = LocalIndication.current,
                    enabled = look.isEnabled,
                    role = Role.RadioButton,
                    onClick = onSelect,
                ).padding(start = SIDE, top = 12.dp, end = SIDE, bottom = 11.dp),
    ) {
        TileHead(words, tile.icon, look.isChosen, isOff = why != null)
        when {
            why != null -> TileReason(why)
            tile.used != null -> {
                UsedLine(tile.used)
                TileWords(description, tile, noteBeside, lightStyle(12.sp, 16.sp))
            }
            else -> {
                Spacer(modifier = Modifier.height(if (description != null || tile.note != null) 9.dp else 0.dp))
                TileWords(description, tile, noteBeside, lightStyle(14.sp, 20.sp))
            }
        }
    }
}

@Composable
private fun TileHead(
    words: String,
    icon: ImageVector?,
    isChosen: Boolean,
    isOff: Boolean,
) {
    val colors = LocalNockerlColors.current
    Row(
        horizontalArrangement = Arrangement.spacedBy(9.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (icon != null) {
            val ink = if (isChosen) colors.accentPrimary else colors.onChromeMuted
            Icon(icon, contentDescription = null, Modifier.size(18.dp.grownWith(16.sp)), tint = ink)
        }
        Text(
            text = words,
            style = lightStyle(16.sp, 20.sp).withFullLines(),
            fontWeight = if (isChosen) NockerlLabelWeight else FontWeight.Light,
            color =
                when {
                    isChosen -> colors.accentPrimary
                    isOff -> colors.onChromeMuted
                    else -> colors.onChrome
                },
        )
    }
}

/** How much is gone. The words below it say it, too, so a screen reader hears nothing of it. */
@Composable
private fun UsedLine(used: Float) {
    val colors = LocalNockerlColors.current
    Spacer(
        modifier =
            Modifier
                .padding(top = 9.dp, bottom = 8.dp)
                .fillMaxWidth()
                .height(4.dp)
                .fullUpTo(used, ground = colors.divider, ink = colors.ofUsed(used)),
    )
}

/** Cyan, then yellow when 15 percent are left, and red when nothing is. */
internal fun NockerlColors.ofUsed(part: Float): Color =
    when {
        part > 1f - HAIR -> statusError
        part > 0.85f - HAIR -> statusWarning
        else -> accentPrimary
    }

/** Why nobody can choose it. The words go on below their sign. */
@Composable
private fun TileReason(why: String) {
    val colors = LocalNockerlColors.current
    val style = lightStyle(12.sp, 16.sp).withFullLines()
    val sign = 14.dp.grownWith(12.sp)
    val indent = with(LocalDensity.current) { (sign + 6.dp).toSp() }
    Box(modifier = Modifier.padding(top = 7.dp)) {
        Box(modifier = Modifier.height(style.lineInDp()), contentAlignment = Alignment.Center) {
            Icon(TriangleSign, contentDescription = null, Modifier.size(sign), tint = colors.statusWarning)
        }
        Text(text = why, style = style.copy(textIndent = TextIndent(firstLine = indent)), color = colors.onChromeMuted)
    }
}

/** The description in [style], and the note in small gray letters. */
@Composable
private fun TileWords(
    description: String?,
    tile: NockerlRadioTile,
    noteBeside: Dp,
    style: TextStyle,
) {
    val colors = LocalNockerlColors.current
    val small = lightStyle(12.sp, 16.sp)
    val signs = tile.state != NockerlRadioTileState.READY
    // Letters of 14 and of 12 stand on the same line when the smaller ones are so much lower.
    val lower = if (style.fontSize > small.fontSize) 2.75.dp.grownWith(style.fontSize) else 0.dp
    Layout(
        contents =
            listOf(
                {
                    if (description != null) {
                        WithSign(
                            description,
                            style,
                            colors.onChrome,
                            7.dp,
                            if (signs) ({ StateSign(tile.state) }) else null,
                        )
                    }
                },
                {
                    val sign = tile.noteIcon?.let { icon -> @Composable { NoteSign(icon) } }
                    if (tile.note != null) WithSign(tile.note, small, colors.onChromeMuted, 6.dp, sign)
                },
            ),
        modifier = Modifier.fillMaxWidth(),
        measurePolicy = remember(noteBeside, lower) { TwoWords(noteBeside, lower) },
    )
}

@Composable
private fun StateSign(state: NockerlRadioTileState) {
    if (state == NockerlRadioTileState.BUSY) {
        RunningSign(14.dp.grownWith(14.sp))
    } else {
        val ink = LocalNockerlColors.current.statusWarning
        Icon(TriangleSign, contentDescription = null, Modifier.size(16.dp.grownWith(14.sp)), tint = ink)
    }
}

@Composable
private fun NoteSign(icon: ImageVector) =
    Icon(
        icon,
        contentDescription = null,
        Modifier.size(13.dp.grownWith(12.sp)),
        tint = LocalNockerlColors.current.onChromeMuted,
    )

/** Words with a sign in the middle of their first line. */
@Composable
private fun WithSign(
    words: String,
    style: TextStyle,
    ink: Color,
    gap: Dp,
    sign: (@Composable () -> Unit)?,
) = Row(horizontalArrangement = Arrangement.spacedBy(gap)) {
    val full = style.withFullLines()
    if (sign != null) {
        Box(modifier = Modifier.height(full.lineInDp()), contentAlignment = Alignment.Center) { sign() }
    }
    Text(text = words, style = full, color = ink, textAlign = TextAlign.Start)
}

/** The description and the note: below each other, or at both ends of one line when there is room. */
private class TwoWords(
    private val beside: Dp,
    private val lower: Dp,
) : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize {
        val (first, second) = parts.map { it.singleOrNull() }
        // The tile has an edge at both sides, and this is only what is inside of it.
        val isWide = width != Constraints.Infinity && width >= (beside - EDGES).toPx().toInt()
        if (first == null || second == null || !isWide) {
            first?.across(width)?.at(0, 0)
            second?.across(width)?.at(0, first?.height ?: 0)
            return IntSize(maxOf(first?.width ?: 0, second?.width ?: 0), (first?.height ?: 0) + (second?.height ?: 0))
        }
        // The description comes first: it takes what it wants, and at most two thirds.
        first.fit(width * 2 / 3).at(0, 0)
        second.fit(width - 8.dp.roundToPx() - first.width)
        second.at(width - second.width, lower.roundToPx())
        return IntSize(width, maxOf(first.height, lower.roundToPx() + second.height))
    }
}

/** From here on a group of tiles is wide: more room between them, and the note beside the description. */
private val WIDE = 560.dp
private val NEAR = 8.dp
private val FAR = 12.dp

/** At both sides of the words, with the edge of 1, and of both together. */
private val SIDE = 13.dp
private val EDGES = SIDE * 2
private val CORNER = 12.dp

/** Narrower than this, the words of a tile have no room, and the tiles stand below each other. */
private val LEAST_WORDS = 74.dp

/** Whoever counts 1 minus 0.15 gets a hair less than 0.85. */
private const val HAIR = 0.0005f

/** How much is left of a tile that nobody can choose. */
private const val PALE = 0.55f
