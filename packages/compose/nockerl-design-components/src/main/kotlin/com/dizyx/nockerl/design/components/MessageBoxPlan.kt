package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.animate
import androidx.compose.animation.core.spring
import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.focusable
import androidx.compose.foundation.interaction.DragInteraction
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.key
import androidx.compose.runtime.remember
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Modifier
import androidx.compose.ui.MotionDurationScale
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.PointerEventType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.CollectionInfo
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.collectionInfo
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.filterNotNull
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/** A step with a stable key of its own, so its row and its sign stay while its state changes. */
@Immutable
internal data class PlanStep(
    val key: String,
    val item: NockerlTodoItem,
)

/** What the tag on the line shows for a plan, and which step is active for scrolling. */
@Immutable
internal data class PlanSummary(
    val words: String,
    val said: String,
    val signState: NockerlTaskState,
    val steps: NockerlTaskSteps?,
    val waits: Boolean,
    /** Index of the running step, or of the first blocked step when none runs, or -1. */
    val activeIndex: Int,
)

/** Gives each step a stable key: its own `id`, or its label when `id` is omitted. */
internal fun planStepsOf(items: List<NockerlTodoItem>): List<PlanStep> {
    val seen = mutableMapOf<String, Int>()
    return items.map { item ->
        val base = item.id ?: item.label
        val count = seen[base] ?: 0
        seen[base] = count + 1
        PlanStep(key = if (count == 0) base else "$base\u0000$count", item = item)
    }
}

/** Counts the steps and derives the tag's sign, words, and spoken label. */
internal fun planSummaryOf(items: List<NockerlTodoItem>): PlanSummary {
    val total = items.size
    val done = items.count { it.state == NockerlTodoState.DONE }
    val runningAt = items.indexOfFirst { it.state == NockerlTodoState.RUNNING }
    if (runningAt >= 0) {
        val label = AnnotatedString(items[runningAt].label).asShown().said()
        return PlanSummary(
            words = "${runningAt + 1} of $total",
            said = "Plan, step ${runningAt + 1} of $total: $label",
            signState = NockerlTaskState.IN_PROGRESS,
            steps = NockerlTaskSteps(done = runningAt + 1, of = total),
            waits = false,
            activeIndex = runningAt,
        )
    }
    val blockedAt = items.indexOfFirst { it.state == NockerlTodoState.BLOCKED }
    if (blockedAt >= 0) {
        val label = AnnotatedString(items[blockedAt].label).asShown().said()
        return PlanSummary(
            words = "${blockedAt + 1} of $total",
            said = "Plan, step ${blockedAt + 1} of $total, blocked: $label",
            signState = NockerlTaskState.IN_PROGRESS,
            steps = NockerlTaskSteps(done = blockedAt + 1, of = total),
            waits = true,
            activeIndex = blockedAt,
        )
    }
    if (done == total) {
        return PlanSummary(
            words = "$total of $total",
            said = "Plan, $total of $total done",
            signState = NockerlTaskState.DONE,
            steps = null,
            waits = false,
            activeIndex = -1,
        )
    }
    return PlanSummary(
        words = "$done of $total",
        said = "Plan, $done of $total done",
        signState = NockerlTaskState.TODO,
        steps = null,
        waits = false,
        activeIndex = -1,
    )
}

/**
 * The plan of a session, one row per step. It hangs on the lower shoulder and comes out behind the message row.
 * When there are more steps than have room, it scrolls, opens with the active step in view (one step above it), and
 * follows until somebody scrolls it by hand.
 */
