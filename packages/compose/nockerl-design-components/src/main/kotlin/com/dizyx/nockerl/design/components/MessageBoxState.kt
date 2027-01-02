package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.runtime.snapshots.SnapshotStateList
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.MotionDurationScale
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.unit.IntSize
import kotlinx.coroutines.flow.first
import kotlin.coroutines.coroutineContext
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/**
 * The box around the message row: what it shows, and where everything is right now. **One clock moves all of it,** so
 * nothing has to wait for something else, and the edge is always as high as what stands below it.
 *
 * Whoever draws reads [frame], and whoever measures what is in the box reads [contentFrame]. Nothing is composed again
 * meanwhile.
 */
@Stable
internal class MessageBoxState(
    says: OnLine,
    open: BoxContent?,
) {
    /** The tags, from the start of the line to its end. A notice stands in the place of what runs. */
    val question = TagState(says.question)
    val plan = TagState(says.steps.takeIf { it.isNotEmpty() }?.let(::planSummaryOf))
    val running = TagState(says.running?.takeIf { says.jobs.isNotEmpty() && says.notice == null })
    val notice = TagState(says.notice)
    val stop = TagState(says.stop)
    private val tags = listOf(question, plan, running, notice, stop)

    /** The field where somebody writes. */
    val field = FocusRequester()

    /** The jobs and the plan steps in their lists, also the ones that are just going. */
    val rows = mutableStateListOf<LineRowState<NockerlRunningJob>>()
    val planRows = mutableStateListOf<LineRowState<PlanStep>>()
    private var lastPlanItems: List<NockerlTodoItem> = says.steps

    /** How high the question is, and all of the notice. The next one can be higher, or lower. */
    val asked = Measured()
    val told = Measured()
    private val alone = listOf(asked, told)

    /** What it should be open for. */
    private var open by mutableStateOf(open.takeIf(says::has))

    /** What stands in the box, also while it closes, and what was there before, while the two change over. */
    var content by mutableStateOf(this.open ?: BoxContent.JOBS)
        private set
    var before by mutableStateOf<BoxContent?>(null)
        private set
    private val change = Moving(1.0)

    val heights = EdgeHeights(this.open != null)

    var frame by mutableLongStateOf(0L)
        private set
    var contentFrame by mutableLongStateOf(0L)
        private set

    private var seesContent by mutableStateOf(heights.tag.at > 0)

    /** How large the message row is, and how high what stands above it in the box, in pixels. */
    private var row by mutableStateOf(IntSize.Zero)
    var lift by mutableIntStateOf(0)
        private set
    private var density = 1.0

    /** How high each list can be at most, in pixels. With more in it, it scrolls. */
    private var mostForJobs by mutableIntStateOf(0)
    private var mostForPlan by mutableIntStateOf(0)

    /** Whether it should be open, and for what. */
    val isOpen: Boolean get() = open != null

    /** The tag for which the box is open, or `null` when closed. */
    val openTag: TagState<*>? get() = open?.let(::tagOf)

    /** Index of the active plan step (running, or first blocked when none runs), or -1. */
    val planActiveIndex: Int get() = plan.says?.activeIndex ?: -1

    /**
     * How high what stands above the message row is when nothing moves any more, in pixels. `null` as long as nobody has
     * measured that.
     */
    val goesTo: Int?
        get() =
            when (open) {
                null -> 0.0
                BoxContent.QUESTION -> asked.goalFor(question.says)
                BoxContent.PLAN -> listGoesTo(planRows, mostForPlan)
                BoxContent.NOTICE -> told.goalFor(notice.says)
                BoxContent.JOBS -> listGoesTo(rows, mostForJobs)
            }?.roundToInt()

    /** A row that is just going does not count any more. */
    private fun <T> listGoesTo(
        list: List<LineRowState<T>>,
        most: Int,
    ): Double? {
        val high = list.filter { it.isThere }.map { it.high.goal }
        if (high.isEmpty() || high.any { it <= 0 }) return null
        val all = high.sum() + FREE_ABOVE.value * density
        return min(all, most.toDouble())
    }

    fun isOpenFor(content: BoxContent): Boolean = open == content

    /** Whether something is seen above the message row, and whether it is this. */
    val hasContent: Boolean get() = isOpen || seesContent

    fun shows(content: BoxContent): Boolean = hasContent && (content == this.content || content == before)

    /** With a tag, the box draws its ground and its edge by itself. */
    val hasEdge: Boolean get() = tags.any { it.exists }

    /** How much of the tags is there, so that what stands above the box makes room for them. */
    val tagsPart: Double get() = tags.maxOf { it.part }

    init {
        for (job in says.jobs) rows += LineRowState(job, part = 1.0)
        for (step in planStepsOf(says.steps)) planRows += LineRowState(step, part = 1.0)
    }

    /** Takes over what the app says. What is gone keeps its place until it has closed up. */
    fun show(
        says: OnLine,
        open: BoxContent?,
    ) {
        question.show(says.question)
        showPlan(says.steps)
        running.show(says.running?.takeIf { says.jobs.isNotEmpty() }, isWanted = says.notice == null)
        notice.show(says.notice)
        stop.show(says.stop)
        syncRows(rows, says.jobs, idOf = { it.id }, animateIn = shows(BoxContent.JOBS))
        go(open.takeIf(says::has))
    }

    /** Skips identical steps so a parent recomposing during a long chat draws nothing anew. */
    private fun showPlan(steps: List<NockerlTodoItem>) {
        if (steps == lastPlanItems) return
        lastPlanItems = steps
        plan.show(steps.takeIf { it.isNotEmpty() }?.let(::planSummaryOf))
        syncRows(planRows, planStepsOf(steps), idOf = { it.key }, animateIn = shows(BoxContent.PLAN))
    }

    private fun <T> syncRows(
        list: SnapshotStateList<LineRowState<T>>,
        items: List<T>,
        idOf: (T) -> String,
        animateIn: Boolean,
    ) {
        for (row in list) row.isThere = items.any { idOf(it) == idOf(row.item) }
        if (!animateIn) list.removeAll { !it.isThere }
        var place = 0
        for (item in items) {
            val id = idOf(item)
            val now = list.indexOfFirst { idOf(it.item) == id }
            if (now >= 0) {
                list[now].item = item
                place = max(place, now + 1)
            } else {
                list.add(place++, LineRowState(item, part = if (animateIn) 0.0 else 1.0))
            }
        }
    }

    /** Opens the box, or closes it. An open one changes over, and can turn around meanwhile. */
    private fun go(to: BoxContent?) {
        if (to != null && to != content) {
            val turns = seesContent && to == before
            before = content.takeIf { seesContent }
            change.at =
                if (turns) {
                    1 - change.at
                } else if (seesContent) {
                    0.0
                } else {
                    1.0
                }
            change.speed = if (turns) -change.speed else 0.0
            content = to
        }
        open = to
    }

    /** How much of a content is there: all of it, unless one takes the place of the other right now. */
    fun part(of: BoxContent): Double =
        when (of) {
            content -> change.at
            before -> 1 - change.at
            else -> 0.0
        }

    fun tagOf(content: BoxContent): TagState<*> =
        when (content) {
            BoxContent.QUESTION -> question
            BoxContent.PLAN -> plan
            BoxContent.NOTICE -> notice
            BoxContent.JOBS -> running
        }

    /** How far the box is open for a tag, from 0 to 1. An arrow stands in the place of its time or its cross then. */
    fun isUpFor(tag: TagState<*>): Double =
        heights.tag.at * (BoxContent.entries.firstOrNull { tagOf(it) === tag }?.let(::part) ?: 0.0)

    fun widthOf(tag: TagState<*>): Double = tag.width(isUpFor(tag))

    /** Where a tag begins, in dp. "Stop" stands at the end of the line, the others beside each other at its start. */
    fun startOf(tag: TagState<*>): Double {
        if (tag === stop) return row.width / density - STOP_AT - widthOf(stop)
        // The next one makes room for it as soon as it is higher than the line.
        val earlier = tags.takeWhile { it !== tag }
        return earlier.fold(TAG_AT) { at, one -> at + (widthOf(one) + APART) * softly(one.part, 0.0, 0.3) }
    }

    fun measured(
        row: IntSize,
        lift: Int,
        mostForJobs: Int,
        mostForPlan: Int,
        density: Float,
    ) {
        this.row = row
        this.lift = lift
        this.mostForJobs = mostForJobs
        this.mostForPlan = mostForPlan
        this.density = density.toDouble()
    }

    /** Everything about the box for right now, in dp. */
    fun size() =
        BoxSize(
            width = row.width / density,
            height = row.height / density,
            lift = lift / density,
            // The tag that pulls the line up. While another one takes over, it goes over there.
            tagLeft = BoxContent.entries.sumOf { startOf(tagOf(it)) * part(it) },
            tagWidth = BoxContent.entries.sumOf { widthOf(tagOf(it)) * part(it) },
            round = ONE_LINE / 2,
        )

    /** How far up the edge is at one place, in pixels. */
    fun rise(at: Double): Float = (lift * heights.at(at, size())).toFloat()

    /** How far up its highest place is. */
    val highest: Float get() = (lift * heights.tag.at).toFloat()

    /** How far what stands in the box is still behind the message row. It hangs on the lower shoulder. */
    val behind: Float get() = (lift * (1 - heights.lowest)).toFloat()

    /** Puts whoever has a keyboard on a tag, or into the field when that is not there any more. */
    fun focusOn(tag: TagState<*>) {
        if (!(tag.isWanted && tag.focus.requestFocus())) field.requestFocus()
    }

    /** Runs for as long as the box is on the screen, and only works while something has to move. */
    suspend fun live() {
        while (true) {
            snapshotFlow { goals() }.first { !isStill() }
            var last: Long? = null
            while (!isStill()) {
                val speed = coroutineContext[MotionDurationScale]?.scaleFactor ?: 1f
                if (speed == 0f) break
                withFrameNanos { now ->
                    // After a pause it goes on from where it was.
                    advance(min(64.0, (now - (last ?: now)) / 1_000_000.0 / speed))
                    last = now
                }
            }
            withFrameNanos { rest() }
        }
    }

    private var left = 0.0

    private fun advance(milliseconds: Double) {
        left += milliseconds
        while (left >= 1) {
            step()
            left -= 1
        }
        changed()
    }

    /** One thousandth of a second further. */
    private fun step() {
        for (tag in tags) tag.step(waits(tag))
        val (jobsWait, stepsWait) = waits(rows) to waits(planRows)
        for (row in rows) row.step(row.isThere || jobsWait)
        for (row in planRows) row.step(row.isThere || stepsWait)
        heights.step(isOpen)
        alone.forEach { it.step() }
        change.step(1.0, COMES)
    }

    /** An open box closes first, and then its tag goes. */
    private fun waits(tag: TagState<*>): Boolean = tag === tagOf(content) && isUp

    /** When the last job or step is gone, the box closes with everything in it. */
    private fun waits(list: List<LineRowState<*>>): Boolean = isUp && list.none { it.isThere }

    private val isUp: Boolean get() = heights.tag.at >= CLOSED

    /** Nothing has to move any more. What waits stands still, too, and the box can stay open for as long as somebody wants. */
    private fun isStill(): Boolean =
        heights.isStill(isOpen) &&
            change.isStill(1.0) &&
            alone.all { it.isStill(0.5) } &&
            tags.all { it.isStill(waits(it)) } &&
            waits(rows).let { waits -> rows.all { it.isStill(it.isThere || waits) } } &&
            waits(planRows).let { waits -> planRows.all { it.isStill(it.isThere || waits) } }

    /** Everything is where it has to go. */
    private fun rest() {
        heights.rest(isOpen)
        change.rest(1.0)
        before = null
        alone.forEach { it.rest() }
        tags.forEach { it.rest(waits(it)) }
        rows.removeAll { !it.isThere }
        rows.forEach { it.rest() }
        planRows.removeAll { !it.isThere }
        planRows.forEach { it.rest() }
        changed()
        if (!shows(BoxContent.JOBS)) rows.forEach { it.forget() }
        if (!shows(BoxContent.PLAN)) planRows.forEach { it.forget() }
        if (!hasContent) alone.forEach { it.forget() }
    }

    private fun changed() {
        seesContent = heights.tag.at > 0.002
        frame++
        if (hasContent) contentFrame++
    }

    /** Whatever can start a movement. */
    private fun goals(): List<Any?> =
        listOf(open, content) + alone.map { it.goal } + tags.map { it.goals } +
            rows.map { Triple(it, it.isThere, it.high.goal) } +
            planRows.map { Triple(it, it.isThere, it.high.goal) }

    private companion object {
        /** So low the peak is when its tag begins to go. */
        const val CLOSED = 0.05

        /** How high the message row is with one line of text. */
        const val ONE_LINE = 68.0
    }
}

