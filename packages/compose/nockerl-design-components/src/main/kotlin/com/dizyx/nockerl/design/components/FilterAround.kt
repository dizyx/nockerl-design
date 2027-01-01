package com.dizyx.nockerl.design.components

import android.view.accessibility.AccessibilityManager
import androidx.compose.foundation.gestures.ScrollableState
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.nestedscroll.NestedScrollConnection
import androidx.compose.ui.input.nestedscroll.NestedScrollSource
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.onPlaced
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import kotlinx.coroutines.flow.filter
import kotlin.math.max

/**
 * What the filter knows about the page that it lies around. When somebody scrolls down himself, the pill falls off the page,
 * and comes back when he scrolls up. An app that moves its page reports nothing, so it does not take the pill away. Near the
 * top it is always there.
 */
@Stable
internal class FilterAround(
    private val state: FilterState,
    private val motion: FilterMotion,
) : NestedScrollConnection,
    LiesOverPage {
    /** It has fallen off the page. */
    var isAway by mutableStateOf(false)
        private set

    /** Whoever can not see it, or has come to it with the keyboard, still wants to find it. */
    var stays: () -> Boolean = { false }
    var density = 1f
    private val falls = PillFalls()

    /** Everything that belongs to the filter, as large as it is now, and the page. */
    private var page: LayoutCoordinates? = null
    var card: LayoutCoordinates? = null
    var pill: LayoutCoordinates? = null

    override var high = 0f
    private var movesItself = false

    override fun <T> whileItMoves(scroll: () -> T): T {
        movesItself = true
        return try {
            scroll()
        } finally {
            movesItself = false
        }
    }

    override fun onPostScroll(
        consumed: Offset,
        available: Offset,
        source: NestedScrollSource,
    ): Offset {
        if (movesItself) return Offset.Zero
        // At the top nothing moves any more, and somebody still says that he wants to go up.
        val down = -consumed.y - max(0f, available.y)
        val goes = falls.by((down / density).toDouble())
        if (goes != null && !state.isOpen && !(goes && stays())) fall(goes)
        return Offset.Zero
    }

    fun comesBack() = fall(false)

    private fun fall(goes: Boolean) {
        if (goes == isAway) return
        isAway = goes
        motion.fall(goes)
    }

    /** What is beside the open card closes it, and hears nothing of that. Scrolling the page still works. */
    fun closes(): Modifier =
        Modifier.onPlaced { page = it }.pointerInput(this) {
            awaitEachGesture {
                val down = awaitFirstDown(requireUnconsumed = false, pass = PointerEventPass.Initial)
                if (!state.isOpen || isOurs(down.position)) return@awaitEachGesture
                down.consume()
                while (true) {
                    val change =
                        awaitPointerEvent(PointerEventPass.Initial).changes.firstOrNull { it.id == down.id }
                            ?: return@awaitEachGesture
                    val by = (change.position - down.position).getDistance()
                    // It scrolls, or the phone has taken the finger away.
                    if (by > viewConfiguration.touchSlop || change.isConsumed) return@awaitEachGesture
                    if (change.pressed) continue
                    change.consume()
                    state.open(false)
                    return@awaitEachGesture
                }
            }
        }

    private fun isOurs(at: Offset): Boolean {
        val page = page?.takeIf { it.isAttached } ?: return false
        return listOfNotNull(card, pill).any { it.isAttached && at in page.localBoundingBoxOf(it) }
    }
}

/**
 * The page goes to its top for something new, and back to where it was as soon as nothing is chosen any more.
 *
 * @param page what scrolls there. Without it, the page stays where it is.
 */
@Composable
internal fun MovesPage(
    state: FilterState,
    around: FilterAround,
    page: ScrollableState?,
) {
    if (page == null) return
    val places = remember(page) { PagePlaces() }
    val (value, tried) = state.value to state.tried
    // Where it was before anything new stands on it.
    val was = remember(page, value, tried) { Snapshot.withoutReadObservation { page.place() } }
    LaunchedEffect(page, value, tried) {
        places.goesTo(value, tried, was ?: return@LaunchedEffect)?.let { page.goTo(it) }
    }
    val density = LocalDensity.current
    LaunchedEffect(page, density) {
        val near = with(density) { NEAR_TOP.toPx() }
        snapshotFlow { page.place()?.let { it.index == 0 && it.offset < near } == true }
            .filter { it }
            .collect { around.comesBack() }
    }
}

/** Whether somebody uses the app with a screen reader. Then nothing goes away by itself. */
@Composable
internal fun rememberHasReader(): () -> Boolean {
    val context = LocalContext.current
    return remember(context) {
        val manager = context.getSystemService(AccessibilityManager::class.java)
        ({ manager?.isTouchExplorationEnabled == true })
    }
}
