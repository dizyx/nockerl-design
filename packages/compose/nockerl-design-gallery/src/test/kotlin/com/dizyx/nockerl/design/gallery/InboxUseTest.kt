package com.dizyx.nockerl.design.gallery

import androidx.compose.ui.input.key.Key
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.pressKey
import com.dizyx.nockerl.design.components.NockerlInbox
import com.dizyx.nockerl.design.components.NockerlInboxChoice
import com.dizyx.nockerl.design.components.NockerlInboxFilter
import com.dizyx.nockerl.design.components.NockerlInboxFlag
import com.dizyx.nockerl.design.components.NockerlInboxKind
import com.dizyx.nockerl.design.components.NockerlInboxShow
import com.dizyx.nockerl.design.components.NockerlInboxState
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** What somebody can do with an inbox, and what its app hears of it. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
class InboxUseTest {
    @Before
    fun host() = declareHostActivity()

    private fun ComposeUiTest.isThere(what: SemanticsMatcher) =
        onAllNodes(what).fetchSemanticsNodes().any { it.layoutInfo.isPlaced && it.boundsInRoot.height > 0 }

    private fun button(words: String) = hasClickAction() and (hasText(words) or hasContentDescription(words))

    @Test
    fun `a screen reader hears the state first, then all of the words, and whether a row is open`() {
        val app = InboxApp("?stove *wood !snow -map =car -timer")
        app.change("wood") { it.copy(flag = NockerlInboxFlag.IMPORTANT) }
        app.change("snow") { it.copy(fresh = "2 new") }
        app.change("map") { it.copy(outcome = "Allowed") }
        app.change("timer") { it.copy(kind = NockerlInboxKind.TIMER) }
        app.shown {
            assertEquals(
                listOf(
                    "Waits for you, The stove, Mountain hut, Today, 11:48 AM, Expanded",
                    "New, The wood, Important, Mountain hut, 3 hours, Collapsed",
                    "Failed, The snow, Mountain hut, 3 hours, 2 new, Collapsed",
                    "The map, Allowed, Mountain hut, 3 hours, Collapsed",
                    "Archived, The car, Mountain hut, 3 hours, Collapsed",
                    "The timer, Mountain hut, 3 hours, Collapsed",
                ),
                rowsSaid(),
            )
        }
    }

    @Test
    fun `the first one that waits is open by itself, and nobody has read it`() {
        val app = InboxApp("?stove ?door *wood -map")
        app.shown {
            assertEquals("[stove] door wood map", order())
            assertEquals(emptyList<String>(), app.asked)
            tap(row("wood"))
            assertEquals("stove door [wood] map", order())
            tap(row("wood"))
            assertEquals("stove door wood map", order())
            assertEquals("closing says nothing", listOf("open wood"), app.asked)
        }
    }

    @Test
    fun `the one that a notification has led to is open, also when the app has to load it first`() {
        val app = InboxApp("?stove *wood").apply { firstOpen = "snow" }
        app.shown {
            assertEquals("stove wood", order())
            with(app) { comes("?stove *wood *snow") }
            assertEquals("stove wood [snow]", order())
            assertEquals("he has not opened it by hand", emptyList<String>(), app.asked)
        }
    }

    @Test
    fun `whatever has been read keeps its place, and goes to the other gray ones when nobody looks`() {
        val app = InboxApp("?stove *wood *snow -map")
        app.shown {
            tap(row("wood"))
            with(app) { comes("?stove *snow -wood -map") }
            assertEquals("stove [wood] snow map", order())
            tap(row("snow"))
            assertEquals("stove wood [snow] map", order())
            app.show = NockerlInboxShow.NEW
            with(app) { comes("?stove") }
            assertEquals("stove", order())
            app.show = NockerlInboxShow.OPEN
            with(app) { comes("?stove -snow -wood -map") }
            assertEquals("stove snow wood map", order())
        }
    }

    @Test
    fun `a sixth failed check brings its row up, also when somebody has read the other five`() {
        val app = InboxApp("?stove *wood !checks")
        app.shown {
            tap(row("checks"))
            tap(row("checks"))
            with(app) { comes("?stove *wood -checks") }
            assertEquals("stove wood checks", order())
            app.entries =
                messages("?stove !checks *wood").map { if (it.id == "checks") it.copy(fresh = "1 new") else it }
            waitForIdle()
            assertEquals("stove checks wood", order())
            assertTrue(isThere(hasContentDescription("Failed, The checks, Mountain hut, 3 hours, 1 new")))
        }
    }

    @Test
    fun `a question that has been answered loses its hand and its buttons, and stays where it is`() {
        val app = InboxApp("?stove *wood -map")
        app.shown {
            assertTrue(isThere(button("Later")))
            app.entries =
                messages("*wood -stove -map").map { if (it.id == "stove") it.copy(outcome = "Allowed") else it }
            waitForIdle()
            assertEquals("[stove] wood map", order())
            assertEquals(false, isThere(button("Later")))
            assertTrue(isThere(hasContentDescription("The stove, Allowed", substring = true)))
            assertTrue("now one can put it away", isThere(button("Archive")))
        }
    }

