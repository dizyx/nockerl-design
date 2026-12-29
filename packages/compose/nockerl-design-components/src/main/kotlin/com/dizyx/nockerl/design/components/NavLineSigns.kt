package com.dizyx.nockerl.design.components

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.remember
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
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.layout
import androidx.compose.ui.layout.layoutId
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlFloatingBorderWidth
import com.dizyx.nockerl.design.tokens.NockerlLabelWeight
import com.dizyx.nockerl.design.tokens.NockerlMotionDuration
import com.dizyx.nockerl.design.tokens.NockerlMotionEasing

/** The line with everything that stands on it. */
@Composable
internal fun NavLineSigns(
    model: NavLineModel,
    grown: Float,
    onOpen: (String) -> Unit,
) {
    val colors = LocalNockerlColors.current
    val density = LocalDensity.current.density
    Layout(
        content = {
            // A sign is a picture. With large letters all of it gets larger, and not only its letters.
            CompositionLocalProvider(LocalDensity provides Density(density * grown, fontScale = 1f)) {
                for (state in model.signs) {
                    if (!state.isSeen) continue
                    key(state.sign.id) { NavLineSign(state, model, onOpen, Modifier.layoutId(state)) }
                }
            }
        },
        modifier =
            Modifier
                .semantics { isTraversalGroup = true }
                .selectableGroup()
                .drawBehind { drawNavLine(model, colors) },
        measurePolicy = remember(model) { signsOn(model) },
    )
}

@Composable
private fun NavLineSign(
    state: NavSignState,
    model: NavLineModel,
    onOpen: (String) -> Unit,
    modifier: Modifier,
) {
    val sign = state.sign
    val isOpen = sign.id == model.open
    val isSide = model.room?.shape != NavLineShape.TOP
    val source = remember { MutableInteractionSource() }
    val leads = sign.kind != NavSignKind.LOGO && sign.kind != NavSignKind.HEAD && sign.kind != NavSignKind.DOTS
    val tap =
        if (leads) {
            Modifier
                .semantics { contentDescription = sign.said() }
                .selectable(isOpen, source, indication = null, sign.stop.enabled, Role.Tab) {
                    if (!isOpen) onOpen(sign.id)
                }.lightUnderFinger(source)
        } else {
            Modifier
        }
    Box(modifier.then(tap), contentAlignment = Alignment.Center) {
        Box(
            modifier =
                Modifier
                    .size(SIGN)
                    .clearAndSetSemantics {}
                    .alpha(if (sign.stop.enabled) 1f else DISABLED_ALPHA),
            contentAlignment = Alignment.Center,
        ) {
            val stop =
                if (sign.kind == NavSignKind.DOTS) {
                    model.room
                        ?.hidden
                        .orEmpty()
                        .inOne()
                } else {
                    sign.stop
                }
            if (state.hasRing) Ring(stop.hasMark) { model.frame.let { state.ring.at.toFloat() } }
            Picture(sign, isOpen, isSide)
            // At the side, the peak of the open one is where its mark would be.
            if (stop.hasMark) Mark(stop, isAtStart = isOpen && isSide)
        }
        Spacer(Modifier.size(FOR_KEYS).ringForKeys(source, corner = FOR_KEYS / 2))
    }
}

/** The letters of a sign, its icon, or what the line has by itself. */
@Composable
private fun Picture(
    sign: NavSign,
    isOpen: Boolean,
    isSide: Boolean,
) {
    val colors = LocalNockerlColors.current
    val isQuiet =
        when (sign.kind) {
            NavSignKind.HEAD -> true
            NavSignKind.SESSION, NavSignKind.PROJECT -> sign.weight == NavWeight.SLEEPS
            else -> false
        }
    val ink by animateColorAsState(
        targetValue =
            when {
                isOpen -> colors.accentPrimary
                isSide -> if (isQuiet) colors.onCanvasMuted else colors.onCanvas
                else -> if (isQuiet) colors.onChromeMuted else colors.onChrome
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
        stop.count > 0 -> NockerlBadge(stop.count, colors.statusWarning, at)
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

/** What the dots say for everything that has no room: the strongest mark of all of them, and how many things are new. */
private fun List<NavSign>.inOne(): NockerlNavStop =
    NAV_DOTS.stop.copy(mark = mapNotNull { it.stop.mark }.maxOrNull(), count = sumOf { it.stop.count })

/** "Builder 2, Greenhouse, waits for an answer". */
private fun NavSign.said(): String =
    listOfNotNull(
        stop.name,
        project,
        "works".takeIf { stop.works },
        "${stop.count} new".takeIf { stop.count > 0 },
        stop.mark?.said,
    ).joinToString()

/** How large a sign is for a finger, and what one sees of it when the keyboard is there. */
private val SIGN = NAV_PITCH.dp
private val FOR_KEYS = 40.dp

/** How large the ring is, and how much room is in it. */
private val RING = 37.dp
private val IN_RING = 31.dp

/** How high a capital is, at 20. */
private val CAPITALS = 14.dp
