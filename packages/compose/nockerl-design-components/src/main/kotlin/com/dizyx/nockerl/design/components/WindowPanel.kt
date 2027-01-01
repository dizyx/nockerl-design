package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.focusGroup
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathOperation
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.addOutline
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEvent
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.isCtrlPressed
import androidx.compose.ui.input.key.isMetaPressed
import androidx.compose.ui.input.key.isShiftPressed
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.layout.MultiContentMeasurePolicy
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlCardRadius
import com.dizyx.nockerl.design.tokens.NockerlCardShape
import com.dizyx.nockerl.design.tokens.NockerlElevation
import com.dizyx.nockerl.design.tokens.NockerlMotionDuration
import com.dizyx.nockerl.design.tokens.NockerlMotionEasing
import com.dizyx.nockerl.design.tokens.NockerlSurface
import com.dizyx.nockerl.design.tokens.nockerlSurfaceGradient

/**
 * The window itself: a head and buttons that stay, and between them everything that scrolls.
 *
 * @param isBelow whether it stands at the lower edge of the screen. Its ground goes on behind the keyboard there.
 * @param isLow whether there is too little room for that. Then all of it scrolls.
 * @param onHead called with the height of its head, in pixels. A finger can take it there.
 * @param onEnter what Enter does in a field. Without it, nothing.
 * @param first leads to the first field.
 */
@Composable
internal fun WindowPanel(
    title: String,
    isBelow: Boolean,
    isLow: Boolean,
    onDismiss: () -> Unit,
    onHead: (Int) -> Unit,
    onEnter: (() -> Unit)?,
    first: FocusRequester,
    modifier: Modifier,
    actions: (@Composable RowScope.() -> Unit)?,
    foot: (@Composable RowScope.() -> Unit)?,
    content: @Composable ColumnScope.() -> Unit,
) {
    val hairline = LocalNockerlColors.current.cardHairline
    val scroll = rememberScrollState()
    val shape = if (isBelow) FROM_BELOW else NockerlCardShape
    NockerlSurface(
        modifier = modifier,
        shape = shape,
        gradient = nockerlSurfaceGradient(),
        // From below, its shadow would fall off the screen.
        elevation = if (isBelow) 0.dp else NockerlElevation.Level4,
        border = hairline.takeUnless { isBelow },
    ) {
        Column(
            Modifier
                .then(if (isBelow) Modifier.upperEdge(hairline, shape) else Modifier)
                .windowInsetsPadding(
                    WindowInsets.safeDrawing.only(
                        WindowInsetsSides.Horizontal + WindowInsetsSides.Bottom,
                    ),
                ).then(if (isLow) Modifier.verticalScroll(scroll) else Modifier),
        ) {
            Column(Modifier.onSizeChanged { onHead(it.height) }) {
                if (isBelow) Grip(LocalNockerlColors.current.onCardMuted, above = 8.dp)
                WindowHead(title, isBelow, onDismiss, actions)
            }
            Column(
                modifier =
                    Modifier
                        .then(
                            if (isLow) {
                                Modifier
                            } else {
                                Modifier.weight(1f, fill = false).saysMore(scroll, foot != null).verticalScroll(scroll)
                            },
                        ).fillMaxWidth()
                        .padding(start = 24.dp, top = 4.dp, end = 24.dp, bottom = if (foot == null) 24.dp else 16.dp)
                        .focusRequester(first)
                        .saysYes(onEnter)
                        .focusGroup(),
                verticalArrangement = Arrangement.spacedBy(12.dp),
                content = content,
            )
            if (foot != null) {
                Row(
                    // A finger has a little more than the button, so what is free around it is that much less.
                    modifier = Modifier.fillMaxWidth().padding(start = 20.dp, top = 8.dp, end = 20.dp, bottom = 12.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.End),
                    verticalAlignment = Alignment.CenterVertically,
                    content = foot,
                )
            }
        }
    }
}

/**
 * The title, and beside it what somebody can do with the thing in the window. In the middle the x comes last. On a phone,
 * the title has a line of its own when it needs that.
 */
