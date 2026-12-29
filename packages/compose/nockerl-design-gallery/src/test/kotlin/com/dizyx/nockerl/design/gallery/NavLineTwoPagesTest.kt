package com.dizyx.nockerl.design.gallery

import androidx.activity.OnBackPressedDispatcher
import androidx.activity.compose.BackHandler
import androidx.activity.compose.LocalOnBackPressedDispatcherOwner
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.onAllNodesWithTag
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import com.dizyx.nockerl.design.tokens.NockerlColors
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import kotlin.math.abs

/** Two pages beside each other, as a chat and its files. Each of them has a peak of its own on the line. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w1300dp-h900dp-mdpi")
class NavLineTwoPagesTest {
    private val garden = Garden(1280, 800).apply { standBeside = setOf("files", "inbox") }
    private lateinit var back: OnBackPressedDispatcher

    /** Whether the page with the files has something open, and closes that with "Back". */
    private var isInFolder by mutableStateOf(false)

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `the second one is a card beside the first, and a tap on its sign closes it`() =
        show {
            sign("Files").performClick()
            assertEquals(Rect(76f, 0f, 1280f - 592, 800f), place("greenhouse"))
            assertEquals("a card of 560 with 16 around it", Rect(705f, 17f, 1263f, 783f), place("files"))
            for (name in listOf("Greenhouse", "Files")) sign(name).assertIsSelected()
            assertEquals(listOf(84f, 766f), peaks(it))
            sign("Files").performClick()
            assertEquals(listOf("files", "files"), garden.tapped)
            assertEquals(Rect(76f, 0f, 1280f, 800f), place("greenhouse"))
            assertEquals(listOf(84f), peaks(it))
        }

    @Test
    fun `another one takes its place, and the first one stays`() =
        show {
            sign("Files").performClick()
            val before = place("greenhouse")
            sign("Inbox").performClick()
            assertEquals(before, place("greenhouse"))
            assertEquals(Rect(705f, 17f, 1263f, 783f), place("inbox"))
            assertEquals(listOf(84f, 718f), peaks(it))
        }

    @Test
    fun `it comes from the edge of the screen, and the first page makes room for it`() =
        show {
            mainClock.autoAdvance = false
            for ((beside, end) in listOf("files" to 1280f - 592, null to 1280f)) {
                garden.beside = beside
                val before = place("greenhouse").right
                val ways =
                    List(60) {
                        val card = frame().onAllNodesWithTag("files").fetchSemanticsNodes().singleOrNull()
                        place("greenhouse").right to (card?.place?.left ?: 1280f)
                    }
                val steps = ways.map { it.first }.fold(listOf(before)) { all, next -> all + next }
                assertEquals(end, steps.last(), 1f)
                assertTrue("nothing jumps: $steps", steps.zipWithNext { one, next -> abs(one - next) }.all { it < 90 })
                assertTrue("nobody lies above the other one: $ways", ways.all { (page, card) -> card >= page })
            }
        }

    @Test
    fun `both keep enough room beside the names`() {
        garden.defaultOut = true
        garden.beside = "files"
        show {
            assertEquals(480f, place("greenhouse").width, 1f)
            assertEquals("a card of 368 with its edge", 366f, place("files").width, 1f)
        }
    }

    @Test
    fun `both are at the same place on a screen with other pixels`() {
        garden.beside = "files"
        show(density = 0.75f) {
            assertEquals((1280 - 592) * 0.75f, place("greenhouse").right, 1f)
            val card = place("files")
            assertEquals(705 * 0.75f, card.left, 1f)
            assertEquals(1263 * 0.75f, card.right, 1f)
            assertEquals(783 * 0.75f, card.bottom, 1f)
        }
    }

    @Test
    fun `on a narrower screen it stands there alone, and back leads to the first one`() {
        garden.size = 852 to 883
        show {
            sign("Files").performClick()
            assertEquals(Rect(76f, 0f, 852f, 883f), place("files"))
            onNodeWithTag("greenhouse").assertDoesNotExist()
            assertEquals("its peak", listOf(849f), peaks(it))
            goBack()
            assertEquals(listOf("files", "greenhouse"), garden.tapped)
            assertEquals(Rect(76f, 0f, 852f, 883f), place("greenhouse"))
        }
    }

    @Test
    fun `back closes it on a wide screen, too, but first whatever is open in it`() {
        garden.beside = "files"
        isInFolder = true
        show {
            goBack()
            assertEquals(false to emptyList<String>(), isInFolder to garden.tapped)
            goBack()
            assertEquals(listOf("files"), garden.tapped)
            assertEquals(1280f, place("greenhouse").right)
        }
    }

    @Test
    fun `when somebody opens the screen wider, both are there`() {
        garden.size = 852 to 883
        garden.beside = "files"
        show {
            onNodeWithTag("greenhouse").assertDoesNotExist()
            garden.size = 1280 to 800
            waitForIdle()
            assertEquals(76f, place("greenhouse").left)
            assertEquals(705f, place("files").left)
        }
    }

    private fun show(
        density: Float = 1f,
        then: ComposeUiTest.(NockerlColors) -> Unit,
    ) = showInChat(density = density, content = {
        back = LocalOnBackPressedDispatcherOwner.current!!.onBackPressedDispatcher
        garden.App {
            Box(Modifier.fillMaxSize().testTag(it))
            if (it == "files") BackHandler(isInFolder) { isInFolder = false }
        }
    }) { then(it) }

    private fun ComposeUiTest.goBack() {
        runOnIdle { back.onBackPressed() }
        waitForIdle()
    }

    private fun ComposeUiTest.place(id: String): Rect = onNodeWithTag(id).fetchSemanticsNode().place

    /** Where the peaks are, from the top. Right before its tip, the two sides of a peak are close to each other. */
    private fun ComposeUiTest.peaks(colors: NockerlColors): List<Float> {
        val picture = screenshot()
        val rows = (0 until garden.size.second).filter { isLike(picture.getPixel(44 + 24, it), colors.accentPrimary) }
        val peaks =
            rows.fold(listOf<List<Int>>()) { all, y ->
                if (all.isNotEmpty() &&
                    y - all.last().last() < 12
                ) {
                    all.dropLast(1) + listOf(all.last() + y)
                } else {
                    all + listOf(listOf(y))
                }
            }
        return peaks.map { Offset(0f, (it.first() + it.last() + 1) / 2f).y }.map { kotlin.math.round(it) }
    }
}
