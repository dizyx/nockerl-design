package com.dizyx.nockerl.design.components

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.requiredSize
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlBorder
import com.dizyx.nockerl.design.tokens.NockerlBorderOpacity
import com.dizyx.nockerl.design.tokens.NockerlColors
import com.dizyx.nockerl.design.tokens.NockerlElevation
import com.dizyx.nockerl.design.tokens.NockerlLabelWeight
import com.dizyx.nockerl.design.tokens.NockerlPillShape
import com.dizyx.nockerl.design.tokens.Space
import com.dizyx.nockerl.design.tokens.nockerlHardShadow
import com.dizyx.nockerl.design.tokens.nockerlLitSurface

/**
 * A **session** as a small pill: how it is doing, its name, how many subagents run for it, and below that a line that says
 * how full its context is. The line is cyan, yellow from 60 percent on, and red from 85 percent on.
 *
 * The open one has a cyan ground and lies a little higher. In a row of them, take a [NockerlSessionChipsBar].
 *
 * @param session what it shows.
 * @param selected whether it is the open one.
 * @param onClick somebody wants to go there.
 * @param modifier outer modifier.
 * @param onHold a long press, for what one can do with the session. A screen reader offers it as an action.
 */
@Composable
fun NockerlSessionChip(
    session: NockerlSession,
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    onHold: (() -> Unit)? = null,
) = SessionChip(session, selected, onClick, modifier, onHold, isTight = false)

/** @param isTight in a row with little room, a chip leaves less of it free. */
@Composable
internal fun SessionChip(
    session: NockerlSession,
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier,
    onHold: (() -> Unit)?,
    isTight: Boolean,
) {
    val colors = LocalNockerlColors.current
    val said = session.said
    val touches = remember { MutableInteractionSource() }
    SessionChipContent(
        session = session,
        selected = selected,
        isTight = isTight,
        modifier =
            modifier
                .ringForKeys(touches, corner = Space.space6)
                // This one is for the keyboard and a screen reader, and the pop below it for a finger.
                .combinedClickable(
                    interactionSource = touches,
                    indication = null,
                    role = Role.Tab,
                    onLongClickLabel = "What can be done with it".takeIf { onHold != null },
                    onLongClick = onHold,
                    onClick = onClick,
                ).semantics {
                    this.selected = selected
                    contentDescription = said
                }.longPressPop(
                    onTap = onClick,
                    onLongPress = onHold ?: onClick,
                    haptic = onHold != null,
                ).nockerlHardShadow(
                    if (selected) NockerlElevation.Level2 else NockerlElevation.Level1,
                    NockerlPillShape,
                ).chipGround(selected, colors),
    )
}

/** Inner content of a session chip (sign, name, subagent count, context line) without its pill ground, border, or shadow. */
@Composable
internal fun SessionChipContent(
    session: NockerlSession,
    selected: Boolean,
    isTight: Boolean,
    modifier: Modifier = Modifier,
) {
    val colors = LocalNockerlColors.current
    Column(
        modifier =
            modifier
                .defaultMinSize(minHeight = Space.space10)
                .padding(horizontal = if (isTight) 10.dp else Space.space3, vertical = Space.space2)
                // The line below is as wide as the words.
                .width(IntrinsicSize.Max),
        verticalArrangement = Arrangement.spacedBy(Space.space1, Alignment.CenterVertically),
    ) {
        Row(
            horizontalArrangement = Arrangement.spacedBy(if (isTight) 6.dp else Space.space2),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            val ink = if (selected) colors.onCard else colors.onCard.copy(alpha = NOT_OPEN)
            SessionSign(session.state, session.harness)
            ChipWords(session.name, ink, Modifier.weight(1f, fill = false).widthIn(max = WIDEST_NAME.grownWith(12.sp)))
            if (session.subagents > 0) Subagents(session.subagents)
        }
        ContextLine(session.context)
    }
}

/** Background and border colors of a session chip in its resting or active state. */
internal fun chipGroundColors(
    selected: Boolean,
    colors: NockerlColors,
): Pair<Color, Color> {
    val ground =
        if (selected) {
            colors.accentPrimary.copy(alpha = OPEN_GROUND).compositeOver(colors.cardSurface2)
        } else {
            colors.cardSurface1
        }
    val edge =
        if (selected) {
            colors.accentPrimary.copy(alpha = NockerlBorderOpacity.selection)
        } else {
            colors.chromeHairline
        }
    return ground to edge
}

/** The ground and the edge of a chip, and the light at its top. */
@Composable
private fun Modifier.chipGround(
    selected: Boolean,
    colors: NockerlColors,
): Modifier {
    val (ground, edge) = chipGroundColors(selected, colors)
    return clip(NockerlPillShape)
        .background(ground)
        .border(if (selected) NockerlBorder.widthSelection else 1.dp, edge, NockerlPillShape)
        .nockerlLitSurface(NockerlPillShape)
}

