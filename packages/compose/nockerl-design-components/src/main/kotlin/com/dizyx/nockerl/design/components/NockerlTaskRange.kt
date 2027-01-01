package com.dizyx.nockerl.design.components

import androidx.compose.animation.animateColorAsState
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlColors

/**
 * A whole project as one line: mountains for what is done, a peak for each task that somebody works on, and the flat line for
 * what lies ahead. It is as wide as its place, and a picture: nobody can press anything in it.
 *
 * From three tasks on it says something, so an app shows it from there on. [NockerlTaskList] does that by itself.
 *
 * @param tasks the tasks, and the ones below them. Cancelled ones are not on the line.
 * @param modifier outer modifier.
 * @param more how many more there are that [tasks] does not have, like `NockerlTaskCounts(done = 240)`.
 */
@Composable
fun NockerlTaskRange(
    tasks: List<NockerlTask>,
    modifier: Modifier = Modifier,
    more: NockerlTaskCounts = NockerlTaskCounts(),
) {
    val colors = LocalNockerlColors.current
    val all = remember(tasks, more) { TasksToShow.of(tasks, more) }
    val said = remember(tasks, more) { countOf(tasks, more).said(waiting = countWaiting(tasks)) }
    val line = remember { LineOfTasks(all) }
    LaunchedEffect(line, all) { line.goTo(all) }
    val worked =
        animateColorAsState(
            targetValue = if (all.running.isEmpty()) colors.onCardMuted else colors.accentPrimary,
            animationSpec = TURNS,
            label = "nockerlTaskRange",
        )
    val density = LocalDensity.current.density
    val path = remember { Path() }
    Spacer(
        modifier
            .semantics {
                if (said.isNotEmpty()) {
                    contentDescription = said
                    role = Role.Image
                }
            }.fillMaxWidth()
            .height(TasksOnLine.HIGH.dp)
            .onSizeChanged { line.fitsInto(it.width / density) }
            .drawBehind { with(line) { draw(path, colors, worked.value) } },
    )
}

/** Something on the line of a project. */
private sealed interface RangePart {
    /** The line itself: how small its peaks are, where the work ends, and where what is to do ends. */
    data object Line : RangePart

    /** Where it stands, and how high it is. */
    data class Mountain(
        val at: Int,
    ) : RangePart

    /** Where it stands, how high it is, and how much of its dot and of its yellow there is, from 0 to 100. */
    data class Peak(
        val id: String,
    ) : RangePart
}