    @Test
    fun `Later folds a question up, and it waits on`() {
        val app = InboxApp("?stove *wood")
        app.shown {
            tap(button("Later"))
            assertEquals("stove wood", order())
            assertEquals(emptyList<String>(), app.asked)
        }
    }

    @Test
    fun `an open row can be read and put away, and one that is gone from the list folds up`() {
        val app = InboxApp("*wood *snow -map")
        app.shown {
            tap(row("wood"))
            tap(button("Mark as read"))
            tap(button("Archive"))
            assertEquals(listOf("open wood", "read wood", "archive wood"), app.asked)
            with(app) { comes("*snow -map") }
            assertEquals("snow map", order())
        }
    }

    @Test
    fun `one that has been read has no check, and one in the archive has nothing`() {
        val app = InboxApp("-map =car")
        app.shown {
            tap(row("map"))
            assertEquals(listOf(false, true), listOf("Mark as read", "Archive").map { isThere(button(it)) })
            tap(row("car"))
            assertEquals(listOf(false, false), listOf("Mark as read", "Archive").map { isThere(button(it)) })
        }
    }

    @Test
    fun `behind the three dots stands what else there is, and what one can do with all of them`() {
        val app = InboxApp("?stove *wood -map").apply { count = 1204 }
        app.shown {
            tapMore()
            val all = listOf("New and read", "Only new", "Archived", "Everything")
            for (one in all + "Mark all as read" + "Archive all that is read") assertTrue(one, seenInMenu(one))
            assertTrue("how many are new", seenInMenu("1,204"))
            tap(hasText("Mark all as read"))
            tapMore()
            tap(hasText("Archive all that is read"))
            tapMore()
            tap(hasText("Only new"))
            assertEquals(listOf("read all", "archive what is read", "show Only new"), app.asked)
            assertTrue("it stands in the head instead of the number", isThere(hasText("Only new")))
        }
    }

    @Test
    fun `with nothing new and nothing read, the last two entries are off`() {
        val app = InboxApp("?stove").apply { count = 1 }
        app.shown {
            tapMore()
            entry("Mark all as read").assertIsNotEnabled()
            entry("Archive all that is read").assertIsNotEnabled()
        }
    }

    @Test
    fun `in its menu, the check stands where other entries have their sign`() =
        InboxApp("?stove *wood -map").shown {
            tapMore()

            // 12 before the sign, 20 for it, and 12 behind it.
            for (one in listOf("New and read", "Only new", "Mark all as read")) {
                val words = onNode(hasText(one), useUnmergedTree = true).fetchSemanticsNode()
                val begins = words.positionInRoot.x - entry(one).fetchSemanticsNode().positionInRoot.x
                assertEquals(one, 44f, begins, 0.5f)
            }
        }

    @Test
    fun `the magnifier turns the head into a field, and Escape closes that and nothing else`() {
        val app = InboxApp("?stove *wood -map")
        app.shown {
            tap(row("wood"))
            tap(button("Search in the inbox"))
            onNode(hasSetTextAction()).assertIsFocused()
            assertEquals("nothing has been typed, so nothing changes", "stove [wood] map", order())
            onNode(hasSetTextAction()).performTextInput("snow")
            assertEquals("snow", app.search)
            with(app) { comes("=snow") }
            assertEquals("snow", order())
            onNode(hasSetTextAction()).performKeyInput { pressKey(Key.Escape) }
            waitForIdle()
            assertEquals(null, app.search)
            with(app) { comes("?stove *wood -map") }
            assertEquals("all of it is there again, and the same one is open", "stove [wood] map", order())
            assertEquals(false, isThere(hasSetTextAction()))
        }
    }

    @Test
    fun `the x and the way back close the search, too`() {
        val app = InboxApp("*wood")
        app.shown {
            app.search = "a"
            waitForIdle()
            tap(button("Close the search"))
            assertEquals(null, app.search)
            app.search = "a"
            waitForIdle()
            runOnIdle { app.back.onBackPressed() }
            assertEquals(null, app.search)
        }
    }

    @Test
    fun `one can search by something, and the next tap takes that away`() {
        val huts = listOf("lake" to "Lake hut", "ice" to "Ice hut").map { (id, name) -> NockerlInboxChoice(id, name) }
        val app = InboxApp("*wood").apply { filters = listOf(NockerlInboxFilter("hut", "Hut", huts)) }
        app.shown {
            assertEquals("only while somebody searches", false, isThere(button("Hut")))
            app.search = ""
            waitForIdle()
            tap(button("Hut"))
            tap(hasText("Ice hut"))
            app.filters = listOf(NockerlInboxFilter("hut", "Hut", huts, chosen = "ice"))
            waitForIdle()
            tap(button("Hut: Ice hut. Take it away"))
            assertEquals(listOf("hut: ice", "hut: null"), app.asked)
        }
    }