/** How it is doing, as small as its words. The logo of a harness has a little more room, and the row is not higher for it. */
@Composable
internal fun SessionSign(
    state: NockerlSessionState,
    harness: NockerlHarness? = null,
) {
    val colors = LocalNockerlColors.current
    val tone =
        when (state) {
            NockerlSessionState.ASKS -> colors.statusWarning
            NockerlSessionState.FAILED -> colors.statusError
            NockerlSessionState.WORKS, NockerlSessionState.NEW -> colors.accentPrimary
            NockerlSessionState.RESTS -> colors.dotIdle
        }
    if (harness == null) {
        val size = SIGN.grownWith(12.sp)
        Box(Modifier.size(size), contentAlignment = Alignment.Center) {
            when {
                state.sign != null -> Icon(state.sign, null, Modifier.size(size), tint = tone)
                state == NockerlSessionState.WORKS -> SmallRing(size)
                else -> Dot(tone)
            }
        }
        return
    }
    val boxSize = Space.space5.grownWith(12.sp)
    val glyphSize = HARNESS_GLYPH.grownWith(12.sp)
    val workLogoSize = HARNESS_WORK_LOGO.grownWith(12.sp)
    // Outer height stays 14 (within the 16 line height) so the chip stays 40 high while the 20 box overhangs by 3.
    Box(Modifier.size(width = boxSize, height = glyphSize), contentAlignment = Alignment.Center) {
        Box(Modifier.requiredSize(boxSize), contentAlignment = Alignment.Center) {
            when (state) {
                NockerlSessionState.ASKS, NockerlSessionState.FAILED ->
                    Icon(state.sign!!, null, Modifier.size(glyphSize), tint = tone)
                NockerlSessionState.WORKS -> {
                    SmallRing(boxSize)
                    HarnessLogo(harness.logo, workLogoSize)
                }
                NockerlSessionState.RESTS -> HarnessLogo(harness.logo, glyphSize)
                NockerlSessionState.NEW -> {
                    HarnessLogo(harness.logo, glyphSize)
                    Spacer(
                        Modifier
                            .align(Alignment.TopEnd)
                            .offset(x = Space.space05.grownWith(12.sp))
                            .size(Space.space2.grownWith(12.sp))
                            .background(colors.dotUnread, CircleShape),
                    )
                }
            }
        }
    }
}

/** Draws the harness logo untouched so multi-color marks keep their own colors. */
@Composable
private fun HarnessLogo(
    logo: ImageVector,
    size: Dp,
) = Image(
    imageVector = logo,
    contentDescription = null,
    modifier = Modifier.size(size),
    contentScale = ContentScale.Fit,
)

@Composable
private fun Dot(color: Color) = Spacer(Modifier.size(Space.space2.grownWith(12.sp)).background(color, CircleShape))

/** The ring of [NockerlSpinner], with all of its way behind it, so that one sees it also where it is so small. */
@Composable
private fun SmallRing(size: Dp) {
    val colors = LocalNockerlColors.current
    Spacer(
        Modifier.size(size).turning(SPINNER_TURN_MS).drawBehind {
            val thick = this.size.minDimension / RING_PARTS
            val radius = (this.size.minDimension - thick) / 2
            val (from, wide) = center - Offset(radius, radius) to Size(2 * radius, 2 * radius)
            drawCircle(colors.divider, radius, style = Stroke(thick))
            drawArc(
                colors.accentPrimary,
                -90f,
                SPINNER_SWEEP,
                false,
                from,
                wide,
                style = Stroke(thick, cap = StrokeCap.Round),
            )
        },
    )
}

@Composable
private fun Subagents(count: Int) =
    Row(horizontalArrangement = Arrangement.spacedBy(3.dp), verticalAlignment = Alignment.CenterVertically) {
        val ink = LocalNockerlColors.current.accentPrimary
        Icon(RobotSign, null, Modifier.size(SIGN.grownWith(12.sp)), tint = ink)
        ChipWords("$count", ink)
    }

@Composable
internal fun ChipWords(
    words: String,
    ink: Color,
    modifier: Modifier = Modifier,
) = Text(
    text = words,
    modifier = modifier,
    style = ChipStyle,
    color = ink,
    maxLines = 1,
    softWrap = false,
    overflow = TextOverflow.Ellipsis,
)

/** The small words in a chip, 12 high in a line of 16. */
internal val ChipStyle: TextStyle
    @Composable get() =
        MaterialTheme.typography.labelMedium
            .copy(fontWeight = NockerlLabelWeight)
            .withFullLines()

/** How full the context is. Nobody knows it: only the ground of the line is there, and paler. */
@Composable
private fun ContextLine(part: Float?) {
    val colors = LocalNockerlColors.current
    val ground = if (part == null) colors.canvasEdge.copy(alpha = NOBODY_KNOWS) else colors.canvasEdge
    Spacer(Modifier.fillMaxWidth().height(Space.space1).fullUpTo(part, ground, colors.ofContext(part ?: 0f)))
}

/** A line that is full up to [part], from 0 to 1. Without a number, only its [ground] is there. */
internal fun Modifier.fullUpTo(
    part: Float?,
    ground: Color,
    ink: Color,
): Modifier =
    drawBehind {
        val round = CornerRadius(size.height / 2)
        drawRoundRect(ground, cornerRadius = round)
        val wide = size.width * (part ?: return@drawBehind).coerceIn(0f, 1f)
        val from = if (layoutDirection == LayoutDirection.Rtl) size.width - wide else 0f
        drawRoundRect(ink, Offset(from, 0f), Size(wide, size.height), round)
    }

/** Cyan, then yellow, and red when there is hardly any room left. */
internal fun NockerlColors.ofContext(part: Float): Color =
    when {
        part >= 0.85f -> statusError
        part >= 0.6f -> statusWarning
        else -> accentPrimary
    }

/** How large a sign in front of the name is. */
private val SIGN = 13.dp

/** With a harness: logo at rest/new and hand/x are 14, and the logo inside the turning ring is 11. */
private val HARNESS_GLYPH = Space.space3 + Space.space05
private val HARNESS_WORK_LOGO = Space.space3 - Space.spacePx

/** A longer name ends with dots. */
private val WIDEST_NAME = 130.dp

/** The line of the ring is a twelfth as thick as the ring is wide. */
private const val RING_PARTS = 12f

/** How strong the words of a session are that is not open, and how much cyan is in the ground of the open one. */
private const val NOT_OPEN = 0.78f
private const val OPEN_GROUND = 0.18f
private const val NOBODY_KNOWS = 0.6f