/** The line of a project while it moves. Everything on it is in dp. */
@Stable
private class LineOfTasks(
    private var all: TasksToShow,
) {
    /** What comes rises where it belongs, and what goes sinks where it stands. */
    private val things = Follows<RangePart> { (x) -> listOf(x, 0f, 0f, 0f) }
    private var wide by mutableFloatStateOf(0f)

    /** Another width is simply there. Otherwise all of it would limp behind the edge of a window. */
    fun fitsInto(wide: Float) {
        this.wide = wide
        things.areAt(places())
    }

    suspend fun goTo(all: TasksToShow) {
        this.all = all
        if (wide > 0) things.goTo(places())
    }

    private fun places(): Map<RangePart, List<Float>> {
        val line = TasksOnLine.of(all, wide.toDouble())

        fun numbers(vararg all: Double) = all.map { it.toFloat() }
        val ahead = if (all.backlog > 0) line.todo else wide.toDouble()
        return buildMap {
            put(RangePart.Line, numbers(line.small, line.worked, ahead, 0.0))
            for ((at, one) in line.mountains.withIndex()) {
                put(RangePart.Mountain(at), numbers(one.x, one.high, 0.0, 0.0))
            }
            for (one in line.peaks) {
                val (dot, yellow) = listOf(one.isReview, one.waits).map { if (it) 100.0 else 0.0 }
                put(RangePart.Peak(one.id), numbers(one.x, one.high, dot, yellow))
            }
        }
    }

    /** One peak right now. */
    private class PeakNow(
        val x: Float,
        val high: Float,
        val dot: Float,
        val yellow: Float,
    ) {
        private val half = TasksOnLine.PEAK.toFloat() * high
        val left = Offset(x - half, TasksOnLine.BASE)
        val tip = Offset(x, TasksOnLine.BASE - high)
        val right = Offset(x + half, TasksOnLine.BASE)
    }

    fun DrawScope.draw(
        path: Path,
        colors: NockerlColors,
        ink: Color,
    ) {
        if (wide <= 0) return
        val now = things.now
        val (small, worked, todo) = now[RangePart.Line] ?: return
        val faces = colors.mountainFaces()
        for ((x, high) in now.filterKeys { it is RangePart.Mountain }.values.sortedBy { it.first() }) {
            if (high <= 0) continue
            drawMountain(path, faces, Offset(x, TasksOnLine.BASE), high, TasksOnLine.MOUNTAIN.toFloat() * high)
        }
        val peaks =
            now
                .filterKeys { it is RangePart.Peak }
                .values
                .map { (x, high, dot, yellow) ->
                    PeakNow(x, maxOf(0f, high), dot / 100, (yellow / 100).coerceIn(0f, 1f))
                }.sortedBy { it.x }

        fun flat(
            from: Float,
            to: Float,
        ) = listOf(Offset(from, TasksOnLine.BASE), Offset(to, TasksOnLine.BASE))

        if (all.backlog > 0) stroke(path, colors.onCardMuted, listOf(flat(todo, wide)), isInPieces = true)
        if (todo - worked > NOTHING) stroke(path, colors.onCard, listOf(flat(worked, todo)))
        if (worked > 0) stroke(path, ink, lineAlong(peaks, worked))
        for (peak in peaks) {
            // Its feet lie on the line, one wide, so that nothing is open where both meet.
            val feet = Offset(1f, 0f)
            val whole = listOf(peak.left - feet, peak.left, peak.tip, peak.right, peak.right + feet)
            if (peak.yellow > 0) stroke(path, colors.statusWarning.copy(alpha = peak.yellow), listOf(whole))
            val seen = softly((peak.high / (TasksOnLine.HIGHEST * small)), from = 0.5, to = 0.95).toFloat()
            val radius = maxOf(1.5f, 2.4f * small) * peak.dot * seen
            if (radius <= NOTHING) continue
            drawCircle(
                color = lerp(colors.accentPrimary, colors.statusWarning, peak.yellow),
                radius = radius * density,
                center = Offset(peak.x, TasksOnLine.BASE - 9 * maxOf(0.62f, small)) * density,
            )
        }
    }

    /**
     * The line from its beginning to the end of the work, in as many pieces as it has. It leaves out a peak that is yellow, because
     * at the edges of a line one sees what lies below it.
     */
    private fun lineAlong(
        peaks: List<PeakNow>,
        worked: Float,
    ): List<List<Offset>> {
        val pieces = mutableListOf(mutableListOf(Offset(0f, TasksOnLine.BASE)))
        for (peak in peaks) {
            pieces.last() += peak.left
            if (peak.yellow == 1f) {
                pieces += mutableListOf(peak.right)
            } else {
                pieces.last() += listOf(peak.tip, peak.right)
            }
        }
        pieces.last() += Offset(worked, TasksOnLine.BASE)
        return pieces
    }

    private fun DrawScope.stroke(
        path: Path,
        ink: Color,
        pieces: List<List<Offset>>,
        isInPieces: Boolean = false,
    ) {
        path.rewind()
        for (piece in pieces) path.goAlong(piece, density)
        val gaps = if (isInPieces) PathEffect.dashPathEffect(floatArrayOf(3 * density, 3.2f * density)) else null
        drawPath(path, ink, style = Stroke(LINE * density, miter = SIGN_MITER, pathEffect = gaps))
    }

    private companion object {
        /** How thick the line is. */
        const val LINE = 1.6f

        /** Nobody sees so little. */
        const val NOTHING = 0.05f
    }
}
