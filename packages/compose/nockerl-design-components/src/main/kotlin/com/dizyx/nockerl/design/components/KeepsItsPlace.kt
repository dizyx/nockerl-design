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
 * For something that opens and closes by a button at its end. When it closes, a normal list keeps the
 * place of what is at the top of the screen. That is somewhere in the middle of it, where nothing is
 * any more. So the list would go on to something far below. This lets the list scroll along, and
 * the button stays below the finger.
 *
 * A list that is built from the bottom up, like most chats, keeps the end of it in its place by
 * itself. Which one it is in shows when it opens: either its top stays where it was, or its end does.
 */
internal class KeepsItsPlace(
    private val topStays: MutableState<Boolean>,
) {
    private val scrolls = NestedScrollDispatcher()
    private var place: LayoutCoordinates? = null
    private var before: Pair<Float, Int>? = null

    val modifier: Modifier =
        Modifier
            .nestedScroll(object : NestedScrollConnection {}, scrolls)
            .onGloballyPositioned { now ->
                place = now
                val (top, height) = before ?: return@onGloballyPositioned
                if (now.size.height == height) return@onGloballyPositioned
                topStays.value = abs(now.positionInWindow().y - top) < 1f
                before = null
            }

    fun willOpen() {
        before = place?.takeIf { it.isAttached }?.let { it.positionInWindow().y to it.size.height }
    }

    /** @param less so many pixels lower it will be. */
    fun willClose(less: Int) {
        val now = place?.takeIf { it.isAttached } ?: return
        val isTopHidden = now.boundsInWindow().top > now.positionInWindow().y
        if (!topStays.value || !isTopHidden) return
        scrolls.dispatchPostScroll(Offset.Zero, Offset(0f, less.toFloat()), NestedScrollSource.UserInput)
    }
}

@Composable
internal fun rememberKeepsItsPlace(): KeepsItsPlace {
    val topStays = rememberSaveable { mutableStateOf(false) }
    return remember { KeepsItsPlace(topStays) }
}
