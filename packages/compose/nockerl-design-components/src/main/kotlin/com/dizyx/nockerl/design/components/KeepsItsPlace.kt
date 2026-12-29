package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Composable
import androidx.compose.runtime.MutableState
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.nestedscroll.NestedScrollConnection
import androidx.compose.ui.input.nestedscroll.NestedScrollDispatcher
import androidx.compose.ui.input.nestedscroll.NestedScrollSource
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.boundsInWindow
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInWindow
import kotlin.math.abs

/**
 * For something in a list that opens and closes by a button. The button should stay below the finger. But
 * when something gets higher or lower, a list only keeps one end of it in its place, and the button can be
 * at the other one. Then this lets the list scroll along.
 *
 * A normal list keeps the beginning, and one that is built from the bottom up, like most chats, the end.
 * Which one it is in shows as soon as the height changes: either the top stays where it was, or it does not.
 */
internal class KeepsItsPlace(
    private val topStays: MutableState<Boolean?>,
) {
    private val scrolls = NestedScrollDispatcher()
    private var place: LayoutCoordinates? = null
    private var before: Pair<Float, Int>? = null
    private var isTopHidden = false

    val modifier: Modifier =
        Modifier
            .nestedScroll(object : NestedScrollConnection {}, scrolls)
            .onGloballyPositioned { now ->
                place = now
                val (top, height) = before ?: return@onGloballyPositioned
                if (now.size.height == height) return@onGloballyPositioned
                topStays.value = abs(now.positionInWindow().y - top) < 0.5f
                before = null
            }

    /** Before its height changes. */
    fun willChange() {
        topStays.value = null
        before = attached()?.let { it.positionInWindow().y to it.size.height }
    }

    /**
     * For a button at the end, before what is above it goes away. A normal list would keep what is at the
     * top of the screen, and that is somewhere in the middle of it. So it would go on to something far below.
     */
    fun willCloseAbove() {
        // Nobody has opened it by hand, so it is not known yet which end stays.
        if (topStays.value == null) willChange()
        isTopHidden = attached()?.let { it.boundsInWindow().top > it.positionInWindow().y } ?: false
    }

    /** Then, each time before it gets so many pixels lower. */
    fun closesAbove(less: Int) {
        if (topStays.value == true && isTopHidden) scroll(less)
    }

    /**
     * For a button at the beginning, before what is below it gets so much higher, or lower.
     *
     * @return how much of [wanted] is possible now. The rest has to wait for the next frame. At first it is
     *   one pixel, to see which end stays. A list that keeps the end scrolls before it knows the new height.
     *   When it had to go further than what can be seen of the card, it would lose the card.
     */
    fun willGrowBelow(wanted: Int): Int {
        if (topStays.value == true) return wanted
        val seen = attached()?.boundsInWindow()?.height ?: return wanted
        if (topStays.value == null) {
            // Nobody has tapped on it: the app opens or closes it by itself.
            if (before == null) willChange()
            return wanted.coerceIn(-1, 1)
        }
        return minOf(wanted, seen.toInt() - 1).also(::scroll)
    }

    private fun attached(): LayoutCoordinates? = place?.takeIf { it.isAttached }

    private fun scroll(by: Int) {
        scrolls.dispatchPostScroll(Offset.Zero, Offset(0f, by.toFloat()), NestedScrollSource.SideEffect)
    }
}

@Composable
internal fun rememberKeepsItsPlace(): KeepsItsPlace {
    val topStays = rememberSaveable { mutableStateOf<Boolean?>(null) }
    return remember { KeepsItsPlace(topStays) }
}
