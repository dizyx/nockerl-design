package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.gestures.Orientation
import androidx.compose.foundation.gestures.draggable
import androidx.compose.foundation.gestures.rememberDraggableState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.InputModeManager
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.test.swipe
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlPhotos
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import kotlin.math.abs

/** The photos of a message in one strip: where each of them is, and what a finger does. One dp is one pixel. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w900dp-h891dp-mdpi")
class PhotosTest {
    private var photos by mutableStateOf(Photos.of(Photos.TEN))
    private val opened = mutableListOf<String>()
    private val tried = mutableListOf<String>()

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `all of them are there, and what has no room is a thin edge`() =
        show(470) {
            val pieces = pieces()
            assertEquals("each of them has its color", (0..9).toSet(), pieces.keys)
            // The first four stand in the table of the numbers. A thin line belongs to the edge of each.
            val expected = listOf(0f..61f, 67f..278f, 284f..345f, 351f..410f)
            for ((i, place) in expected.withIndex()) assertNear("$i", place, pieces.getValue(i))
            for (i in 4..9) assertNear("$i", 413f + 10 * (i - 4)..420f + 10 * (i - 4), pieces.getValue(i))
            assertEquals("132 high", 132f, strip().height, 0f)
        }

    @Test
    fun `it is as wide as its photos, and never wider than it may be`() {
        photos = Photos.of(listOf(Photos.PHONE, Photos.WINDOW, Photos.PHONE))
        show(600) {
            assertEquals(345f, strip().width, 1f)
            swipe(-200f)
            assertNear("nothing moves", 0f..61f, pieces().getValue(0))
        }
        photos = Photos.of(Photos.TEN)
        show(341) { assertEquals(341f, strip().width, 0f) }
    }

    @Test
    fun `a swipe comes to rest with a whole photo at the start, and a quick one goes further`() {
        val ends =
            listOf(1000L, 60L).map { milliseconds ->
                var first = -1
                show(470) {
                    swipe(-150f, milliseconds)
                    val whole = pieces().filterValues { it.endInclusive - it.start > 55 }.minBy { it.value.start }
                    first = whole.key
                    // Before it there is an edge for each of the others.
                    assertEquals("$milliseconds: ${pieces()}", 10f * first, whole.value.start, 3f)
                    val wide = whole.value.endInclusive - whole.value.start
                    assertTrue("$milliseconds: it is a whole one, $wide", wide > 55)
                }
                first
            }
        assertTrue("$ends", ends[0] in 1..2 && ends[1] > ends[0])
    }

    @Test
    fun `the last one stands at the end, and it goes no further`() =
        show(470) {
            repeat(6) { swipe(-300f, 100) }
            val end = pieces()
            assertNear("the last one", 409f..470f, end.getValue(9))
            assertNear("the first one is only an edge", 0f..7f, end.getValue(0))
            repeat(6) { swipe(300f, 100) }
            assertNear("and back", 0f..61f, pieces().getValue(0))
        }

    @Test
    fun `a finger that moves up or down scrolls the page`() {
        val page = ScrollState(0)
        showInChat(content = {
            Column(Modifier.height(400.dp).verticalScroll(page)) {
                Strip(470)
                Spacer(Modifier.height(1000.dp))
            }
        }) {
            strip { swipe(Offset(200f, 120f), Offset(190f, 10f), 200) }
            assertTrue("the page has moved: ${page.value}", page.value > 60)
        }
    }

    @Test
    fun `without anything hidden, a swipe belongs to what is around it`() {
        photos = Photos.of(listOf(Photos.PHONE, Photos.PHONE))
        var moved = 0f
        showInChat(content = {
            // Like a drawer at the side. Unlike a scroll, it gets nothing from a part that has taken the swipe.
            Box(Modifier.draggable(rememberDraggableState { moved += it }, Orientation.Horizontal)) { Strip(300) }
        }) {
            strip { swipe(Offset(110f, 60f), Offset(10f, 60f), 200) }
            assertTrue("$moved", moved < -60)
        }
    }

    @Test
    fun `a tap on a photo or on its edge opens it, and nothing else`() =
        show(470) {
            for (x in listOf(30f, 415f, 466f)) strip { click(Offset(x, 60f)) }
            assertEquals(listOf("0", "4", "9"), opened)
            // Between two of them.
            strip { click(Offset(64f, 60f)) }
            assertEquals(3, opened.size)
        }

    @Test
    fun `one alone keeps its shape, and gets smaller in a narrow message`() {
        for ((size, wide, expected) in listOf(
            Triple(Photos.PHONE, 470, 118f to 256f),
            Triple(Photos.WINDOW, 470, 288f to 180f),
            Triple(Photos.WINDOW, 144, 144f to 90f),
            // One line of text. A finger still hits its place, and the photo stands in the middle of it.
            Triple(1200 to 60, 470, 288f to 44f),
        )) {
            photos = Photos.of(listOf(size))
            show(wide) {
                val place = strip()
                assertEquals("$size in $wide", expected, place.width to place.height)
                val photo = screenshot().photosDown(place.center.x).getValue(0)
                val high = place.width * size.second / size.first
                assertEquals("$size in $wide: $photo", high, photo.endInclusive - photo.start, 2.5f)
                assertEquals("in the middle", place.center.y, (photo.endInclusive + photo.start) / 2, 1.5f)
            }
        }
    }

    @Test
    fun `nothing moves when a photo arrives, unless nobody has said how large it is`() {
        photos = Photos.of(listOf(Photos.PHONE, Photos.PHONE, Photos.WINDOW)) { it.copy(isLoading = true) }
        show(600) {
            val before = strip().size
            assertEquals("a gray shape lies over them", emptySet<Int>(), pieces().keys)
            photos = Photos.of(listOf(Photos.PHONE, Photos.PHONE, Photos.WINDOW))
            waitForIdle()
            assertEquals(before, strip().size)
            assertEquals(setOf(0, 1, 2), pieces().keys)
            photos = photos.map { it.copy(width = null) }
            waitForIdle()
            assertEquals("three squares", 3 * 132f + 12, strip().width, 1f)
        }
    }

    @Test
    fun `one that is no longer stored says so, and nobody can open it`() {
        photos = photos.mapIndexed { i, photo -> photo.copy(isGone = i == 1) }
        show(470) {
            strip { click(Offset(120f, 60f)) }
            assertEquals(emptyList<String>(), opened)
            onNode(hasContentDescription("Photo 1, no longer stored, 2 of 10")).assertIsNotEnabled()
            assertEquals("its words need 120", 67f + 120 + 6, pieces().getValue(2).start, 2f)
        }
    }

    @Test
    fun `one that has not loaded keeps its place, and a tap tries it again`() {
        show(470) {
            val before = pieces()
            photos = photos.mapIndexed { i, photo -> photo.copy(hasFailed = i == 1) }
            waitForIdle()
            assertEquals("all others stand where they stood", before - 1, pieces())
            assertTrue("in cyan", screenshot().cyanIn(photo(1)) > 20)
            strip { click(Offset(170f, 60f)) }
            assertEquals("it does not open", emptyList<String>() to listOf("1"), opened to tried)

            photos = photos.map { it.copy(isLoading = it.hasFailed) }
            waitForIdle()
            assertEquals("a gray shape stands there meanwhile", before - 1, pieces())
            assertEquals("and no words", 0, screenshot().cyanIn(photo(1)))
            photos = photos.map { it.copy(isLoading = false, hasFailed = false) }
            waitForIdle()
            assertEquals("and now it is there", before, pieces())
        }
    }

    @Test
    fun `when another try fails, that is read out, and the first time it is not`() {
        fun fail(isLoading: Boolean) {
            photos = Photos.of(Photos.TEN.take(3)) { it.copy(hasFailed = it.id == "1", isLoading = isLoading) }
        }
        fail(isLoading = false)
        show(470) {
            val place = onNode(hasContentDescription("Photo 1, not loaded, 2 of 3"))
            place.assert(SemanticsMatcher.keyNotDefined(SemanticsProperties.LiveRegion))
            assertEquals("Try again", place.fetchSemanticsNode().config[SemanticsActions.OnClick].label)
            place.performClick()
            fail(isLoading = true)
            waitForIdle()
            onNode(hasContentDescription("Photo 1, 2 of 3")).assertExists()
            fail(isLoading = false)
            waitForIdle()
            place.assert(SemanticsMatcher.expectValue(SemanticsProperties.LiveRegion, LiveRegionMode.Polite))
        }
    }

    @Test
    fun `its words have room in each place, or the sign stands there alone`() {
        val shapes = listOf(Photos.PHONE, 600 to 600, 1080 to 8000)
        photos = Photos.of(shapes) { it.copy(hasFailed = true) }
        show(470) {
            val picture = screenshot()
            val cyan = shapes.indices.map { picture.cyanIn(photo(it)) > 20 }
            assertEquals("only the wide one says what a tap does", listOf(false, true, false), cyan)
            for (i in shapes.indices) assertTrue("$i says what has happened", picture.inkIn(photo(i)).height > 40)
        }
    }

    @Test
    fun `in a low place the words stand beside the sign`() {
        photos = Photos.of(listOf(1200 to 60)) { it.copy(hasFailed = true) }
        show(470) {
            val place = photo(0)
            assertEquals("44 high, with its edge", 40f, place.height, 0f)
            val ink = screenshot().inkIn(place)
            assertTrue("all of it has room: $ink in $place", ink.top > place.top && ink.bottom < place.bottom)
            assertTrue("a sign and the words: $ink", ink.width > 70)
            assertTrue("in cyan", screenshot().cyanIn(place) > 20)
        }
    }

    @Test
    fun `when nobody can try it again, it only says what has happened`() {
        photos = Photos.of(Photos.TEN.take(3)) { it.copy(hasFailed = it.id == "1") }
        showInChat(content = { NockerlPhotos(photos, Modifier.testTag(STRIP)) }) {
            onNode(hasContentDescription("Photo 1, not loaded, 2 of 3")).assertIsNotEnabled()
            assertEquals(0, screenshot().cyanIn(photo(1)))
        }
    }

    @Test
    fun `a screen reader hears what each of them shows, and which one it is`() {
        turnScreenReaderOn()
        photos = Photos.of(Photos.TEN.take(3))
        show(300) { assertEquals(List(3) { "Photo $it, ${it + 1} of 3" }, readingOrder()) }
    }

    @Test
    fun `whoever comes with the keyboard sees the whole photo that he has reached`() {
        lateinit var input: InputModeManager
        showInChat(content = {
            input = LocalInputModeManager.current
            Strip(470)
        }) {
            runOnIdle { input.requestInputMode(InputMode.Keyboard) }
            onNode(hasContentDescription("Photo 4, 5 of 10")).requestFocus()
            waitForIdle()
            assertNear("the fifth", 40f..251f, pieces().getValue(4))
        }
    }

    @Test
    fun `from right to left it begins at the right`() =
        showInChat(content = {
            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) { Strip(470) }
        }) {
            val (first, last) = pieces().run { getValue(0) to getValue(9) }
            val right = strip().right
            assertNear("the first one", right - 61..right, first)
            assertNear("the last one is an edge at the left", right - 470..right - 463, last)
            swipe(150f)
            assertTrue("to the right it goes on", pieces().getValue(0).run { endInclusive - start } < 10)
        }

    private fun show(
        wide: Int,
        then: ComposeUiTest.() -> Unit,
    ) = showInChat(content = { Strip(wide) }) { then() }

    @androidx.compose.runtime.Composable
    private fun Strip(wide: Int) =
        Box(Modifier.padding(start = 20.dp).widthIn(max = wide.dp)) {
            NockerlPhotos(photos, Modifier.testTag(STRIP), onOpen = { opened += it }, onRetry = { tried += it })
        }

    /** The place of one of them, without its edge. */
    private fun ComposeUiTest.photo(index: Int) =
        onNode(hasContentDescription("Photo $index", substring = true)).fetchSemanticsNode().place.deflate(2f)

    private fun Bitmap.cyanIn(area: Rect): Int = colors(area).count { Color(it).run { blue - red > 0.35f } }

    /** Where something is written, on a ground that is the same everywhere. */
    private fun Bitmap.inkIn(area: Rect): Rect {
        val ground = Color(getPixel(area.left.toInt() + 2, area.center.y.toInt()))
        val seen =
            (area.top.toInt() until area.bottom.toInt()).flatMap { y ->
                (area.left.toInt() until area.right.toInt())
                    .filter { x ->
                        abs(Color(getPixel(x, y)).luminance() - ground.luminance()) > 0.06f
                    }.map { x -> Offset(x.toFloat(), y.toFloat()) }
            }
        return Rect(seen.minOf { it.x }, seen.minOf { it.y }, seen.maxOf { it.x } + 1, seen.maxOf { it.y } + 1)
    }

    private fun ComposeUiTest.strip() = onNodeWithTag(STRIP).fetchSemanticsNode().place

    private fun ComposeUiTest.strip(touch: androidx.compose.ui.test.TouchInjectionScope.() -> Unit) {
        onNodeWithTag(STRIP).performTouchInput(touch)
        waitForIdle()
    }

    private fun ComposeUiTest.swipe(
        way: Float,
        milliseconds: Long = 300,
    ) = strip {
        val middle = Offset(centerX, 60f)
        swipe(middle - Offset(way / 2, 0f), middle + Offset(way / 2, 0f), milliseconds)
    }

    /** Where one sees each photo, from the start of the strip. */
    private fun ComposeUiTest.pieces(): Map<Int, ClosedFloatingPointRange<Float>> {
        val place = strip()
        return screenshot().photosAt(place.center.y).mapValues { (_, piece) ->
            piece.start - place.left..piece.endInclusive - place.left
        }
    }

    /** With the thin line at its edge, which has another color. */
    private fun assertNear(
        what: String,
        expected: ClosedFloatingPointRange<Float>,
        seen: ClosedFloatingPointRange<Float>,
    ) {
        assertEquals("$what: $seen", expected.start, seen.start, 2f)
        assertEquals("$what: $seen", expected.endInclusive, seen.endInclusive, 2f)
    }

    private companion object {
        const val STRIP = "strip"
    }
}
