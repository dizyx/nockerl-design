package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animate
import androidx.compose.animation.core.spring
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.layout.layout
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection

/** One entry of a row, also while it comes or goes. */
@Stable
internal class RowEntry<T>(
    val id: String,
    item: T,
    part: Float,
) {
    var item by mutableStateOf(item)

    /** Whether the app still wants it. When not, it is on its way out, and nobody can click on it any more. */
    var isWanted by mutableStateOf(true)

    /** How much of its room it has: nothing at 0, and all of it at 1. */
    var part by mutableFloatStateOf(part)
        private set
    private var speed = 0f

    /** What [part] becomes. */
    val goal: Float get() = if (isWanted) 1f else 0f
    val isMoving by derivedStateOf { this.part != goal }

    /** Whether all of it is there. One that has gone isn't, also in the last picture before the row forgets it. */
    val isWhole by derivedStateOf { isWanted && this.part == 1f }

    /** Whoever changes his mind in between sees it turn around, so its speed counts, too. */
    suspend fun goesThere() {
        if (!isMoving) return
        animate(part, goal, speed, COMES_AND_GOES) { now, faster ->
            part = now.coerceIn(0f, 1f)
            speed = faster
        }
        speed = 0f
    }
}

/**
 * The entries of a row that can come and go. What comes grows into its place, and what goes gives its place back. So nothing
 * jumps. The entries of the beginning are simply there.
 *
 * @param most when more than these come and go at once, they are simply there or gone.
 */
@Stable
internal class ComesAndGoes<T>(
    wanted: List<T>,
    private val most: Int = Int.MAX_VALUE,
    private val idOf: (T) -> String,
) {
    private var wanted by mutableStateOf(wanted)

    /** What is to be drawn: what the app wants, and what is on its way out. */
    var seen by mutableStateOf(wanted.map { RowEntry(idOf(it), it, part = 1f) })
        private set
    val isMoving: Boolean get() = seen.any { it.isMoving }

    /** The app wants these now. Items matching [skip] start at full size (animated externally). */
    fun want(
        items: List<T>,
        skip: (String) -> Boolean = { false },
    ) {
        if (items == wanted) return
        wanted = items
        val known = seen.associateBy { it.id }
        val ids = items.mapTo(mutableSetOf(), idOf)
        val areMany = ids.count { it !in known } + seen.count { it.isWanted && it.id !in ids } > most
        val now =
            items.map { item ->
                val id = idOf(item)
                known[id] ?: RowEntry(id, item, part = if (areMany || skip(id)) 1f else 0f)
            }
        now.zip(items) { entry, item -> entry.item = item }
        seen = (if (areMany) now else keepsGone(seen, now) { it.id }).onEach { it.isWanted = it.id in ids }
    }

    /** It has given back all of its room. */
    fun forget(entry: RowEntry<T>) {
        if (!entry.isWanted) seen = seen - entry
    }
}

/**
 * What one sees after a change: all of [now], and whoever of [before] is no longer in it. He stays behind the one who stood
 * before him, until he has really gone.
 */
internal fun <T> keepsGone(
    before: List<T>,
    now: List<T>,
    idOf: (T) -> String,
): List<T> {
    val all = now.toMutableList()
    var place = -1
    for (one in before) {
        val at = all.indexOfFirst { idOf(it) == idOf(one) }
        place = if (at >= 0) at else place + 1
        if (at < 0) all.add(place, one)
    }
    return all
}

@Composable
internal fun <T> rememberComesAndGoes(
    wanted: List<T>,
    most: Int = Int.MAX_VALUE,
    skip: (String) -> Boolean = { false },
    idOf: (T) -> String,
): ComesAndGoes<T> = remember { ComesAndGoes(wanted, most, idOf) }.also { it.want(wanted, skip) }

/** Lets one of them come or go. Each one needs it, below its key. */
@Composable
internal fun <T> ComesAndGoes<T>.Moves(entry: RowEntry<T>) =
    LaunchedEffect(entry, entry.isWanted) {
        entry.goesThere()
        forget(entry)
    }

/**
 * An entry while it comes or goes. It keeps its size, and is cut off where the next one begins. How much room it has there
 * is up to the row.
 *
 * @param gap so much is free behind it.
 * @param around so far something reaches beyond it, like its shadow.
 */
internal fun Modifier.comesAndGoes(
    entry: RowEntry<*>,
    gap: Dp,
    around: Dp,
): Modifier {
    if (entry.isWhole) return this
    return this
        .then(if (entry.isWanted) Modifier else Modifier.clearAndSetSemantics {})
        // All of it fades as one picture, and its shadow has room in that.
        .layout { measurable, space ->
            val picture = measurable.measure(space)
            val more = around.roundToPx()
            layout(picture.width - 2 * more, picture.height - 2 * more) {
                picture.placeWithLayer(-more, -more) { alpha = entry.part }
            }
        }.drawWithContent {
            val more = around.toPx()
            val end = more + (size.width - 2 * more + gap.toPx()) * entry.part
            val isMirrored = layoutDirection == LayoutDirection.Rtl
            clipRect(left = if (isMirrored) size.width - end else 0f, right = if (isMirrored) size.width else end) {
                this@drawWithContent.drawContent()
            }
        }.layout { measurable, space ->
            val one = measurable.measure(space)
            val more = around.roundToPx()
            layout(one.width + 2 * more, one.height + 2 * more) { one.place(more, more) }
        }
}

/** It is there after a quarter of a second, as what unfolds, and never goes too far. */
private val COMES_AND_GOES = spring(Spring.DampingRatioNoBouncy, stiffness = 600f, visibilityThreshold = 0.001f)
