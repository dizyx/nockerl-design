package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Text
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.hasScrollAction
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.NockerlTheme
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** The open row can be seen, also when nobody has touched it here. One dp is one pixel. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w900dp-h970dp-mdpi")
class InboxInViewTest {
    @Before
    fun host() = declareHostActivity()

    /** So far below the upper edge of the list a row begins, with the thin line above it. */
    private fun ComposeUiTest.below(id: String): Float =
        topOf(id) - 1f - onNode(hasScrollAction()).fetchSemanticsNode().boundsInRoot.top

    private fun many(short: String) = InboxApp((1..14).joinToString(" ", postfix = " $short") { "*n$it" })

    private fun InboxApp.saysALot(id: String) =
        change(id) { it.copy(words = { Text("There is a lot to say about it. ".repeat(60)) }) }

    @Test
    fun `a notification leads to a row far below, and its name stands at the top`() {
        val app = many("-snow -map").apply { firstOpen = "snow" }
        app.saysALot("snow")
        app.shown(high = 600) { assertEquals(0f, below("snow")) }
    }

    @Test
    fun `also to the last one, when the inbox stands there already, and then nobody holds him there`() {
        val app = many("-snow -map").apply { saysALot("map") }
        app.shown(high = 440) {
            app.firstOpen = "map"
            waitForIdle()
            assertEquals("[map]", order().split(" ").last())
            assertEquals(0f, below("map"))
            onNode(hasScrollAction()).performSemanticsAction(SemanticsActions.ScrollBy) { it(0f, -200f) }
            waitForIdle()
            assertEquals(200f, below("map"))
        }
    }

    @Test
    fun `a row that one sees well stays where it is`() {
        val app = many("-map").apply { firstOpen = "n2" }
        app.shown { assertTrue("${below("n2")}", below("n2") in 74f..76f) }
    }

    @Test
    fun `somebody opens his Fold, and what he reads stands between the same rows and can be seen`() {
        val app = many("-map").apply { saysALot("n9") }
        var isThere by mutableStateOf(true)
        var wide by mutableStateOf(443)
        runComposeUiTest {
            setContent {
                val kept = rememberSaveableStateHolder()
                NockerlTheme {
                    if (isThere) {
                        kept.SaveableStateProvider("inbox") { Box(Modifier.size(wide.dp, 700.dp)) { app.Inbox() } }
                    }
                }
            }
            onNode(hasScrollAction()).performSemanticsAction(SemanticsActions.ScrollBy) { it(0f, 300f) }
            waitForIdle()
            tap(row("n9"))
            isThere = false
            waitForIdle()
            // The app has it below all the new ones by now.
            app.entries = app.entries.filter { it.id != "n9" } + messages("-n9")
            wide = 852
            isThere = true
            waitForIdle()
            assertTrue(order(), "n8 [n9] n10" in order())
            assertTrue("${below("n9")}", below("n9") in 0f..525f)
        }
    }
}