@Composable
internal fun PlanRows(state: MessageBoxState) {
    val isLive = state.isOpenFor(BoxContent.PLAN)
    val scrollState = rememberScrollState()
    val hold = remember(scrollState) { PlanScroll(scrollState) }
    FollowPlan(state, scrollState, hold, isLive)

    val liveCount = state.planRows.count { it.isThere }
    val quiet = if (isLive) Modifier else Modifier.clearAndSetSemantics {}
    val listSemantics =
        if (!isLive) {
            Modifier
        } else {
            Modifier.semantics {
                contentDescription = "Plan"
                collectionInfo = CollectionInfo(rowCount = liveCount, columnCount = 1)
            }
        }
    Box(modifier = Modifier.clipToBounds().then(quiet)) {
        Column(
            modifier =
                Modifier
                    .fillMaxWidth()
                    .graphicsLayer {
                        state.frame
                        translationY = state.behind
                    }.pointerInput(isLive) {
                        if (!isLive) return@pointerInput
                        awaitPointerEventScope {
                            while (true) {
                                val event = awaitPointerEvent(PointerEventPass.Initial)
                                if (event.type == PointerEventType.Scroll) hold.takeByHand()
                            }
                        }
                    }.onPreviewKeyEvent { event ->
                        if (isLive && event.type == KeyEventType.KeyDown && event.key in ScrollKeys) {
                            hold.takeByHand()
                        }
                        false
                    }.focusable(enabled = isLive && scrollState.maxValue > 0)
                    .verticalScroll(scrollState)
                    .then(listSemantics)
                    .padding(start = BESIDE_LIST, top = FREE_ABOVE, end = BESIDE_LIST),
        ) {
            for (row in state.planRows) key(row.item.key) { PlanRow(state, row, isLive) }
        }
    }
}

@Composable
private fun PlanRow(
    state: MessageBoxState,
    row: LineRowState<PlanStep>,
    isLive: Boolean,
) {
    val step = row.item.item
    val (signState, waits) = step.state.sign()
    val muted = step.state == NockerlTodoState.DONE || step.state == NockerlTodoState.PENDING
    val words = remember(step.label) { AnnotatedString(step.label).asShown() }
    val detail = remember(step.detail) { step.detail?.let { AnnotatedString(it).asShown() } }
    val said = listOfNotNull("${step.state.word()}: ${words.said()}", detail?.said()).joinToString()
    BoxListRow(
        state = state,
        rows = state.planRows,
        row = row,
        tag = state.plan,
        isLive = isLive,
        minHeight = PLAN_ROW_MIN,
        words = words,
        said = said,
        detail = detail,
        muted = muted,
        sign = {
            NockerlTaskSign(
                state = signState,
                steps = STEP_PEAK.takeIf { signState == NockerlTaskState.IN_PROGRESS },
                waits = waits,
                size = NockerlTaskSignSize.SM,
                contentDescription = null,
            )
        },
    )
}

/** Keeps the active step in view on open and follows as the next step begins, until somebody scrolls by hand. */
@Composable
private fun FollowPlan(
    state: MessageBoxState,
    scrollState: ScrollState,
    hold: PlanScroll,
    isOpen: Boolean,
) {
    val above = with(LocalDensity.current) { FREE_ABOVE.toPx() }
    LaunchedEffect(hold, isOpen) {
        if (!isOpen) return@LaunchedEffect
        scrollState.interactionSource.interactions.collect { interaction ->
            if (interaction is DragInteraction.Start) hold.takeByHand()
        }
    }
    // A screen reader scrolls without a finger, a wheel or a key.
    LaunchedEffect(hold, isOpen) {
        if (isOpen) snapshotFlow { scrollState.value to scrollState.maxValue }.collect { hold.sees(it) }
    }
    LaunchedEffect(hold, isOpen) {
        hold.reset()
        if (!isOpen) return@LaunchedEffect

        suspend fun targetOf(index: Int) =
            snapshotFlow { targetScrollOf(state, scrollState, index, above) }.filterNotNull().first()

        var last = state.planActiveIndex
        hold.goTo(if (last < 0) 0 else targetOf(last))
        snapshotFlow { state.planActiveIndex }.collect { active ->
            if (active == last) return@collect
            last = active
            if (active >= 0 && !hold.isHeld) hold.follow(this, targetOf(active))
        }
    }
}

