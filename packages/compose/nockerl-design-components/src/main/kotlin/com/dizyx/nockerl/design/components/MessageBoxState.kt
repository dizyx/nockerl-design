package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Immutable
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.MotionDurationScale
import androidx.compose.ui.unit.IntSize
import kotlinx.coroutines.flow.first
import kotlin.coroutines.coroutineContext
import kotlin.math.max
import kotlin.math.min

/**
 * The box around the message row: what it shows, and where everything is right now. **One clock moves all of it,** so
 * nothing has to wait for something else, and the edge is always as high as the rows below it.
 *
 * Whoever draws reads [frame], and whoever measures a row reads [rowsFrame]. Nothing is composed again meanwhile.
 */
@Stable
internal class MessageBoxState(
    running: NockerlRunning?,
    stop: StopReply?,
    isOpen: Boolean,
) {
    /** What the two tags say. One that goes still says what it said, until nobody sees it any more. */
    var says by mutableStateOf(running)
        private set
    var stopSays by mutableStateOf(stop)
        private set

    /** Also the ones that are just going. */
    val rows = mutableStateListOf<JobState>()

    /** Whether it should be open. */
    var isOpen by mutableStateOf(isOpen)

    /** Whether a reply runs that one can stop. */
    var canStop by mutableStateOf(stop != null)
        private set

    val heights = EdgeHeights(isOpen && !running?.jobs.isNullOrEmpty())

    /** The tag for what runs, at the start of the edge, and the one with "Stop", at its end. */
    val tag = TagState(isThere = !running?.jobs.isNullOrEmpty())
    val stop = TagState(isThere = stop != null)

    var frame by mutableLongStateOf(0L)
        private set
    var rowsFrame by mutableLongStateOf(0L)
        private set

    /** How large the message row is, and how high the list, in pixels. The box gets higher by as much as that. */
    var row by mutableStateOf(IntSize.Zero)
    var lift by mutableIntStateOf(0)

    private var seesList by mutableStateOf(heights.tag.at > 0)

    /** Whether something runs. */
    val hasJobs: Boolean get() = rows.any { it.isThere }
    private val goesUp: Boolean get() = isOpen && hasJobs

    /** Whether each of them exists, also while it is just coming or going. */
    val hasTag: Boolean get() = hasJobs || tag.isSeen
    val hasStop: Boolean get() = canStop || stop.isSeen
    val hasList: Boolean get() = goesUp || seesList

    /** With a tag, the box draws its ground and its edge by itself. */
    val hasEdge: Boolean get() = hasTag || hasStop

    init {
        for (job in running?.jobs.orEmpty()) rows += JobState(job, part = 1.0)
    }

    /** Takes over what the app says. A job that is gone keeps its row until that has closed up. */
    fun show(
        running: NockerlRunning?,
        stop: StopReply?,
    ) {
        canStop = stop != null
        if (stop != null) stopSays = stop
        val jobs = running?.jobs.orEmpty()
        if (jobs.isNotEmpty()) says = running
        for (row in rows) row.isThere = jobs.any { it.id == row.job.id }
        var place = 0
        for (job in jobs) {
            val now = rows.indexOfFirst { it.job.id == job.id }
            if (now >= 0) {
                rows[now].job = job
                place = max(place, now + 1)
            } else {
                rows.add(place++, JobState(job, part = 0.0))
            }
        }
    }

    /** How wide the tag is right now, in dp. */
    fun tagWidth(): Double = tag.width(heights.tag.at)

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
        val jobs = hasJobs
        heights.step(goesUp)
        for (row in rows) row.step(isThere = row.stays(jobs))
        // An open box closes first, and then its tag goes.
        tag.step(isThere = jobs || heights.tag.at >= CLOSED)
        stop.step(canStop)
    }

    /** When the last job is gone, the box closes with everything in it. */
    private fun JobState.stays(jobs: Boolean): Boolean = isThere || !jobs && heights.tag.at > CLOSED

    private fun isStill(): Boolean =
        heights.isStill(goesUp) && tag.isStill(hasJobs) && stop.isStill(canStop) && rows.all { it.isStill() }

    /** Everything is where it has to go. */
    fun rest() {
        heights.rest(goesUp)
        tag.rest(hasJobs)
        stop.rest(canStop)
        rows.removeAll { !it.isThere }
        for (row in rows) row.rest()
        changed()
        if (!hasList) for (row in rows) row.forget()
    }

    private fun changed() {
        seesList = heights.tag.at > 0.002
        frame++
        if (hasList) rowsFrame++
    }

    /** Whatever can start a movement. */
    private fun goals(): List<Any?> =
        listOf(goesUp, hasJobs, canStop, tag.goals(), stop.goals()) + rows.map { Triple(it, it.isThere, it.natural) }

    private companion object {
        /** So low the peak is when the tag begins to go. */
        const val CLOSED = 0.05
    }
}