    @Test
    fun `what somebody searches for is cyan in the names, and in the piece of the text where it was`() {
        val app = InboxApp("=wood =snow")
        app.change("wood") { it.copy(found = "until the last snow is gone") }

        app.shown {
            assertEquals(listOf(0, 0), listOf(cyan("wood"), cyan("snow")))
            app.search = "SNOW"
            app.entries = app.entries.toList()
            waitForIdle()
            assertTrue("in the text", cyan("wood") > 20)
            assertTrue("in the name", cyan("snow") > 20)
        }
    }

    @Test
    fun `Important is cyan and Urgent is red, also in a row that has been read`() {
        val app = InboxApp("-wood -snow -map")
        app.change("wood") { it.copy(flag = NockerlInboxFlag.IMPORTANT) }
        app.change("snow") { it.copy(flag = NockerlInboxFlag.URGENT) }
        app.shown {
            assertTrue("Important", cyan("wood") > 20 && red("wood") == 0)
            assertTrue("Urgent", red("snow") > 20 && cyan("snow") == 0)
            assertEquals("neither of them", 0, cyan("map") + red("map"))
        }
    }

    private fun ComposeUiTest.cyan(id: String): Int = blueness(id).count { it > 90 }

    private fun ComposeUiTest.red(id: String): Int = blueness(id).count { it < -90 }

    /** How much more blue than red there is in each pixel of a row. */
    private fun ComposeUiTest.blueness(id: String): List<Int> =
        screenshot().colors(onNode(row(id)).fetchSemanticsNode().place).map { (it and 0xFF) - (it shr 16 and 0xFF) }

    @Test
    fun `while it loads there are gray rows after a moment, and rows that are there stay`() {
        val app = InboxApp().apply { isLoading = true }
        val gray = hasContentDescription("Loading the inbox")
        app.shown {
            assertEquals("not at once", false, isThere(gray))
            mainClock.advanceTimeBy(400)
            assertTrue(isThere(gray))
            app.isLoading = false
            with(app) { comes("*wood") }
            assertEquals(listOf(false, true), listOf(isThere(gray), isThere(row("wood"))))
            app.isLoading = true
            waitForIdle()
            assertEquals(listOf(false, true), listOf(isThere(gray), isThere(row("wood"))))
            app.isLoading = false
            with(app) { comes("") }
            assertTrue(isThere(hasText("Nothing new")))
        }
    }

    @Test
    fun `without an answer of the app, that stands above the rows`() {
        val app = InboxApp("*wood").apply { hasFailed = true }
        app.shown {
            assertTrue(isThere(hasText("Could not load the inbox")) && isThere(row("wood")))
            tap(button("Try again"))
            assertEquals(listOf("try again"), app.asked)
            app.hasFailed = false
            waitForIdle()
            assertEquals(false, isThere(hasText("Could not load the inbox")))
        }
    }

    @Test
    fun `while the app still loads what is in a message, there are three gray lines`() {
        val app = InboxApp("*wood").apply { change("wood") { it.copy(words = null) } }
        val gray = hasContentDescription("Loading the message")
        app.shown {
            tap(row("wood"))
            assertTrue(isThere(gray))
            with(app) { comes("*wood") }
            assertEquals(
                listOf(false, true),
                listOf(isThere(gray), isThere(hasText("What there is", substring = true))),
            )
        }
    }

    @Test
    fun `a screen reader says how many are new as soon as that changes`() {
        val app = InboxApp("*wood -map")

        fun ComposeUiTest.said() =
            onAllNodes(SemanticsMatcher.expectValue(SemanticsProperties.LiveRegion, LiveRegionMode.Polite))
                .fetchSemanticsNodes()
                .map {
                    it.id to
                        it.config
                            .getOrNull(SemanticsProperties.Text)
                            ?.single()
                            ?.text
                }
        app.shown {
            val (id, words) = said().single()
            assertEquals("1 new", words)
            with(app) { comes("*snow *wood -map") }
            assertEquals("the same one says something else", listOf(id to "2 new"), said())
            with(app) { comes("-snow -wood -map") }
            assertEquals(listOf(id to ""), said())
        }
    }

    @Test
    fun `without anything to call there is no button for it`() =
        showInChat(content = { NockerlInbox(messages("*wood -map")) }) {
            tap(row("wood"))
            for (one in listOf("Mark as read", "Archive", "Search in the inbox", "More", "Close the inbox")) {
                assertEquals(one, false, isThere(button(one)))
            }
        }

    @Test
    fun `the state of an entry stays what the app says`() {
        val app = InboxApp("*wood *snow")
        app.shown {
            tap(row("wood"))
            tap(row("snow"))
            assertEquals("the app has not said yet that it is read", "New, The wood", rowsSaid().first().take(13))
            app.change("wood") { it.copy(state = NockerlInboxState.READ) }
            waitForIdle()
            assertEquals("The wood", rowsSaid().first().take(8))
        }
    }
}
