package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.key
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasurePolicy
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.paneTitle
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.constrainHeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.offset
import androidx.compose.ui.unit.sp
import androidx.compose.ui.util.lerp
import com.dizyx.nockerl.design.tokens.FontSize
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlCard
import com.dizyx.nockerl.design.tokens.NockerlMotionEasing
import com.dizyx.nockerl.design.tokens.Space
import com.dizyx.nockerl.design.tokens.nockerlSurfaceGradient

/**
 * **A card beside a page, with a few pages of its own:** the tasks of a project, and its files. A word at its top leads to
 * each of them, and the open one is large. It is as wide as the place that it stands in, as high as what is in it, and
 * never higher than its place.
 *
 * [NockerlProjectPage] has one already. In a window without room for it, the same thing comes from below there.
 *
 * What has more to show than there is room for scrolls by itself, like a `LazyColumn`. So a long list costs nothing. With
 * the `end` that a page hears at the end of what scrolls, it goes on to the edge of the card, and its last row is free of
 * that.
 *
 * @param pages its pages, each with a word at the top. These are the `tools` of a [NockerlSessionChipsBar], so that both
 *   show the same ones. A single one is a title.
 * @param open the `id` of the open one.
 * @param modifier outer modifier.
 * @param onOpen somebody goes to another one, with its `id`.
 * @param onDismiss somebody puts it away, with the x. Without it, there is none.
 * @param back something of the open page is open itself, like one task. This word stands in place of all others then, and
 *   leads back: "Tasks".
 * @param onBack a tap on that word, and "Back" of the system. Without it, the system does what it always does.
 * @param actions more buttons in front of the x, like a plus.
 * @param page the page for an `id`, and how much has to be free at its `end`. Whoever comes back to one finds what it has
 *   remembered with `rememberSaveable`, like how far it was scrolled.
 */
@Composable
fun NockerlPane(
    pages: List<NockerlTool>,
    open: String,
    modifier: Modifier = Modifier,
    onOpen: (String) -> Unit = {},
    onDismiss: (() -> Unit)? = null,
    back: String? = null,
    onBack: (() -> Unit)? = null,
    actions: (@Composable RowScope.() -> Unit)? = null,
    page: @Composable (id: String, end: Dp) -> Unit,
) = CardOfPane(pages, open, onOpen, onDismiss, back, onBack, actions, page, Modifier, modifier)

/** @param keys for whatever the keyboard should come to first: the open word, or the way back. */
@Composable
internal fun CardOfPane(
    pages: List<NockerlTool>,
    open: String,
    onOpen: (String) -> Unit,
    onDismiss: (() -> Unit)?,
    back: String?,
    onBack: (() -> Unit)?,
    actions: (@Composable RowScope.() -> Unit)?,
    page: @Composable (id: String, end: Dp) -> Unit,
    keys: Modifier,
    modifier: Modifier = Modifier,
) = NockerlCard(
    modifier =
        modifier.fillMaxWidth().semantics {
            isTraversalGroup = true
            paneTitle = pages.joinToString { it.label }
        },
    gradient = nockerlSurfaceGradient(),
) {
    PaneInside(
        head = { PaneHead(pages, open, onOpen, back, onBack, actions, onDismiss, keys) },
        open = open,
        isBack = back != null,
        end = PANE_SIDE,
        page = page,
        modifier = Modifier.padding(HAIRLINE),
    )
}

/** What is in a pane, and also in the sheet that brings the same from below: its [head], and the open page. */
@Composable
internal fun PaneInside(
    head: @Composable () -> Unit,
    open: String,
    isBack: Boolean,
    end: Dp,
    page: @Composable (id: String, end: Dp) -> Unit,
    modifier: Modifier = Modifier,
) {
    val pages = rememberSaveableStateHolder()
    // Another page is often higher or lower. The lower edge goes there, and does not jump.
    val before = remember { HeightOfPane() }
    val from = remember(open, isBack) { before.now }
    val way = remember(open, isBack) { Animatable(if (from == null) 1f else 0f) }
    LaunchedEffect(way) { way.animateTo(1f, tween(TO_ANOTHER, easing = NockerlMotionEasing.standard)) }
    Layout(
        content = {
            Box { head() }
            Box(Modifier.padding(horizontal = PANE_SIDE)) {
                key(open) { pages.SaveableStateProvider(open) { page(open, end) } }
            }
        },
        modifier = modifier,
        measurePolicy = remember(way) { PaneLayout(before, from) { way.value } },
    )
}

/** How high the pane was when somebody has seen it last. */
private class HeightOfPane {
    var now: Int? = null
}

/**
 * The head, and below it the page, which gets what is left of the room.
 *
 * @param from how high it was with another page, and [way] how far it is from there to its own height.
 */
private class PaneLayout(
    private val height: HeightOfPane,
    private val from: Int?,
    private val way: () -> Float,
) : MeasurePolicy {
    override fun MeasureScope.measure(
        measurables: List<Measurable>,
        constraints: Constraints,
    ): MeasureResult {
        val free = constraints.copy(minHeight = 0)
        val head = measurables[0].measure(free)
        val page = measurables[1].measure(free.offset(vertical = -head.height))
        val all = head.height + page.height
        val now = constraints.constrainHeight(from?.let { lerp(it, all, way()) } ?: all)
        height.now = now
        return layout(maxOf(head.width, page.width), now) {
            head.placeRelative(0, 0)
            page.placeRelative(0, head.height)
        }
    }
}

/** The head of a pane: a word for each of its pages, or a way back in their place, and at the end its buttons. */
@Composable
internal fun PaneHead(
    pages: List<NockerlTool>,
    open: String,
    onOpen: (String) -> Unit,
    back: String?,
    onBack: (() -> Unit)?,
    actions: (@Composable RowScope.() -> Unit)?,
    onDismiss: (() -> Unit)? = null,
    keys: Modifier = Modifier,
) {
    val colors = LocalNockerlColors.current
    val ink = WordsInk(title = colors.accentPrimary, open = colors.accentPrimary, others = colors.onCardMuted)
    val words = remember(pages) { pages.map { NockerlPageWord(it.id, it.label, it.count) } }
    HeadOfPages(words, open, IN_PANE, ink, onOpen, back, onBack, keys = keys) {
        actions?.invoke(this)
        if (onDismiss != null) {
            NockerlIconButton(FineCrossSign, "Close", onDismiss, tint = colors.onCard, size = 44.dp)
        }
    }
}

/** The head is 72 high, and its words stand in the middle of that. They begin where the words of a row below them do. */
private val IN_PANE =
    HeadLook(
        above = 14.dp,
        below = 14.dp,
        words =
            WordsLook(
                open = FontSize.size32,
                others = FontSize.size20,
                baseline = 32.sp,
                start = Space.space6,
                end = Space.space3,
                between = Space.space2,
            ),
    )

/** So much is free beside what is in it, and below that. */
internal val PANE_SIDE = Space.space3

/** The edge of the card lies in it. */
private val HAIRLINE = 1.dp

/** So long the lower edge needs to the height of another page, in thousandths of a second. */
private const val TO_ANOTHER = 240
