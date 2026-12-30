package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlSubagentCard
import com.dizyx.nockerl.design.components.NockerlSubagentGroup
import com.dizyx.nockerl.design.components.NockerlSubagentStatus.RUNNING
import com.dizyx.nockerl.design.tokens.ThemeMode
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** A subagent that somebody has stopped, and that goes on. One dp is one pixel here. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class SubagentGoesOnTest {
    @Before
    fun host() = declareHostActivity()

    private var error by mutableStateOf<String?>(null)
    private var isStopping by mutableStateOf(false)

    private val card: @Composable () -> Unit = {
        NockerlSubagentCard(
            title = TITLE,
            status = RUNNING,
            latest = { Box(Modifier.fillMaxWidth().height(10.dp).testTag(BELOW)) },
            onStop = { isStopping = true },
            stopping = isStopping,
            stopError = error,
        )
    }

    /** Alone and in a group. */
    private val both = listOf(card, { NockerlSubagentGroup("Group") { card() } })

    @Test
    fun `the reason unfolds below the title, and goes when somebody tries again`() {
        for (show in both) {
            error = null
            isStopping = false
            showInChat(content = show) {
                val before = below()
                assertEquals(null, why())
                mainClock.autoAdvance = false
                error = WHY
                val opening = frames { below() }
                assertEquals("it never jumps: $opening", opening.sorted(), opening)
                assertTrue("not at once: $opening", opening.first() < before + 5)
                mainClock.autoAdvance = true
                waitForIdle()
                val (title, reason) = listOf(node(TITLE), why()!!).map { it.place }
                assertTrue("$reason below $title, and above ${below()}", title.bottom <= reason.top)
                assertTrue("$reason above ${below()}", reason.bottom <= below())

                // The same button is there for another try. The reason keeps its words while it goes away.
                button("Stop $TITLE").performClick()
                waitForIdle()
                mainClock.advanceTimeBy(500)
                button("Yes").performClick()
                assertEquals(true, isStopping)
                mainClock.autoAdvance = false
                val closing = frames { below() to (why() != null) }
                val places = closing.map { it.first }
                assertEquals("it never jumps back: $places", places.sortedDescending(), places)
                assertTrue("not at once: $closing", closing.count { it.second } > 5)
                assertTrue("it lost its words: $closing", closing.all { it.second || it.first == places.last() })
                assertEquals(null, why())
            }
        }
    }

    @Test
    fun `it is read out once, together with what it is about`() {
        for (show in both) {
            error = null
            isStopping = false
            showInChat(content = show) {
                fun isReadOut(): Boolean? {
                    waitForIdle()
                    return why()?.let { it.config.getOrNull(SemanticsProperties.LiveRegion) != null }
                }
                assertEquals(null, isReadOut())
                error = WHY
                assertEquals(true, isReadOut())
                error = null
                assertEquals(null, isReadOut())
            }
            // What was there already is no news.
            error = WHY
            showInChat(content = show) {
                waitForIdle()
                assertEquals(null, why()!!.config.getOrNull(SemanticsProperties.LiveRegion))
            }
        }
    }

    @Test
    @Config(qualifiers = "w411dp-h891dp-xxxhdpi")
    fun `it can be read, and breaks when it has no room`() {
        error = "$WHY It will try again by itself in a few minutes, as soon as the connection is back."
        for (mode in listOf(ThemeMode.DARK, ThemeMode.LIGHT)) {
            for (show in both) {
                showInChat(mode, density = 4f, content = show) {
                    val words = node(WHY)
                    assertTrue("$mode, only ${words.place.height / 4} high", words.place.height > 18 * 4)
                    val contrast = screenshot().contrastIn(words.place)
                    assertTrue("$mode: $contrast", contrast >= 4.5f)
                    assertEquals(emptyList<String>(), cutOff())
                }
            }
        }
    }

    private fun <T> ComposeUiTest.frames(look: () -> T): List<T> =
        List(40) {
            mainClock.advanceTimeByFrame()
            waitForIdle()
            look()
        }

    private fun ComposeUiTest.button(words: String): SemanticsNodeInteraction =
        onNode(IS_BUTTON and (hasContentDescription(words) or hasText(words)))

    private fun ComposeUiTest.below(): Float = onNodeWithTag(BELOW).fetchSemanticsNode().place.top

    private fun ComposeUiTest.node(words: String): SemanticsNode =
        onAllNodes(hasContentDescription(words, substring = true)).fetchSemanticsNodes().first()

    private fun ComposeUiTest.why(): SemanticsNode? =
        onAllNodes(hasContentDescription("$TITLE: $WHY")).fetchSemanticsNodes().singleOrNull()

    private companion object {
        const val TITLE = "Look at the pumps"
        const val WHY = "Could not be stopped. The gateway did not answer."
        const val BELOW = "below"
        val IS_BUTTON = SemanticsMatcher.expectValue(SemanticsProperties.Role, Role.Button)
    }
}
