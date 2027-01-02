package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Cloud
import androidx.compose.material3.Icon
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.getBoundsInRoot
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlCutCard
import com.dizyx.nockerl.design.components.NockerlCutPart
import com.dizyx.nockerl.design.components.NockerlListItem
import com.dizyx.nockerl.design.tokens.NockerlTheme
import com.dizyx.nockerl.design.tokens.ThemeMode
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import kotlin.math.abs

/**
 * What happens to a [NockerlCutCard] while its parts are still on their way: the rows of a part arrive late, as they do when
 * an app loads them, somebody scrolls, or the device is turned.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w1280dp-h900dp-mdpi")
class CutCardInTheMiddleTest {
    @Before
    fun host() = declareHostActivity()

    private fun parts(rows: () -> Int): List<NockerlCutPart> =
        listOf("Appearance", "Sounds", "Voice", "Account", "Server").map { name ->
            NockerlCutPart(
                id = name.lowercase(),
                name = name,
                sign = { Icon(Icons.Filled.Cloud, contentDescription = null) },
            ) {
                repeat(rows()) { NockerlListItem(primary = "$name row $it", secondary = "Detail $it") }
            }
        }

    private fun ComposeUiTest.frames(
        count: Int,
        each: (Int) -> Unit = {},
    ) = repeat(count) {
        mainClock.advanceTimeByFrame()
        waitForIdle()
        each(it)
    }

    @Test
    fun `rows that arrive while a part opens make it higher on its way, and the page goes along`() =
        runComposeUiTest {
            var rows by mutableIntStateOf(1)
            val scroll = ScrollState(0)
            setContent {
                NockerlTheme(ThemeMode.DARK) {
                    Box(Modifier.width(419.dp).height(540.dp)) {
                        NockerlCutCard(
                            parts = parts { rows },
                            contentPadding = PaddingValues(bottom = 16.dp),
                            scrollState = scroll,
                            modifier = Modifier.fillMaxSize(),
                        )
                    }
                }
            }
            waitForIdle()
            mainClock.autoAdvance = false
            onNodeWithText("Server").performClick()
            frames(8)
            rows = 6
            val ends = mutableListOf(scroll.maxValue)
            frames(90) { ends += scroll.maxValue }
            val largest = ends.zipWithNext { a, b -> abs(b - a) }.max()
            assertTrue("the card grows step by step, and the largest one was $largest", largest in 1..60)

            val head = onNodeWithText("Server").getBoundsInRoot()
            assertTrue(
                "its name is in view (${head.top} to ${head.bottom})",
                head.top.value >= 0f && head.bottom.value <= 540f,
            )
            assertTrue("and so is its last row", onNodeWithText("Server row 5").getBoundsInRoot().bottom.value <= 540f)
        }

    @Test
    fun `whoever scrolls in the middle of it has the page from then on`() =
        runComposeUiTest {
            val scroll = ScrollState(0)
            setContent {
                NockerlTheme(ThemeMode.DARK) {
                    Box(Modifier.width(419.dp).height(540.dp)) {
                        NockerlCutCard(
                            parts = parts { 6 },
                            contentPadding = PaddingValues(bottom = 16.dp),
                            scrollState = scroll,
                            modifier = Modifier.fillMaxSize(),
                        )
                    }
                }
            }
            waitForIdle()
            mainClock.autoAdvance = false
            onNodeWithText("Server").performClick()
            frames(14)
            val before = scroll.value
            assertTrue("the page is on its way, at $before", before > 60)
            scroll.dispatchRawDelta(-50f)
            val there = scroll.value
            frames(80)
            assertEquals("it stays where the finger has put it", there, scroll.value)
        }

    @Test
    fun `a device that is turned in the middle of it has nothing left of the closed part`() =
        runComposeUiTest {
            var wide by mutableStateOf(1200.dp)
            setContent {
                NockerlTheme(ThemeMode.DARK) {
                    Box(Modifier.width(wide).height(800.dp)) {
                        NockerlCutCard(parts = parts { 3 }, defaultOpen = "voice", modifier = Modifier.fillMaxSize())
                    }
                }
            }
            waitForIdle()
            mainClock.autoAdvance = false
            onNodeWithText("Voice").performClick()
            frames(4)
            onNodeWithText("Voice row 0").assertExists()
            wide = 443.dp
            frames(6)
            onNodeWithText("Voice row 0").assertDoesNotExist()
            val first = onNodeWithText("Appearance").getBoundsInRoot()
            val last = onNodeWithText("Server").getBoundsInRoot()
            assertEquals(
                "the parts lie below each other and fill the page",
                800f,
                last.bottom.value - first.top.value,
                2f,
            )
        }
}
