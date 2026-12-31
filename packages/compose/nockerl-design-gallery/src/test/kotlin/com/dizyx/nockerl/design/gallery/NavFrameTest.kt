package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.assertHasNoClickAction
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlSessionChipsBar
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** The name of the project in the edge of the pill, and the line around the app that has the same one. One dp is one pixel. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w1300dp-h1300dp-mdpi")
class NavFrameTest {
    @Before
    fun host() = declareHostActivity()

    private fun show(
        garden: Garden,
        onTitle: (() -> Unit)? = null,
        then: ComposeUiTest.() -> Unit,
    ) = showInChat(content = {
        garden.App {
            Box(Modifier.testTag(Garden.PAGE).padding(16.dp)) {
                NockerlSessionChipsBar(
                    sessions = GreenhouseSessions,
                    open = "main",
                    onOpen = {},
                    modifier = Modifier.testTag("pill"),
                    title = "Greenhouse",
                    onTitle = onTitle,
                )
            }
        }
    }) { then() }

    private fun ComposeUiTest.names(words: String): List<SemanticsNode> =
        onAllNodes(hasText(words) and hasClickAction()).fetchSemanticsNodes()

    private fun ComposeUiTest.pill(): Rect = onNodeWithTag("pill").fetchSemanticsNode().place

    @Test
    fun `a tap on the name brings all names, and it goes while they stand beside the page`() =
        show(Garden()) {
            val (before, name) = pill() to names("Greenhouse").single().place
            tap(name.center)
            assertTrue("they are there", areNamesThere())
            assertEquals("and this one has gone", 0, names("Greenhouse").size)
            onNode(hasText("Greenhouse")).assertDoesNotExist()
            assertEquals(
                "the pill begins where it was, and is a little lower",
                before.top to before.height - 6,
                pill().top to pill().height,
            )
            tap(pill().topCenter + Offset(0f, name.height / 2))
            assertTrue("there is nothing to tap on any more", areNamesThere())

            sign("Greenhouse").performClick()
            waitForIdle()
            assertEquals("without them it is there again", before to name, pill() to names("Greenhouse").single().place)
        }

    @Test
    fun `where they lie above the page, it stays`() {
        for (size in listOf(443 to 970, 800 to 1280)) {
            show(Garden(size.first, size.second)) {
                val before = pill()
                tap(names("Greenhouse").single().place.center)
                assertTrue("$size", areNamesThere())
                assertEquals("$size", before, pill())
            }
        }
    }

    @Test
    fun `an app that says what a tap does gets that`() {
        var taps = 0
        show(Garden(), onTitle = { taps++ }) {
            tap(names("Greenhouse").single().place.center)
            assertEquals(1, taps)
            assertTrue(!areNamesThere())
        }
    }

    @Test
    fun `without a line, the name is only a name`() =
        showInChat(
            content = { NockerlSessionChipsBar(GreenhouseSessions, "main", onOpen = {}, title = "Greenhouse") },
        ) {
            onNode(hasText("Greenhouse")).assertHasNoClickAction()
        }
}
