package com.dizyx.nockerl.design.components

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.interaction.InteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.ClipOp
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipPath
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.FirstBaseline
import androidx.compose.ui.layout.layout
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlFloatingBorderWidth
import com.dizyx.nockerl.design.tokens.NockerlLabelWeight
import com.dizyx.nockerl.design.tokens.NockerlMotionDuration
import com.dizyx.nockerl.design.tokens.NockerlMotionEasing

/**
 * What one sees of a sign: its letters or its icon, the ring when something works there, and the mark that says why somebody
 * should go there. A screen reader hears that from whatever it stands in.
 *
 * @param isLit it is the open one, or a finger is at it.
 * @param onSolid whether it stands on a solid ground, and not on the triangles.
 * @param isMarkAtStart the peak is where its mark would be, so that stands at the other side.
 * @param ring how much of the ring is there. Without one, nothing works there.
 */
@Composable
internal fun NavSignPicture(
    sign: NavSign,
    isOpen: Boolean,
    isLit: Boolean,
    onSolid: Boolean,
    source: InteractionSource,
    isMarkAtStart: Boolean = false,
    ring: (() -> Float)? = null,
) = Box(
    modifier =
        Modifier
            .size(NAV_SIGN)
            .lightUnderFinger(source)
            .clearAndSetSemantics {}
            .alpha(if (sign.stop.enabled) 1f else DISABLED_ALPHA),
    contentAlignment = Alignment.Center,
) {
    if (ring != null) Ring(sign.stop.hasMark, ring)
    Picture(sign, isOpen, isLit, onSolid)
    if (sign.stop.hasMark) Mark(sign.stop, isMarkAtStart)
    Spacer(Modifier.size(FOR_KEYS).ringForKeys(source, corner = FOR_KEYS / 2))
}

/** The letters of a sign, its icon, or what the line has by itself. */
@Composable
private fun Picture(
    sign: NavSign,
    isOpen: Boolean,
    isLit: Boolean,
    onSolid: Boolean,
) {
    val colors = LocalNockerlColors.current
    val ink by animateColorAsState(
        targetValue =
            when {
                isLit -> colors.accentPrimary
                onSolid -> if (sign.isQuiet) colors.onChromeMuted else colors.onChrome
                else -> if (sign.isQuiet) colors.onCanvasMuted else colors.onCanvas
            },
        animationSpec = tween(NockerlMotionDuration.baseMs, easing = NockerlMotionEasing.standard),
        label = "sign",
    )
    val icon = sign.stop.icon
    when {
        sign.kind == NavSignKind.LOGO -> NockerlLogo(size = 17.dp, contentDescription = null)
        sign.kind == NavSignKind.DOTS -> Dots { ink }
        icon != null -> Icon(icon, contentDescription = null, Modifier.size(22.dp), tint = ink)
        else ->
            Text(
                text = sign.letters,
                modifier = Modifier.capitalsInTheMiddle(IN_RING),
                color = ink,
                style = MaterialTheme.typography.headlineSmall,
                fontWeight = if (isOpen) NockerlLabelWeight else FontWeight.Light,
                maxLines = 1,
                softWrap = false,
            )
    }
}

/** The capitals stand right in the middle, and not their line. Letters with too little [room] in the ring are smaller. */
private fun Modifier.capitalsInTheMiddle(room: Dp): Modifier =
    layout { measurable, _ ->
        val letters = measurable.measure(Constraints())
        val part = minOf(1f, room.toPx() / maxOf(1, letters.width))
        val high = CAPITALS.roundToPx()
        layout(letters.width, high) {
            letters.placeWithLayer(0, high - letters[FirstBaseline]) {
                scaleX = part
                scaleY = part
            }
        }
    }

@Composable
private fun Dots(ink: () -> Color) {
    Spacer(
        Modifier.size(22.dp).drawBehind {
            for (i in -1..1) drawCircle(ink(), radius = 1.6.dp.toPx(), center = center + Offset(i * 6.4.dp.toPx(), 0f))
        },
    )
}

/**
 * The ring around whatever works: the one of [NockerlSpinner], as thin as the line, and all of it is there.
 *
 * @param hasMark whether a mark stands on it. The ring stops before that and goes on behind it.
 */
@Composable
private fun BoxScope.Ring(
    hasMark: Boolean,
    seen: () -> Float,
) {
    val colors = LocalNockerlColors.current
    Box(
        Modifier
            .matchParentSize()
            .graphicsLayer { alpha = seen() }
            .drawWithContent {
                if (!hasMark) return@drawWithContent drawContent()
                val x = if (layoutDirection == LayoutDirection.Rtl) 10.dp.toPx() else size.width - 10.dp.toPx()
                val hole = Path().apply { addOval(Rect(Offset(x, 12.dp.toPx()), radius = 9.5.dp.toPx())) }
                clipPath(hole, ClipOp.Difference) { this@drawWithContent.drawContent() }
            },
        contentAlignment = Alignment.Center,
    ) {
        Spacer(
            Modifier.size(RING).turning(SPINNER_TURN_MS).drawBehind {
                val thick = NockerlFloatingBorderWidth.toPx()
                val radius = (size.minDimension - thick) / 2
                val (from, wide) = center - Offset(radius, radius) to Size(2 * radius, 2 * radius)
                drawCircle(colors.divider, radius, style = Stroke(thick))
                drawArc(
                    colors.accentPrimary,
                    -90f,
                    SPINNER_SWEEP,
                    useCenter = false,
                    from,
                    wide,
                    style = Stroke(thick, cap = StrokeCap.Round),
                )
            },
        )
    }
}

/** Why somebody should go there. It stands at the upper right, or at the left when the peak is there. */
@Composable
private fun BoxScope.Mark(
    stop: NockerlNavStop,
    isAtStart: Boolean,
) {
    val colors = LocalNockerlColors.current
    val corner = if (isAtStart) Alignment.TopStart else Alignment.TopEnd
    val inward = if (isAtStart) 1 else -1
    val at = Modifier.align(corner).offset(x = 3.dp * inward, y = 5.dp)
    when {
        stop.mark == NockerlNavMark.ASKS -> Icon(HandSign, null, at.size(14.dp), tint = colors.statusWarning)
        stop.mark == NockerlNavMark.FAILED -> Icon(AlertSign, null, at.size(14.dp), tint = colors.statusError)
        stop.count > 0 ->
            Text(
                text = nockerlBadgeCountText(stop.count),
                modifier = at,
                color = colors.accentPrimary,
                style = MaterialTheme.typography.labelMedium.copy(fontSize = 13.sp),
                fontWeight = NockerlLabelWeight,
                maxLines = 1,
                softWrap = false,
            )
        else ->
            Spacer(
                Modifier
                    .align(corner)
                    .offset(7.dp * inward, 9.dp)
                    .size(8.dp)
                    .background(colors.dotUnread, CircleShape),
            )
    }
}

private val NockerlNavStop.hasMark: Boolean get() = mark != null || count > 0

/** "Builder 2, Greenhouse, waits for an answer". */
internal fun NavSign.said(): String =
    listOfNotNull(
        stop.name,
        project,
        "works".takeIf { stop.works },
        "${stop.count} new".takeIf { stop.count > 0 },
        stop.mark?.said,
    ).joinToString()

/** How large a sign is for a finger, and what the ring for the keyboard goes around. */
internal val NAV_SIGN = NAV_PITCH.dp
private val FOR_KEYS = 40.dp

/** How large the ring is, and how much room is in it. */
private val RING = 37.dp
private val IN_RING = 31.dp

/** How high a capital is, at 20. */
private val CAPITALS = 14.dp