/** Who scrolls the list: the plan, or somebody by hand. It is no state, so scrolling draws nothing anew. */
private class PlanScroll(
    private val list: ScrollState,
) {
    /** Somebody has scrolled, so the list stays where it is until it opens again. */
    var isHeld = false
        private set
    private var isFollowing = false
    private var before = 0 to 0
    private var glide: Job? = null

    fun takeByHand() {
        isHeld = true
        glide?.cancel()
    }

    fun reset() {
        glide?.cancel()
        isHeld = false
        before = list.value to list.maxValue
    }

    /** Whatever moves the list while the plan does not is somebody's hand. */
    fun sees(now: Pair<Int, Int>) {
        if (!isFollowing && isByHand(before.first, before.second, now.first, now.second)) takeByHand()
        before = now
    }

    suspend fun goTo(target: Int) = byItself { list.scrollTo(target) }

    /** Glides there, as soon as a plan that became longer has room for it. */
    fun follow(
        scope: CoroutineScope,
        target: Int,
    ) {
        glide?.cancel()
        glide =
            scope.launch {
                snapshotFlow { list.maxValue }.first { it >= target }
                if (list.value == target) return@launch
                if ((coroutineContext[MotionDurationScale]?.scaleFactor ?: 1f) == 0f) return@launch goTo(target)
                byItself {
                    val start = list.value
                    list.scroll {
                        animate(start.toFloat(), target.toFloat(), animationSpec = FOLLOW) { at, _ ->
                            // The list may become shorter on the way. It never goes back for that.
                            val by = at.roundToInt() - list.value
                            if (if (target < start) by < 0 else by > 0) scrollBy(by.toFloat())
                        }
                    }
                }
            }
    }

    private inline fun byItself(scroll: () -> Unit) {
        isFollowing = true
        try {
            scroll()
        } finally {
            before = list.value to list.maxValue
            isFollowing = false
        }
    }
}

/** Resting scroll target so the active step stands in view with one step above it, ignoring outgoing rows. */
private fun targetScrollOf(
    state: MessageBoxState,
    scrollState: ScrollState,
    activeIndex: Int,
    free: Float,
): Int? {
    if (activeIndex < 0) return null
    val viewport = scrollState.viewportSize
    if (viewport <= 0) return null
    val stay = state.planRows.filter { it.isThere }
    val above = max(0, activeIndex - 1)
    if (above >= stay.size || stay.any { it.high.goal <= 0.0 }) return null
    val top = stay.take(above).sumOf { it.high.goal }.roundToInt()
    val total = (free + stay.sumOf { it.high.goal }).roundToInt()
    return min(max(0, total - viewport), top)
}

/**
 * Whether a hand has scrolled the list since the previous place. A plan that gets shorter pulls the list up by itself,
 * and that is nobody's hand.
 */
internal fun isByHand(
    beforeValue: Int,
    beforeMax: Int,
    nowValue: Int,
    nowMax: Int,
): Boolean {
    if (nowValue == beforeValue) return false
    val isPulledUp = nowMax < beforeMax && nowValue >= nowMax - 1 && nowValue < beforeValue
    return !isPulledUp
}

private fun NockerlTodoState.word(): String =
    when (this) {
        NockerlTodoState.DONE -> "Done"
        NockerlTodoState.RUNNING -> "In progress"
        NockerlTodoState.PENDING -> "Pending"
        NockerlTodoState.BLOCKED -> "Blocked"
    }

private fun NockerlTodoState.sign(): Pair<NockerlTaskState, Boolean> =
    when (this) {
        NockerlTodoState.DONE -> NockerlTaskState.DONE to false
        NockerlTodoState.RUNNING -> NockerlTaskState.IN_PROGRESS to false
        NockerlTodoState.PENDING -> NockerlTaskState.TODO to false
        NockerlTodoState.BLOCKED -> NockerlTaskState.IN_PROGRESS to true
    }

/** A step has no steps of its own, so a running or blocked row always stands at 0.62 of a mountain high. */
private val STEP_PEAK = NockerlTaskSteps(done = 3, of = 5)

/** Minimum row height for a plan step on Android, so a finger has 48. */
internal val PLAN_ROW_MIN = 48.dp

/** Smoothly glides to the next running step without overshooting. */
private val FOLLOW = spring<Float>(dampingRatio = 1f, stiffness = 300f)

private val ScrollKeys =
    setOf(Key.PageUp, Key.PageDown, Key.DirectionUp, Key.DirectionDown, Key.MoveHome, Key.MoveEnd)
