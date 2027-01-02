package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.ScrollableState
import androidx.compose.foundation.gestures.scrollBy
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyGridState
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.staggeredgrid.LazyStaggeredGridState
import androidx.compose.foundation.lazy.staggeredgrid.LazyVerticalStaggeredGrid
import androidx.compose.foundation.lazy.staggeredgrid.StaggeredGridCells
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.core.graphics.blue
import androidx.core.graphics.green
import androidx.core.graphics.red
import com.dizyx.nockerl.design.components.NockerlFilterPill
import com.dizyx.nockerl.design.components.NockerlFilterValue
import com.dizyx.nockerl.design.tokens.NockerlTheme
import com.dizyx.nockerl.design.tokens.ThemeMode
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.launch
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import kotlin.math.abs

/** The page under a filter gets fainter towards it, and is whole again where nobody needs that. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
class FilterFadeTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `the page gets fainter towards the pill, and the pill stays whole`() {
        val long = LazyListState(5, 0)
        val fade = render(long, filtered = true) { low -> ListBoxes(long, low) }
        val shown = fade.bitmap
        shade("whole right above the fading", 255, shown.shade(40, FADE_TOP - 10))
        shade("about half of it in the middle", 128, shown.shade(40, FADE_TOP + FADE / 2), 3)
        shade("nothing at the lower edge of the page", 0, shown.shade(40, HIGH - 1), 2)

        val short = LazyListState(0, 0)
        val whole = render(short, filtered = true) { low -> ListBoxes(short, low, rows = 2) }.bitmap
        val pill = fade.pill!!.deflate(10f).toBox()
        assertEquals("the pill is the same as where nothing fades", 0, fade.bitmap.countDiffsIn(whole, pill))
    }

    @Test
    fun `at the end of the page nothing fades`() {
        val long = LazyListState(5, 0)
        val fade = render(long, filtered = true, toEnd = true) { low -> ListBoxes(long, low) }
        val at = LazyListState(long.firstVisibleItemIndex, long.firstVisibleItemScrollOffset)
        val bare = render(at, filtered = false) { low -> ListBoxes(at, low) }.bitmap
        val skip = fade.pill!!.inflate(30f).toBox()
        assertEquals("nothing differs from the page without a filter", 0, fade.bitmap.countDiffs(bare, skip))
        shade("whole where the fading would be", 255, fade.bitmap.shade(40, HIGH - FADE + 30))
    }

    @Test
    fun `with the pill fallen off the page, nothing fades`() {
        val long = LazyListState(0, 0)
        val fade = render(long, filtered = true, fallen = true) { low -> ListBoxes(long, low) }
        val at = LazyListState(long.firstVisibleItemIndex, long.firstVisibleItemScrollOffset)
        val bare = render(at, filtered = false) { low -> ListBoxes(at, low) }.bitmap
        assertEquals("nothing differs from the page without a filter", 0, fade.bitmap.countDiffs(bare, null))
    }

    @Test
    fun `a page that does not scroll has no fading`() {
        val short = LazyListState(0, 0)
        val fade = render(short, filtered = true) { low -> ListBoxes(short, low, rows = 2) }
        val other = LazyListState(0, 0)
        val bare = render(other, filtered = false) { low -> ListBoxes(other, low, rows = 2) }.bitmap
        assertEquals(
            "nothing differs from the page without a filter",
            0,
            fade.bitmap.countDiffs(bare, fade.pill!!.inflate(30f).toBox()),
        )
    }

    @Test
    fun `every kind of page fades while it is long, and none of it at its end`() {
        val list = LazyListState()
        check("a list", list) { low -> ListBoxes(list, low) }
        val column = ScrollState(0)
        check("a column", column) { low -> ColumnBoxes(column, low) }
        val grid = LazyGridState()
        check("a grid", grid) { low -> GridBoxes(grid, low) }
        val staggered = LazyStaggeredGridState()
        check("a staggered grid", staggered) { low -> StaggeredBoxes(staggered, low) }
    }

    @Test
    fun `a page with two lanes is as long as the longer one`() {
        val state = LazyStaggeredGridState()
        // The last box is in view from the beginning, and the one beside it ends far below the page.
        val long =
            render(state, filtered = true) { low ->
                LazyVerticalStaggeredGrid(
                    StaggeredGridCells.Fixed(2),
                    Modifier.fillMaxSize().background(Color.Black),
                    state,
                    contentPadding = PaddingValues(bottom = low),
                ) {
                    item { Box(Modifier.fillMaxWidth().height(2000.dp).background(Color.White)) }
                    item { Box(Modifier.fillMaxWidth().height(940.dp).background(Color.White)) }
                }
            }.bitmap
        shade("faded as in the middle of a long page", 128, long.shade(40, FADE_TOP + FADE / 2), 3)
    }

    private fun check(
        name: String,
        state: ScrollableState,
        page: @Composable (Dp) -> Unit,
    ) {
        val long = render(state, filtered = true, page = page).bitmap
        shade("$name: faded in the middle of a long page", 128, long.shade(40, FADE_TOP + FADE / 2), 3)
        val end = render(state, filtered = true, toEnd = true, page = page).bitmap
        shade("$name: whole at its end", 255, end.shade(40, HIGH - FADE + 30))
    }

    /** A picture of one page, and where the pill stands on it, when there is one. */
    private class Shot(
        val bitmap: Bitmap,
        val pill: Rect?,
    )

    private fun render(
        state: ScrollableState,
        filtered: Boolean,
        toEnd: Boolean = false,
        fallen: Boolean = false,
        page: @Composable (Dp) -> Unit,
    ): Shot {
        var shot: Shot? = null
        runComposeUiTest {
            lateinit var scope: CoroutineScope
            setContent {
                NockerlTheme(mode = ThemeMode.DARK) {
                    CompositionLocalProvider(LocalDensity provides Density(1f, 1f)) {
                        Box(Modifier.size(WIDE.dp, HIGH.dp).background(Color.Black)) {
                            scope = rememberCoroutineScope()
                            if (filtered) {
                                NockerlFilterPill(
                                    count = ROWS,
                                    says = "widgets",
                                    value = NockerlFilterValue(),
                                    onChange = {},
                                    modifier = Modifier.fillMaxSize(),
                                    pageState = state,
                                    insets = WindowInsets(0),
                                ) { free -> page(free) }
                            } else {
                                page(LOW)
                            }
                        }
                    }
                }
            }
            waitForIdle()
            if (toEnd) {
                runOnIdle { scope.launch { state.toEnd() } }
                waitForIdle()
            }
            if (fallen) {
                onRoot().performTouchInput {
                    down(Offset(120f, 500f))
                    moveBy(Offset(0f, viewConfiguration.touchSlop))
                    repeat(8) { moveBy(Offset(0f, -30f)) }
                    advanceEventTime(200)
                    move()
                    up()
                }
                waitForIdle()
            }
            val pill =
                if (filtered) {
                    onAllNodes(hasContentDescription("Filter, ", substring = true))
                        .fetchSemanticsNodes()
                        .first()
                        .boundsInRoot
                } else {
                    null
                }
            shot = Shot(screenshot(), pill)
        }
        return shot!!
    }

    private suspend fun ScrollableState.toEnd() {
        repeat(200) {
            if (!canScrollForward) return
            scrollBy(10_000f)
        }
    }
}