/** "Stop" in the edge, while a reply runs. */
@Immutable
internal data class StopReply(
    val isStopping: Boolean,
    val onStop: () -> Unit,
)

/** A row of the list, and how much of it is there. */
@Stable
internal class JobState(
    job: NockerlRunningJob,
    part: Double,
) {
    var job by mutableStateOf(job)
    var isThere by mutableStateOf(true)

    /** Whether it shows all of its words, also when they have no room in one line. */
    var isInFull by mutableStateOf(false)

    /** How high it wants to be, in pixels. It is not known before it is on the screen. */
    var natural by mutableIntStateOf(0)
        private set
    private val high = Moving(0.0)
    private val part = Moving(part)

    val seen: Double get() = part.at.coerceIn(0.0, 1.0)
    val height: Double get() = high.at * part.at.coerceAtLeast(0.0)

    /** The first time it only takes over the height. When it changes later, it moves there. */
    fun measured(height: Int) {
        if (natural == 0) high.rest(height.toDouble())
        natural = height
    }

    fun step(isThere: Boolean) {
        part.step(if (isThere) 1.0 else 0.0, if (isThere) COMES else GOES)
        high.step(natural.toDouble(), if (natural > high.at) COMES else GOES)
    }

    fun isStill(): Boolean = part.isStill(if (isThere) 1.0 else 0.0) && high.isStill(natural.toDouble(), close = 0.5)

    fun rest() {
        part.rest(if (isThere) 1.0 else 0.0)
        high.rest(natural.toDouble())
    }

    /** The list is gone from the screen. */
    fun forget() {
        natural = 0
        isInFull = false
    }
}

/** A tag in the edge. It grows out of it, first as a point, and goes back into it in the same way. */
@Stable
internal class TagState(
    isThere: Boolean,
) {
    private val there = Moving(if (isThere) 1.0 else 0.0)

    /** How wide it is with its words, closed and open, in dp. */
    private val closed = Width()
    private val open = Width()

    /** Whether somebody can see it. */
    var isSeen by mutableStateOf(isThere)
        private set

    /** How much of it is there: 0 is nothing but the edge, and 1 all of it. */
    val part: Double get() = there.at.coerceIn(0.0, 1.0)

    /** The words come last, when they have room. */
    val words: Double get() = softly(there.at, 0.6, 1.0)

    /** @param isOpen how far the box is open. Not every tag changes with that. */
    fun width(isOpen: Double = 0.0): Double {
        val whole = closed.now.at + (open.now.at - closed.now.at) * softly(isOpen, 0.05, 0.85)
        return POINT + (whole - POINT) * softly(there.at, 0.15, 0.95)
    }

    fun measured(
        closed: Double,
        open: Double = closed,
    ) {
        this.closed.measured(closed)
        this.open.measured(open)
    }

    fun step(isThere: Boolean) {
        there.step(if (isThere) 1.0 else 0.0, if (isThere) COMES else GOES)
        closed.step()
        open.step()
        isSeen = there.at > UNSEEN
    }

    fun isStill(isThere: Boolean): Boolean =
        there.isStill(if (isThere) 1.0 else 0.0) && closed.isStill() && open.isStill()

    fun rest(isThere: Boolean) {
        there.rest(if (isThere) 1.0 else 0.0)
        closed.rest(isThere)
        open.rest(isThere)
        isSeen = isThere
    }

    fun goals(): List<Any?> = listOf(closed.goal, open.goal)

    private companion object {
        /** How wide it is at first, as wide as it is high. */
        const val POINT = 22.0
        const val UNSEEN = 0.01
    }
}

/** How wide a tag is. When its words change, it gets there with a movement. */
@Stable
private class Width {
    var goal by mutableStateOf(0.0)
        private set
    val now = Moving(0.0)

    fun measured(width: Double) {
        if (goal == 0.0) now.rest(width)
        goal = width
    }

    fun step() = now.step(goal, if (goal > now.at) COMES else GOES)

    fun isStill(): Boolean = now.isStill(goal, close = 0.1)

    /** A tag that is gone from the screen has no width any more. The next one begins with its own. */
    fun rest(isThere: Boolean) {
        now.rest(goal)
        if (!isThere) goal = 0.0
    }
}