/** Where the first tag begins, in dp, and how far before the end the last one ends. There the round button begins. */
internal const val TAG_AT = 34.0
internal const val STOP_AT = 70.0

/** Between two tags. */
internal const val APART = 8.0

/** A row of a list (a job or a plan step), and how much of it is there. */
@Stable
internal class LineRowState<T>(
    item: T,
    part: Double,
) {
    var item by mutableStateOf(item)
    var isThere by mutableStateOf(true)

    /** Whether it shows all of its words, also when they have no room in one line. */
    var isInFull by mutableStateOf(false)

    /** How high it is with all that it shows, in pixels. */
    val high = Measured()
    private val part = Moving(part)

    val seen: Double get() = part.at.coerceIn(0.0, 1.0)
    val height: Double get() = high.at * part.at.coerceAtLeast(0.0)

    fun step(isThere: Boolean) {
        part.step(if (isThere) 1.0 else 0.0, if (isThere) COMES else GOES)
        high.step()
    }

    fun isStill(isThere: Boolean): Boolean = part.isStill(if (isThere) 1.0 else 0.0) && high.isStill(0.5)

    fun rest() {
        part.rest(1.0)
        high.rest()
    }

    /** The list is gone from the screen. */
    fun forget() {
        high.forget()
        isInFull = false
    }
}
