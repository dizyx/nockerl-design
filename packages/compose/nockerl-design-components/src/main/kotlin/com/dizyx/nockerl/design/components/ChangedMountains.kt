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
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlColors

/**
 * The picture above the files that have changed: a mountain for each of them on one line, the oldest at the left, and
 * the higher the more has changed in it. What is being written right now is a cyan peak at the end of the line, and
 * becomes a mountain when it is done. It is only a picture: a screen reader hears the sum above it.
 */
@Composable
internal fun ChangedMountains(
    files: List<NockerlChangedFile>,
    modifier: Modifier = Modifier,
) {
    val colors = LocalNockerlColors.current
    val line = remember { LineOfChanges(files) }
    LaunchedEffect(line, files) { line.goTo(files) }
    val ink =
        animateColorAsState(
            targetValue = if (files.any { it.isWriting }) colors.accentPrimary else colors.onCardMuted,
            animationSpec = TURNS,
            label = "nockerlChangesLine",
        )
    val density = LocalDensity.current.density
    val path = remember { Path() }
    Spacer(
        modifier
            .clearAndSetSemantics {}
            .fillMaxWidth()
            .height(ChangesOnLine.HIGH.dp)
            .onSizeChanged { line.fitsInto(it.width / density) }
            .drawBehind { with(line) { draw(path, colors, ink.value) } },
    )
}

/** Something on the line of changed files. */
private sealed interface ChangePart {
    /** How wide a peak is for each dp of its height, times 100. */
    data object Slope : ChangePart

    /** One file: where it stands, how high it is, and how much of it is a peak, from 0 to 100. */
    data class File(
        val id: String,
    ) : ChangePart
}

/** The line of changed files while it moves. Everything on it is in dp. */
@Stable
private class LineOfChanges(
    private var files: List<NockerlChangedFile>,
) {
    /** What comes rises where it belongs, and what goes sinks where it stands. */
    private val things = Follows<ChangePart> { (x, _, peak) -> listOf(x, 0f, peak) }
    private var wide by mutableFloatStateOf(0f)

    /** Another width is simply there. Otherwise all of it would limp behind the edge of a window. */
    fun fitsInto(wide: Float) {
        if (this.wide == wide) return
        this.wide = wide
        if (wide > 0f) things.areAt(places())
    }

    suspend fun goTo(files: List<NockerlChangedFile>) {
        this.files = files
        if (wide > 0f) things.goTo(places())
    }

    private fun places(): Map<ChangePart, List<Float>> {
        val line = ChangesOnLine.of(files, wide.toDouble())
        return buildMap {
            put(ChangePart.Slope, listOf((100.0 * line.slope).toFloat(), 0f, 0f))
            for (one in line.done) {
                put(ChangePart.File(one.id), listOf(one.x.toFloat(), one.high.toFloat(), 0f))
            }
            for (one in line.writing) {
                put(ChangePart.File(one.id), listOf(one.x.toFloat(), one.high.toFloat(), 100f))
            }
        }
    }

    private class Shown(
        val x: Float,
        val mountain: Float,
        val peak: Float,
    )

    fun DrawScope.draw(
        path: Path,
        colors: NockerlColors,
        ink: Color,
    ) {
        if (wide <= 0f) return
        val now = things.now
        val slope = (now[ChangePart.Slope]?.firstOrNull() ?: return) / 100f
        val all =
            now.entries.mapNotNull { (key, values) ->
                if (key !is ChangePart.File) return@mapNotNull null
                val high = maxOf(0f, values[1])
                val part = (values[2] / 100f).coerceIn(0f, 1f)
                Shown(values[0], mountain = high * (1f - part), peak = high * part)
            }
        val faces = colors.mountainFaces()
        // A low one stands in front of a high one, or nobody would see it.
        for (one in all.filter { it.mountain > NOTHING }.sortedByDescending { it.mountain }) {
            val half = TasksOnLine.MOUNTAIN.toFloat() * one.mountain
            drawMountain(path, faces, Offset(one.x, ChangesOnLine.BASE), one.mountain, half)
        }
        val points = mutableListOf(Offset(0f, ChangesOnLine.BASE))
        for (one in all.filter { it.peak > NOTHING }.sortedBy { it.x }) {
            val half = one.peak * slope
            points += Offset(one.x - half, ChangesOnLine.BASE)
            points += Offset(one.x, ChangesOnLine.BASE - one.peak)
            points += Offset(one.x + half, ChangesOnLine.BASE)
        }
        points += Offset(wide, ChangesOnLine.BASE)
        path.rewind()
        path.goAlong(points, density)
        drawPath(path, ink, style = Stroke(LINE * density, miter = SIGN_MITER))
    }

    private companion object {
        /** How thick the line is. */
        const val LINE = 1.6f

        /** Nobody sees so little. */
        const val NOTHING = 0.05f
    }
}
