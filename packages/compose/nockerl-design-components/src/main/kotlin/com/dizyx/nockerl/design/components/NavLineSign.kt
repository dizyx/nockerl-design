package com.dizyx.nockerl.design.components

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.interaction.InteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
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
import androidx.compose.ui.semantics.CustomAccessibilityAction
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.customActions
import androidx.compose.ui.semantics.semantics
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
 * @param isHeld somebody has it in his hand. It lies on a disc of its own then.
 * @param ring how much of the ring is there. Without one, nothing works there.
 * @param mark how much one sees of the mark. Beside a name it is gone, because there it stands at the end of the row.
 * @param reach how far behind its middle a mark or a number may reach, when the screen ends there.
 * @param modifier what is behind it.
 */
@Composable
internal fun NavSignPicture(
    sign: NavSign,
    isOpen: Boolean,
    isLit: Boolean,
    onSolid: Boolean,
    source: InteractionSource,
    isMarkAtStart: Boolean = false,
    isHeld: Boolean = false,
    ring: (() -> Float)? = null,
    mark: (() -> Float)? = null,
    reach: Dp? = null,
    modifier: Modifier = Modifier,
) = Box(
    modifier =
        modifier
            .size(NAV_SIGN)
            .then(if (isHeld) Modifier else Modifier.lightUnderFinger(source))
            .clearAndSetSemantics {}
            .alpha(if (sign.stop.enabled) 1f else DISABLED_ALPHA),
    contentAlignment = Alignment.Center,
) {
    if (ring != null) Ring(ring, mark.takeIf { sign.stop.mark != null }, isMarkAtStart)
    Picture(sign, isOpen, isLit && !isHeld, onSolid, isHeld)
    if (mark != null) Mark(sign.stop, isOpen, isMarkAtStart, reach, mark)
    Spacer(Modifier.size(FOR_KEYS).ringForKeys(source, corner = FOR_KEYS / 2))
}

/** A sign in the list of all projects: as on the line, only smaller, and nothing goes on around it. */
@Composable
internal fun NavSmallSign(
    sign: NavSign,
    isOnLine: Boolean,
) = Box(Modifier.width(SMALL_ROOM).clearAndSetSemantics {}, contentAlignment = Alignment.Center) {
    val ink = LocalNockerlColors.current.onChromeMuted
    val (icon, picture) = sign.stop.icon to sign.stop.picture
    when {
        picture != null -> Box(Modifier.size(SMALL).alpha(if (isOnLine) ASLEEP else 1f), Alignment.Center) { picture() }
        icon != null -> Icon(icon, contentDescription = null, Modifier.size(20.dp), tint = ink)
        else ->
            Text(
                text = sign.letters,
                color = ink,
                style = MaterialTheme.typography.bodyLarge,
                maxLines = 1,
                softWrap = false,
            )
    }
}

/**
 * What a screen reader hears of a sign, and what it can do there without a gesture.
 *
 * @param among the projects that it can change its place with.
 */
internal fun Modifier.saysNavSign(
    sign: NavSign,
    model: NavLineModel,
    among: List<String>,
): Modifier =
    semantics {
        contentDescription = sign.said()
        val place = if (model.canMove) among.indexOf(sign.id) else -1

        fun moves(by: Int) = { model.hold.movesOn(sign.id, by, among) }
        val can =
            listOfNotNull(
                CustomAccessibilityAction("Move up", moves(-1)).takeIf { place > 0 },
                CustomAccessibilityAction("Move down", moves(1)).takeIf { place in 0 until among.lastIndex },
                CustomAccessibilityAction("Close") { true.also { model.close(sign) } }.takeIf { model.canClose(sign) },
            )
        if (can.isNotEmpty()) customActions = can
    }

