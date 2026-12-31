package com.dizyx.nockerl.design.gallery

import androidx.activity.ComponentDialog
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.TouchInjectionScope
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.click
import androidx.compose.ui.test.doubleClick
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.isRoot
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pinch
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.test.swipe
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlPhoto
import com.dizyx.nockerl.design.components.NockerlPhotoViewer
import com.dizyx.nockerl.design.components.NockerlPhotos
import com.dizyx.nockerl.design.components.nockerlPhotoPlace
import com.dizyx.nockerl.design.components.rememberNockerlPhotoPlaces
import com.dizyx.nockerl.design.tokens.NockerlTheme
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import org.robolectric.shadows.ShadowDialog
import org.robolectric.shadows.ShadowInstrumentation

/** One photo as large as the screen: how it gets there and back, and what somebody can do meanwhile. One dp is one pixel. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class PhotoViewerTest {
    private var photos by mutableStateOf(Photos.of(List(5) { Photos.PHONE }))

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `it grows out of its place without a jump, and goes back into it`() =
        show {
            val place = screen().photosAt(MIDDLE).getValue(1)
            mainClock.autoAdvance = false
            photo(1).performClick()
            val grows = List(50) { frame().run { large(1) } }.filterNotNull()
            assertNear("it begins in its place", place, grows.first(), 25f)
            assertNear("and ends as large as the screen", 0f..411f, grows.last(), 1f)
            onNodeWithContentDescription("Close").performTouchInput { click() }
            val shrinks = List(50) { frame().run { if (windows() == 2) large(1) else null } }.filterNotNull()
            assertNear("back in its place", place, shrinks.last(), 2f)
            assertEquals("the app is there again", 1, windows())
            assertNear("with the photo", place, screen().photosAt(MIDDLE).getValue(1), 1f)
            for (way in listOf(grows, shrinks)) {
                val steps = way.map { it.endInclusive - it.start }.zipWithNext { one, other -> other - one }
                assertTrue("no step is larger than 60: $steps", steps.all { it in -60f..60f })
            }
        }

    @Test
    fun `a finger leads to the next one and to the one before, and at the end it follows only a little`() =
        showLarge(0) {
            sideways(-150f)
            assertEquals(setOf(1), screen().photosAt(445f).keys)
            sideways(60f)
            assertEquals("not far enough", setOf(1), screen().photosAt(445f).keys)
            sideways(150f)
            assertEquals(setOf(0), screen().photosAt(445f).keys)
            // There is none before the first one.
            mainClock.autoAdvance = false
            touch {
                down(Offset(100f, 400f))
                moveTo(Offset(120f, 400f), 16)
                moveTo(Offset(320f, 400f), 100)
            }
            frame()
            assertEquals("200 of the finger are 50", 50f, large(0)!!.start, 3f)
            touch { up() }
            mainClock.autoAdvance = true
            waitForIdle()
            assertNear("and it comes back", 0f..411f, large(0)!!, 1f)
        }

    @Test
    fun `the next one comes from the side, with the first one beside it`() =
        showLarge(1) {
            mainClock.autoAdvance = false
            onNodeWithContentDescription("The next photo").performTouchInput { click() }
            val both = List(12) { frame().screen().photosAt(MIDDLE) }.first { it.size == 2 }
            val (goes, comes) = both.getValue(1) to both.getValue(2)
            assertEquals("20 between them: $both", 20f, comes.start - goes.endInclusive, 1.5f)
        }

    @Test
    fun `a finger catches a photo on its way, and moves it from where it is`() =
        showLarge(0) {
            mainClock.autoAdvance = false
            onNodeWithContentDescription("The next photo").performTouchInput { click() }
            repeat(8) { frame() }
            touch { down(Offset(200f, 400f)) }
            val caught = large(1)!!.start
            assertTrue("it is on its way: $caught", caught in 30f..380f)
            repeat(5) { frame() }
            assertEquals("it stands still below the finger", caught, large(1)!!.start, 0.5f)
            touch { moveTo(Offset(180f, 400f), 16) }
            touch { moveTo(Offset(160f, 400f), 16) }
            assertEquals("and goes on with it from there", caught - 20, large(1)!!.start, 1.5f)
            touch { up() }
            mainClock.autoAdvance = true
            waitForIdle()
            assertNear("then it gets to its place", 0f..411f, large(1)!!, 1f)
            onNodeWithContentDescription("The photo before").performClick()
            waitForIdle()
            assertNear("the first one is still there", 0f..411f, large(0)!!, 1f)
        }

    @Test
    fun `a finger that rests before it lets go is not quick`() =
        showLarge(1) {
            fun TouchInjectionScope.goes() {
                down(Offset(300f, 400f))
                for (x in 285 downTo 225 step 15) moveTo(Offset(x.toFloat(), 400f), 16)
            }
            touch {
                goes()
                advanceEventTime(300)
                up()
            }
            assertEquals("it stays", setOf(1), screen().photosAt(445f).keys)
            touch {
                goes()
                up()
            }
            assertEquals("a quick one goes on", setOf(2), screen().photosAt(445f).keys)
        }

    @Test
    fun `when the phone takes the finger away, the photo goes back to its place`() =
        showLarge(1) {
            for (way in listOf(Offset(-60f, 0f), Offset(0f, 60f))) {
                touch {
                    down(Offset(300f, 300f))
                    repeat(4) { moveBy(way, 16) }
                    cancel()
                }
                assertEquals("$way", 2 to setOf(1), windows() to screen().photosAt(445f).keys)
                assertNear("$way", 0f..411f, large(1)!!, 1f)
            }
        }

    @Test
    fun `pulled down it closes, and pulled up it does not`() =
        showLarge(2) {
            touch { swipe(Offset(200f, 500f), Offset(200f, 300f), 300) }
            assertEquals("up", 2, windows())
            touch { swipe(Offset(200f, 300f), Offset(200f, 350f), 600) }
            assertEquals("only a little", 2, windows())
            touch { swipe(Offset(200f, 300f), Offset(210f, 500f), 300) }
            assertEquals("down", 1, windows())
        }

    @Test
    fun `while it is pulled down, one sees the app again, and an empty place for the photo`() =
        showLarge(2) {
            touch {
                down(Offset(200f, 200f))
                moveTo(Offset(200f, 220f), 16)
                moveTo(Offset(200f, 600f), 100)
            }
            // Beside the strip, and in the middle of two photos of it.
            val (ground, place, other) = screen().run { listOf(10, 184, 117).map { getPixel(it, MIDDLE.toInt()) } }
            assertEquals("nothing stands there", ground, place)
            assertNotEquals("the others do", ground, other)
            touch { up() }
        }

    @Test
    fun `a double tap goes closer to what lies below the finger, and back`() {
        val halves: @Composable () -> Unit = {
            Row(Modifier.fillMaxSize()) {
                for (i in 0..1) Spacer(Modifier.weight(1f).fillMaxHeight().background(Photos.color(i)))
            }
        }
        photos = listOf(NockerlPhoto("0", "Photo 0", 1280, 800, content = halves))
        showLarge(0) {
            val all = screen().photosDown(200f).getValue(0)
            assertEquals("all of it is 257 high", 257f, all.endInclusive - all.start, 2f)
            touch { doubleClick(Offset(300f, 445f)) }
            // As close as it has pixels: 1280 of them on 411.
            val near = screen().photosDown(200f).getValue(1)
            assertEquals(800f, near.endInclusive - near.start, 3f)
            // Its middle was 95 at the left of the finger, and is three times as far away now.
            assertEquals(300 - 94.5f * 1280 / 411, screen().photosAt(445f).getValue(1).start, 2f)
            touch { doubleClick(Offset(100f, 445f)) }
            assertEquals(all, screen().photosDown(200f).getValue(0))
        }
    }

    @Test
    fun `two fingers go closer, and then one moves it, and no edge of it comes in`() {
        photos = Photos.of(listOf(1280 to 800))
        showLarge(0) {
            touch { pinch(Offset(180f, 445f), Offset(120f, 445f), Offset(230f, 445f), Offset(290f, 445f), 300) }
            val high = screen().photosDown(200f).getValue(0).run { endInclusive - start }
            assertEquals("the fingers were 50 apart, and then 170", 257f * 170 / 50, high, 5f)
            repeat(3) { touch { swipe(Offset(100f, 445f), Offset(400f, 445f), 100) } }
            assertNear("its left edge", 0f..411f, large(0)!!, 0.5f)
            repeat(3) { touch { swipe(Offset(200f, 300f), Offset(200f, 700f), 100) } }
            assertEquals("it does not close when somebody is closer", 2, windows())
            touch { pinch(Offset(60f, 445f), Offset(180f, 445f), Offset(350f, 445f), Offset(230f, 445f), 300) }
            assertEquals("and back", 257f, screen().photosDown(200f).getValue(0).run { endInclusive - start }, 2f)
        }
    }

    @Test
    fun `Back, Escape and the cross close it, and the arrow keys go on`() {
        // Nobody touches the screen. Every window that opens after this knows it.
        ShadowInstrumentation.getInstrumentation().setInTouchMode(false)
        show {
            photo(0).requestFocus()
            photo(0).performKeyInput { pressKey(Key.Enter) }
            waitForIdle()
            val cross = onNodeWithContentDescription("Close")
            cross.assertIsFocused()
            cross.performKeyInput { pressKey(Key.DirectionRight) }
            waitForIdle()
            assertEquals(setOf(1), screen().photosAt(445f).keys)
            cross.performKeyInput { pressKey(Key.Escape) }
            waitForIdle()
            assertEquals("Escape", 1, windows())
            photo(1).assertIsFocused()
            photo(1).performKeyInput { pressKey(Key.Enter) }
            waitForIdle()
            onNodeWithContentDescription("Close").performKeyInput { pressKey(Key.Enter) }
            waitForIdle()
            assertEquals("the cross", 1, windows())
            photo(1).performClick()
            waitForIdle()
            runOnIdle { (ShadowDialog.getLatestDialog() as ComponentDialog).onBackPressedDispatcher.onBackPressed() }
            waitForIdle()
            assertEquals("Back", 1, windows())
        }
    }

    @Test
    fun `after three seconds its buttons fade, and a touch brings them back`() =
        showLarge(0) {
            val cross = onNodeWithContentDescription("Close")
            cross.assertIsEnabled()
            val strong = screen().contrastIn(CROSS)
            assertTrue("one sees it: $strong", strong > 4)
            mainClock.advanceTimeBy(3500)
            cross.assertIsNotEnabled()
            assertEquals("nothing is there", 1f, screen().contrastIn(CROSS), 0.05f)
            // Where the cross was, the first touch only brings it back.
            touch { click(Offset(385f, 26f)) }
            assertEquals(2, windows())
            cross.assertIsEnabled()
            assertEquals(strong, screen().contrastIn(CROSS), 0.1f)
        }

    @Test
    fun `for a screen reader nothing fades, and it hears which photo it is`() {
        turnScreenReaderOn()
        showLarge(1) {
            mainClock.advanceTimeBy(5000)
            onNodeWithContentDescription("Close").assertIsEnabled()
            for (said in listOf("Photo 1, 2 of 5", "The photo before", "The next photo")) {
                assertEquals(said, 1, inViewer(said))
            }
            onNodeWithContentDescription("The next photo").performClick()
            waitForIdle()
            assertEquals(1, inViewer("Photo 2, 3 of 5"))
        }
    }

    @Test
    fun `one that has not loaded is left out, and one that is tried again is there`() {
        photos = photos.map { it.copy(hasFailed = it.id in listOf("1", "3"), isLoading = it.id == "3") }
        showLarge(0) {
            for (said in listOf("Photo 2, 2 of 4", "Photo 3, 3 of 4")) {
                onNodeWithContentDescription("The next photo").performClick()
                waitForIdle()
                assertEquals(said, 1, inViewer(said))
            }
        }
    }

    /** How many parts of the viewer have this name. The strip behind it has the same names for its photos. */
    private fun ComposeUiTest.inViewer(said: String): Int {
        val viewer = onAllNodes(isRoot()).fetchSemanticsNodes()[1]
        return onAllNodes(hasContentDescription(said)).fetchSemanticsNodes().count { node ->
            generateSequence(node) { it.parent }.last().id == viewer.id
        }
    }

    @Test
    fun `the strip goes along, so that the photo goes back to where one sees all of it`() {
        photos = Photos.of(Photos.TEN)
        showLarge(0) {
            repeat(6) { onNodeWithContentDescription("The next photo").performClick() }
            waitForIdle()
            mainClock.autoAdvance = false
            onNodeWithContentDescription("Close").performTouchInput { click() }
            val shrinks = List(50) { frame().run { if (windows() == 2) large(6) else null } }.filterNotNull()
            val place = screen().photosAt(MIDDLE).getValue(6)
            assertEquals("all of it is seen there", 61f, place.endInclusive - place.start, 2f)
            assertNear("and that is where it has gone", place, shrinks.last(), 2f)
        }
    }

    @Test
    fun `it stays when the list behind it goes on without its message`() {
        val list = LazyListState()
        showInChat(content = {
            LazyColumn(Modifier.fillMaxSize(), list) {
                item { Strip() }
                items(50) { Spacer(Modifier.fillMaxSize().height(200.dp)) }
            }
        }) {
            photo(1).performClick()
            waitForIdle()
            runOnIdle { runBlocking { list.scrollToItem(40) } }
            waitForIdle()
            assertNear("the photo is still there", 0f..411f, large(1)!!, 1f)
            onNodeWithContentDescription("Close").performClick()
            waitForIdle()
            assertEquals("it closes also without its place", 1, windows())
        }
    }

    @Test
    fun `the app can show another one, and one that it takes away is gone`() {
        var shown by mutableStateOf<String?>(null)
        val said = mutableListOf<String?>()
        showInChat(content = {
            val places = rememberNockerlPhotoPlaces()
            Box(Modifier.padding(100.dp).width(90.dp).nockerlPhotoPlace(places, "2")) { Spacer(Modifier.fillMaxSize()) }
            NockerlPhotoViewer(photos, shown, onShow = { said += it }, onDismiss = { said += null }, places)
        }) {
            assertEquals(1, windows())
            shown = "2"
            waitForIdle()
            assertNear("without a word of the app", 0f..411f, large(2)!!, 1f)
            onNodeWithContentDescription("The next photo").performClick()
            onNodeWithContentDescription("Close").performClick()
            waitForIdle()
            assertEquals("the app decides", listOf("3", null), said)
            assertNear("so nothing has happened", 0f..411f, large(2)!!, 1f)
            photos = photos.take(2)
            waitForIdle()
            assertEquals(1, windows())
            assertEquals("and the app hears that it is closed", listOf("3", null, null), said)
        }
    }

    @Test
    fun `without a place it only comes and goes in the middle`() {
        var shown by mutableStateOf<String?>(null)
        showInChat(content = { NockerlPhotoViewer(photos, shown, onShow = {}, onDismiss = {}) }) {
            mainClock.autoAdvance = false
            shown = "0"
            val seen = List(40) { frame().run { if (windows() == 2) large(0) else null } }.filterNotNull()
            assertEquals("always as large as the screen", listOf(0f..411f), seen.distinct())
        }
    }

    @Test
    fun `with the animations of the system off it is there at once`() =
        runComposeUiTest(effectContext = AnimationScale(0f)) {
            setContent { NockerlTheme { Strip() } }
            mainClock.autoAdvance = false
            photo(3).performClick()
            repeat(4) { frame() }
            assertNear("large", 0f..411f, large(3)!!, 1f)
            onNodeWithContentDescription("Close").performClick()
            repeat(4) { frame() }
            assertEquals("and gone", 1, windows())
        }

    private fun show(then: ComposeUiTest.() -> Unit) = showInChat(content = { Strip() }) { then() }

    private fun showLarge(
        index: Int,
        then: ComposeUiTest.() -> Unit,
    ) = show {
        photo(index).performClick()
        waitForIdle()
        then()
    }

    @Composable
    private fun Strip() = Box(Modifier.padding(start = 20.dp, top = 40.dp, end = 20.dp)) { NockerlPhotos(photos) }

    private fun ComposeUiTest.photo(index: Int) = onNode(hasContentDescription("Photo $index", substring = true))

    /** Where a photo begins and ends in the viewer, in the row in the middle of the strip, or in the one of the screen. */
    private fun ComposeUiTest.large(index: Int): ClosedFloatingPointRange<Float>? {
        if (windows() < 2) return null
        val picture = screen()
        return picture.photosAt(MIDDLE)[index] ?: picture.photosAt(445f)[index]
    }

    private fun ComposeUiTest.touch(what: TouchInjectionScope.() -> Unit) {
        onAllNodes(isRoot())[1].performTouchInput(what)
        waitForIdle()
    }

    private fun ComposeUiTest.sideways(way: Float) =
        touch { swipe(Offset(205f - way / 2, 400f), Offset(205f + way / 2, 405f), 400) }

    private fun assertNear(
        what: String,
        expected: ClosedFloatingPointRange<Float>,
        seen: ClosedFloatingPointRange<Float>,
        close: Float,
    ) {
        assertEquals("$what: $seen", expected.start, seen.start, close)
        assertEquals("$what: $seen", expected.endInclusive, seen.endInclusive, close)
    }

    private companion object {
        /** A row through the middle of the strip. */
        const val MIDDLE = 40f + 66

        /** Where the cross is. */
        val CROSS = Rect(355f, 12f, 399f, 56f)
    }
}