@Composable
private fun WindowHead(
    title: String,
    isBelow: Boolean,
    onDismiss: () -> Unit,
    actions: (@Composable RowScope.() -> Unit)?,
) {
    val colors = LocalNockerlColors.current
    val isAlone = isBelow && actions == null
    Layout(
        contents =
            listOf(
                {
                    Text(title, Modifier.semantics { heading() }, colors.onCard, style = letters(TITLE, TITLE_LINE))
                },
                {
                    if (actions != null) {
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(4.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            content = actions,
                        )
                    }
                },
                {
                    if (!isBelow) {
                        NockerlIconButton(CloseSign, "Close", onDismiss, tint = colors.onCardMuted, size = 32.dp)
                    }
                },
            ),
        modifier =
            Modifier
                .fillMaxWidth()
                .padding(
                    start = 24.dp,
                    top = if (isBelow) 4.dp else 20.dp,
                    end =
                        if (isAlone) {
                            24.dp
                        } else if (isBelow) {
                            24.dp - BESIDE_BUTTON
                        } else {
                            20.dp - BESIDE_BUTTON
                        },
                    bottom = 8.dp,
                ),
        measurePolicy = remember(isBelow) { WindowHeadLayout(isBelow) },
    )
}

/** Its buttons stand beside the first line of the title. What a finger can hit there is higher than that line. */
private class WindowHeadLayout(
    private val isBelow: Boolean,
) : MultiContentMeasurePolicy {
    override fun MeasureScope.measure(
        measurables: List<List<Measurable>>,
        constraints: Constraints,
    ): MeasureResult {
        val (words, some, cross) = measurables.map { it.firstOrNull() }
        val wide = constraints.maxWidth
        val free = Constraints(maxWidth = wide)
        val last = cross?.measure(free)
        val actions = some?.measure(free)
        val beside = (last?.width ?: 0) + (actions?.width ?: 0)
        val left = (wide - beside - if (beside > 0) 4.dp.roundToPx() else 0).coerceAtLeast(0)
        val isUnder = isBelow && actions != null && words!!.maxIntrinsicWidth(Constraints.Infinity) > left
        val text = words!!.measure(Constraints(maxWidth = if (isUnder) wide else left))
        val (line, more) = TITLE_LINE.sp.roundToPx() to BESIDE_BUTTON.roundToPx()
        return layout(wide, text.height + if (isUnder) actions.height - more else 0) {
            text.placeRelative(0, 0)
            last?.placeRelative(wide - last.width, (line - last.height) / 2)
            when {
                actions == null -> Unit
                isUnder -> actions.placeRelative(-more, text.height)
                else -> actions.placeRelative(wide - beside, (line - actions.height) / 2)
            }
        }
    }
}

/**
 * Enter in a field says yes. In one with several lines it breaks the line, and there Ctrl and Enter says yes, or Command
 * and Enter. A keyboard on the screen has an Enter of its own, and that only closes the keyboard.
 */
private fun Modifier.saysYes(onEnter: (() -> Unit)?): Modifier {
    fun KeyEvent.saysYes(): Boolean {
        if (onEnter == null || isShiftPressed || key != Key.Enter && key != Key.NumPadEnter) return false
        if (type == KeyEventType.KeyDown && nativeKeyEvent.repeatCount == 0) onEnter()
        return true
    }
    return onPreviewKeyEvent { (it.isCtrlPressed || it.isMetaPressed) && it.saysYes() }.onKeyEvent { it.saysYes() }
}

/** A hairline at each edge behind which there is more of it. */
@Composable
private fun Modifier.saysMore(
    scroll: ScrollState,
    hasFoot: Boolean,
): Modifier {
    val color = LocalNockerlColors.current.cardHairline
    // Before it is measured, nobody knows how much there is.
    val isMeasured = scroll.maxValue != Int.MAX_VALUE
    val fades = tween<Float>(NockerlMotionDuration.fastMs, easing = NockerlMotionEasing.standard)
    val above by animateFloatAsState(if (scroll.canScrollBackward) 1f else 0f, fades)
    val below by animateFloatAsState(if (hasFoot && isMeasured && scroll.canScrollForward) 1f else 0f, fades)
    return drawWithContent {
        drawContent()
        val line = Size(size.width, EDGE.toPx())
        drawRect(color, size = line, alpha = above)
        drawRect(color, topLeft = Offset(0f, size.height - line.height), size = line, alpha = below)
    }
}

/** A hairline along the upper edge. It gets thinner around the corners, and ends where the sides begin. */
private fun Modifier.upperEdge(
    color: Color,
    shape: Shape,
): Modifier =
    drawWithCache {
        val whole = Path().apply { addOutline(shape.createOutline(size, layoutDirection, this@drawWithCache)) }
        val lower = Path().apply { addPath(whole, Offset(0f, EDGE.toPx())) }
        val edge = Path.combine(PathOperation.Difference, whole, lower)
        onDrawBehind { drawPath(edge, color) }
    }

private const val TITLE = 22
private const val TITLE_LINE = 32
private val FROM_BELOW = RoundedCornerShape(topStart = NockerlCardRadius, topEnd = NockerlCardRadius)

/** So much larger than a small button is what a finger can hit, on every side. */
private val BESIDE_BUTTON = 8.dp