/** The letters of a sign, its icon, or what the line has by itself. */
@Composable
private fun Picture(
    sign: NavSign,
    isOpen: Boolean,
    isLit: Boolean,
    onSolid: Boolean,
    isHeld: Boolean,
) {
    val colors = LocalNockerlColors.current
    val ink by animateColorAsState(
        targetValue =
            when {
                isHeld -> colors.onChrome
                isLit -> colors.accentPrimary
                onSolid -> if (sign.isQuiet) colors.onChromeMuted else colors.onChrome
                else -> if (sign.isQuiet) colors.onCanvasMuted else colors.onCanvas
            },
        animationSpec = tween(NockerlMotionDuration.baseMs, easing = NockerlMotionEasing.standard),
        label = "sign",
    )
    val icon = if (sign.kind == NavSignKind.PLUS) PlusSign else sign.stop.icon
    val picture = sign.stop.picture
    when {
        sign.kind == NavSignKind.LOGO -> NockerlLogo(size = 17.dp, contentDescription = null)
        sign.kind == NavSignKind.DOTS -> Dots { ink }
        picture != null -> {
            val seen = if (sign.isQuiet && !isLit && !isHeld) ASLEEP else 1f
            Box(Modifier.size(PICTURE).alpha(seen), contentAlignment = Alignment.Center) { picture() }
        }
        icon != null -> Icon(icon, contentDescription = null, Modifier.size(22.dp), tint = ink)
        else ->
            Text(
                text = sign.letters,
                modifier = Modifier.capitalsInTheMiddle(PICTURE),
                color = ink,
                style = MaterialTheme.typography.headlineSmall.copy(fontSize = LETTERS),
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
 * @param mark how much one sees of a sign that stands on it. There the ring stops, and goes on behind it.
 */
@Composable
private fun BoxScope.Ring(
    seen: () -> Float,
    mark: (() -> Float)?,
    isMarkAtStart: Boolean,
) {
    val colors = LocalNockerlColors.current
    Box(
        Modifier
            .matchParentSize()
            .graphicsLayer { alpha = seen() }
            .drawWithContent {
                val open = mark?.invoke() ?: 0f
                if (open == 0f) return@drawWithContent drawContent()
                val away = MARK_AWAY.toPx() * if (isMarkAtStart == (layoutDirection == LayoutDirection.Rtl)) 1 else -1
                val middle = center + Offset(away, -MARK_AWAY.toPx())
                val hole = Path().apply { addOval(Rect(middle, radius = AROUND_MARK.toPx() * open)) }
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

/**
 * Why somebody should go there. It stands at the upper right, or at the left when the peak is there. How many are to read
 * is only a number, and the open one has none: its own page says it.
 */
@Composable
private fun BoxScope.Mark(
    stop: NockerlNavStop,
    isOpen: Boolean,
    isAtStart: Boolean,
    reach: Dp?,
    seen: () -> Float,
) {
    val colors = LocalNockerlColors.current

    fun Modifier.beginsAt(away: Dp) =
        then(if (reach == null) Modifier else Modifier.endsIn(reach - away)).graphicsLayer { alpha = seen() }
    val at = Modifier.align(Alignment.Center).offset(if (isAtStart) -MARK_AWAY else MARK_AWAY, -MARK_AWAY)
    when {
        stop.mark != null -> NavWhyThere(stop.mark, at.beginsAt(MARK_AWAY - MARK / 2).size(MARK))
        stop.count > 0 && !isOpen ->
            Text(
                text = nockerlBadgeCountText(stop.count),
                modifier =
                    Modifier
                        .align(Alignment.CenterStart)
                        .offset(NAV_SIGN / 2 + NUMBER_AWAY, (-15).dp)
                        .beginsAt(NUMBER_AWAY),
                color = colors.accentPrimary,
                style = MaterialTheme.typography.labelMedium,
                fontWeight = NockerlLabelWeight,
                maxLines = 1,
                softWrap = false,
            )
    }
}

/** What has more than this [room] begins earlier by as much. */
private fun Modifier.endsIn(room: Dp): Modifier =
    layout { measurable, constraints ->
        val what = measurable.measure(constraints)
        layout(what.width, what.height) { what.placeRelative(minOf(0, room.roundToPx() - what.width), 0) }
    }

/** How large a sign is for a finger, and what the ring for the keyboard goes around. */
internal val NAV_SIGN = NAV_PITCH.dp
private val FOR_KEYS = 40.dp

/** How large the ring is, and what stands in it: a picture, or letters. Too many of those get smaller. */
private val RING = 38.dp
private val PICTURE = 30.dp
private val LETTERS = 19.sp

/** The same in a list, and how much room each one has there, so that all names begin at the same place. */
private val SMALL = 24.dp
private val SMALL_ROOM = 32.dp

/** How high a capital is, at that size. */
private val CAPITALS = 13.3.dp

/** How large a mark is. Its middle is so far beside the one of its sign, and above it. And so much is free around it. */
private val MARK = 15.dp
private val MARK_AWAY = 17.dp
private val AROUND_MARK = 9.5.dp

/** A number begins so far behind the middle of its sign. */
private val NUMBER_AWAY = 19.dp

/** How much one sees of a picture when nothing goes on there. Letters are gray then. */
private const val ASLEEP = 0.62f
