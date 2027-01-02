package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.spring
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.Saver
import androidx.compose.runtime.saveable.listSaver
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.Space
import kotlin.math.roundToInt

/** How much room the page of a project has, and how wide its [pane] is. Without one, that comes from below. */
internal enum class PageRoom(
    val pane: Dp?,
) {
    /** A phone. The pill is as wide as it can be, and goes away while somebody reads what came before. */
    SMALL(null),
    MIDDLE(null),
    WIDE(PANE),
    WIDEST(440.dp),
    ;

    companion object {
        /** @param width how wide the whole window is, and not what something else has left of it. */
        fun of(
            width: Dp,
            isAcross: Boolean,
        ): PageRoom =
            when {
                isAcross || width < 600.dp -> SMALL
                width < 1240.dp -> MIDDLE
                width < 1440.dp -> WIDE
                else -> WIDEST
            }
    }
}

/**
 * The pane beside the chat. It comes from the edge of the window, and the chat makes room for it. So nothing lies above
 * anything else, and nothing fades.
 */
@Stable
internal class ComingPane(
    isThere: Boolean,
) {
    private val way = Animatable(if (isThere) 1f else 0f).apply { updateBounds(lowerBound = 0f) }

    /** How much of it is there. */
    val part: Float get() = way.value

    /** Whether one sees some of it, also while it goes. */
    val isSeen by derivedStateOf { way.value > 0f }
    private var isKnown = false

    /** @param isKnown whether anybody knows how much room there is. Whoever is there from the beginning is simply there. */
    suspend fun goes(
        isThere: Boolean,
        isKnown: Boolean,
    ) {
        val (goal, isFirst) = (if (isThere) 1f else 0f) to !this.isKnown
        this.isKnown = isKnown
        if (isFirst) way.snapTo(goal) else way.animateTo(goal, PANE_COMES)
    }
}

@Composable
internal fun rememberComingPane(
    isThere: Boolean,
    isKnown: Boolean,
): ComingPane {
    val pane = remember { ComingPane(isThere) }
    LaunchedEffect(pane, isThere, isKnown) { pane.goes(isThere, isKnown) }
    return pane
}

/**
 * What stands in the pane of a wide window comes from below in a smaller one, but only when somebody asks for it: not in
 * the beginning, and not when a window gets smaller.
 */
@Stable
internal class ToolFromBelow(
    private var tool: String?,
    private var hasPane: Boolean,
    isAsked: Boolean = false,
) {
    var isAsked by mutableStateOf(isAsked)

    /** What is open now. The app can open something by itself, too. */
    fun look(
        tool: String?,
        hasPane: Boolean,
    ) {
        if (tool == this.tool && hasPane == this.hasPane) return
        isAsked = !hasPane && tool != this.tool
        this.tool = tool
        this.hasPane = hasPane
    }

    companion object {
        /** Whoever unfolds his phone does not have to ask again. */
        val Saved: Saver<ToolFromBelow, Any> =
            listSaver(
                save = { listOf(it.tool, it.hasPane, it.isAsked) },
                restore = { (tool, hasPane, isAsked) ->
                    ToolFromBelow(tool as String?, hasPane as Boolean, isAsked as Boolean)
                },
            )
    }
}

@Composable
internal fun rememberToolFromBelow(
    tool: String?,
    hasPane: Boolean,
    defaultToolSheet: Boolean = false,
): ToolFromBelow =
    rememberSaveable(saver = ToolFromBelow.Saved) {
        ToolFromBelow(tool, hasPane, isAsked = defaultToolSheet && !hasPane && tool != null)
    }.also { it.look(tool, hasPane) }

/**
 * The chat, and the pane at its end. The pane is as high as what is in it, and stands where the card of a second page in a
 * [NockerlNavLine] stands. It keeps its own width all the way, so nothing in it breaks into other lines while it moves.
 *
 * @param wide how wide the pane is when there is room for it. The chat always keeps [CHAT_KEEPS]. In a window without any,
 *   the pane is on its way out.
 * @param keyboard the pane ends above that, as the message box does.
 */
internal class ProjectPageFrame(
    private val pane: ComingPane,
    private val wide: Dp?,
    private val insets: WindowInsets,
    private val keyboard: WindowInsets,
) : TakesAllRoom() {
    override fun MeasureScope.measure(
        measurables: List<List<Measurable>>,
        constraints: Constraints,
    ): MeasureResult {
        val (width, height) = widthIn(constraints) to heightIn(constraints)
        val (chats, panes) = measurables
        val free = AROUND_PANE.roundToPx()
        val isMirrored = layoutDirection == LayoutDirection.Rtl
        val end = if (isMirrored) insets.getLeft(this, layoutDirection) else insets.getRight(this, layoutDirection)
        val most = width - CHAT_KEEPS.roundToPx() - 2 * free - end
        val card = minOf((wide ?: PANE).roundToPx(), most).coerceAtLeast(0)
        val taken = ((card + 2 * free + end) * pane.part).roundToInt().takeIf { panes.isNotEmpty() } ?: 0
        val chat = chats.map { it.measure(Constraints.fixed(maxOf(0, width - taken), height)) }

        val above = maxOf(free, insets.getTop(this))
        val below = maxOf(free, insets.getBottom(this), keyboard.getBottom(this) + free)
        val room = Constraints(card, card, maxHeight = maxOf(0, height - above - below))
        val beside = panes.map { it.measure(room) }
        return layout(width, height) {
            for (one in chat) one.placeRelative(0, 0)
            for (one in beside) one.placeRelativeWithLayer(width - taken + free, above)
        }
    }
}

/** So wide the pane is in most windows. */
private val PANE = 400.dp

/** The chat never gets narrower than that. The pane gives way first. */
private val CHAT_KEEPS = 480.dp

/** What is free around the pane. */
private val AROUND_PANE = Space.space4

/** As the second page of a line, and as its names. */
private val PANE_COMES = spring<Float>(dampingRatio = 0.9f, stiffness = 380f, visibilityThreshold = 0.0005f)