@Composable
private fun ListBoxes(
    state: LazyListState,
    low: Dp,
    rows: Int = ROWS,
) {
    LazyColumn(
        Modifier.fillMaxSize().background(Color.Black),
        state,
        contentPadding = PaddingValues(bottom = low),
    ) {
        items(rows) { Box(Modifier.fillMaxWidth().height(60.dp).background(Color.White)) }
    }
}

@Composable
private fun ColumnBoxes(
    state: ScrollState,
    low: Dp,
    rows: Int = ROWS,
) {
    Column(
        Modifier
            .fillMaxSize()
            .background(Color.Black)
            .verticalScroll(state)
            .padding(bottom = low),
    ) {
        repeat(rows) { Box(Modifier.fillMaxWidth().height(60.dp).background(Color.White)) }
    }
}

@Composable
private fun GridBoxes(
    state: LazyGridState,
    low: Dp,
    rows: Int = ROWS,
) {
    LazyVerticalGrid(
        GridCells.Fixed(1),
        Modifier.fillMaxSize().background(Color.Black),
        state,
        contentPadding = PaddingValues(bottom = low),
    ) {
        items(rows) { Box(Modifier.fillMaxWidth().height(60.dp).background(Color.White)) }
    }
}

@Composable
private fun StaggeredBoxes(
    state: LazyStaggeredGridState,
    low: Dp,
    rows: Int = ROWS,
) {
    LazyVerticalStaggeredGrid(
        StaggeredGridCells.Fixed(1),
        Modifier.fillMaxSize().background(Color.Black),
        state,
        contentPadding = PaddingValues(bottom = low),
    ) {
        items(rows) { Box(Modifier.fillMaxWidth().height(60.dp).background(Color.White)) }
    }
}

/** How bright a pixel has to be there, with so many of 255 allowed beside it. */
private fun shade(
    what: String,
    expected: Int,
    value: Int,
    within: Int = 0,
) = assertTrue("$what: $value, expected $expected beside $within", abs(value - expected) <= within)

/** How bright a pixel is, from 0 to 255. The page is only white on black. */
private fun Bitmap.shade(
    x: Int,
    y: Int,
): Int = getPixel(x, y).let { (it.red + it.green + it.blue) / 3 }

/** How many pixels of this picture are not the same as in the other one, outside of [skip]. */
private fun Bitmap.countDiffs(
    other: Bitmap,
    skip: Pixels?,
): Int {
    assertEquals("the same size", other.width to other.height, width to height)
    var differs = 0
    for (y in 0 until height) {
        for (x in 0 until width) {
            if (skip != null && skip.holds(x, y)) continue
            if (getPixel(x, y) != other.getPixel(x, y)) differs++
        }
    }
    return differs
}

/** How many pixels of this picture are not the same as in the other one, inside of [box]. */
private fun Bitmap.countDiffsIn(
    other: Bitmap,
    box: Pixels,
): Int {
    assertEquals("the same size", other.width to other.height, width to height)
    var differs = 0
    for (y in box.top until box.bottom) {
        for (x in box.left until box.right) {
            if (getPixel(x, y) != other.getPixel(x, y)) differs++
        }
    }
    return differs
}

/** A part of a picture, in pixels. */
private class Pixels(
    val left: Int,
    val top: Int,
    val right: Int,
    val bottom: Int,
) {
    fun holds(
        x: Int,
        y: Int,
    ) = x >= left && x < right && y >= top && y < bottom
}

private fun Rect.toBox() = Pixels(left.toInt(), top.toInt(), right.toInt(), bottom.toInt())

/** A page of so many white boxes, as high as the page is below the filter. */
private const val ROWS = 40

private const val WIDE = 443
private const val HIGH = 970

/** What the pill, the room below it and the bar of the system need together, and the fading above the pill. */
private const val PILL = 68
private const val ABOVE = 82
private const val FADE = PILL + ABOVE

/** Where the fading begins, from above. */
private const val FADE_TOP = HIGH - FADE

/** What a page has to leave free at its end: 28 above the pill, the pill itself and 16 below it. */
private val LOW = 96.dp
