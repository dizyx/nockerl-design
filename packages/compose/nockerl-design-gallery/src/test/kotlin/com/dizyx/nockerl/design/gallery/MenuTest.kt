package com.dizyx.nockerl.design.gallery

import android.view.WindowManager
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.SemanticsPropertyKey
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.state.ToggleableState
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.longClick
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.toOffset
import com.dizyx.nockerl.design.components.NockerlMenuItem
import com.dizyx.nockerl.design.tokens.NockerlTheme
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import org.robolectric.shadows.ShadowInstrumentation

/** What a menu does with a finger, where it stands, and what a screen reader hears of it. One dp is one pixel. */
@OptIn(ExperimentalTestApi::class, ExperimentalFoundationApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
class MenuTest {
    private val app = MenuInApp()

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `a tap opens it, a tap on an entry closes it, and only then the app hears of it`() =
        app.show {
            tapMore()
            assertEquals(2, windows())
            entry("Rename").performTouchInput { click() }
            waitForIdle()
            assertEquals(1, windows())
            assertEquals(listOf("closes", "rename"), app.heard)
        }

    @Test
    fun `a checkbox leaves it open and says how it is, and a radio entry closes it`() =
        app.show {
            tapMore()
            assertEquals(ToggleableState.On, says("Wrap lines", SemanticsProperties.ToggleableState))
            entry("Wrap lines").performTouchInput { click() }
            waitForIdle()
            assertEquals(ToggleableState.Off, says("Wrap lines", SemanticsProperties.ToggleableState))
            assertEquals(true, says("Recent first", SemanticsProperties.Selected))
            entry("Recent first").performTouchInput { click() }
            waitForIdle()
            assertEquals(listOf("wrap", "closes", "recent"), app.heard)
            assertEquals(1, windows())
        }

    @Test
    fun `the way back closes the list of an entry first, and a touch beside it closes all of it`() =
        app.show {
            tapMore()
            entry("Export as").performTouchInput { click() }
            waitForIdle()
            assertEquals(
                listOf("Markdown", "JSON", "Text"),
                listOf("Markdown", "JSON", "Text").filter { seenInMenu(it) },
            )
            goBack()
            assertEquals("the list is closed", false, seenInMenu("Markdown"))
            assertEquals("the menu is not", 2 to emptyList<String>(), windows() to app.heard)
            goBack()
            assertEquals(1 to listOf("closes"), windows() to app.heard)

            tapMore()
            entry("Export as").performTouchInput { click() }
            waitForIdle()
            touchBesideMenu()
            assertEquals(1 to listOf("closes", "closes"), windows() to app.heard)
        }

    @Test
    fun `an entry in the list of another one, and a second tap closes that list`() =
        app.show {
            tapMore()
            entry("Export as").performTouchInput { click() }
            waitForIdle()
            assertEquals("Expanded", says("Export as", SemanticsProperties.StateDescription))
            entry("Export as").performTouchInput { click() }
            waitForIdle()
            assertEquals("Collapsed", says("Export as", SemanticsProperties.StateDescription))
            assertEquals(false, seenInMenu("JSON"))
            entry("Export as").performTouchInput { click() }
            waitForIdle()
            entry("JSON").performTouchInput { click() }
            waitForIdle()
            assertEquals(1 to listOf("closes", "json"), windows() to app.heard)
        }

    @Test
    fun `it stands below its button, or above it, and both end at the same place at the right edge`() {
        var at by mutableStateOf(Alignment.TopStart)
        showInChat(content = { Box(Modifier.fillMaxSize().padding(16.dp), at) { app.Menu() } }) {
            tapMore()
            // The button is 48 wide, and 6 stay free.
            assertEquals(16 to 16 + 48 + 6, menuPlace().run { left to top })
            for ((place, corner) in listOf(Alignment.TopEnd to 70, Alignment.BottomEnd to null)) {
                at = place
                waitForIdle()
                goBack()
                tapMore()
                assertEquals("$place", 443 - 16, menuPlace().right)
                if (corner != null) assertEquals(corner, menuPlace().top)
            }
            // The shadow below it is 4 high.
            assertEquals(970 - 16 - 48 - 6, menuPlace().bottom - 4)
        }
    }

    @Test
    fun `it goes along when its button moves, and stays on its side`() {
        var above by mutableStateOf(300.dp)
        showInChat(content = {
            Column(Modifier.fillMaxSize()) {
                Spacer(Modifier.height(above))
                app.Menu()
            }
        }) {
            tapMore()
            assertEquals(300 + 48 + 6, menuPlace().top)
            above = 500.dp
            waitForIdle()
            assertEquals(500 + 48 + 6, menuPlace().top)
        }
    }

    @Test
    fun `above the keyboard it opens upwards, and goes down with its button when the keyboard goes`() {
        showInChat(content = {
            Box(Modifier.fillMaxSize().imePadding().padding(16.dp), Alignment.BottomStart) { app.Menu() }
        }) {
            keyboard(340)
            tapMore()
            // Android gives the menu the keyboard, and so that of the phone goes away.
            for (high in listOf(340, 200, 60, 0)) {
                keyboard(high)
                val button = 970 - high - 16 - 48
                assertEquals("$high", button - 6, menuPlace().bottom - 4)
            }
        }
    }

    @Test
    fun `a long press opens it at the finger, and a key at the first corner`() {
        ShadowInstrumentation.getInstrumentation().setInTouchMode(false)
        app.opensAtFinger = true
        showInChat(content = {
            app.Menu(Modifier.padding(start = 12.dp, top = 100.dp)) {
                Box(
                    Modifier
                        .testTag("message")
                        .fillMaxWidth()
                        .height(400.dp)
                        .combinedClickable(onLongClick = { app.isOpen = true }) { app.isOpen = true },
                )
            }
        }) {
            onNodeWithTag("message").performTouchInput { longClick(Offset(60f, 200f)) }
            waitForIdle()
            // A finger covers 24 to each side.
            assertEquals(12 + 60 - 24 to 100 + 200 + 24 + 6, menuPlace().run { left to top })
            goBack()
            onNodeWithTag("message").performTouchInput { longClick(Offset(380f, 200f)) }
            waitForIdle()
            assertEquals(12 + 380 + 24, menuPlace().right)
            goBack()
            onNodeWithTag("message").requestFocus()
            onNodeWithTag("message").performKeyInput { pressKey(Key.Enter) }
            waitForIdle()
            assertEquals(12 to 100 + 48 + 6, menuPlace().run { left to top })
        }
    }

    @Test
    fun `with too little room it scrolls, and one gets to the last entry`() {
        ShadowInstrumentation.getInstrumentation().setInTouchMode(false)
        app.items = List(40) { NockerlMenuItem("$it", "Entry $it") }
        app.show {
            openMenuWithKey()
            assertEquals(970 - 8, menuPlace().bottom - 4)
            press(Key.MoveEnd)
            assertEquals("Entry 39", reachedInMenu())
            assertTrue("one sees it: ${placeInMenu("Entry 39")}", placeInMenu("Entry 39").bottom <= menuPlace().height)
            entry("Entry 0").performScrollTo()
            assertTrue(placeInMenu("Entry 0").top >= 0f)
        }
    }

    @Test
    fun `a list that opens below the last entry comes into sight`() {
        app.items =
            List(16) { NockerlMenuItem("$it", "Entry $it") } +
            NockerlMenuItem("export", "Export as", submenu = MenuInApp.EXPORTS)
        app.show {
            tapMore()
            entry("Export as").performScrollTo()
            entry("Export as").performTouchInput { click() }
            waitForIdle()
            assertTrue("${placeInMenu("Text")} in ${menuPlace()}", placeInMenu("Text").bottom <= menuPlace().height)
        }
    }

    @Test
    fun `when a list opens, the window gets its new size once, and the menu grows in it`() =
        app.show {
            tapMore()
            val before = menuPlace()
            mainClock.autoAdvance = false
            entry("Export as").performTouchInput { click() }
            val (sizes, ends) = List(30) { frame().run { menuPlace().size to placeInMenu("Delete").bottom } }.unzip()
            assertEquals(
                listOf(before.size, IntSize(before.width, before.height + 3 * 48)),
                (
                    listOf(before.size) +
                        sizes
                ).distinct(),
            )
            assertEquals("no step goes back", ends.sorted(), ends)
            assertTrue("and it does not jump: $ends", ends.distinct().size > 6)
        }

    @Test
    fun `with large letters nothing is cut off, and all of it stays on the screen`() {
        RuntimeEnvironment.setFontScale(2f)
        app.items = MenuInApp.ITEMS + NockerlMenuItem("long", "Export with a name that is long", shortcut = "⌘E")
        app.show {
            tapMore()
            entry("Export as").performTouchInput { click() }
            waitForIdle()
            assertEquals(emptyList<String>(), cutOff())
            val it = menuPlace()
            assertTrue("$it", it.left >= 8 && it.right <= 443 - 8 && it.bottom <= 970)
            assertTrue("it is wider than with small letters: $it", it.width > 264)
        }
    }

    @Test
    fun `each entry is high enough for a finger, and the menu is as wide as on the web`() =
        app.show {
            tapMore()
            for (words in listOf("Rename", "Wrap lines", "Export as", "Recent first", "Delete")) {
                assertEquals(words, 48f, placeInMenu(words).height, 0f)
            }
            assertTrue("${menuPlace()}", menuPlace().width in 216..264)
        }

    @Test
    fun `a screen reader hears what each entry is, and the headings as words`() {
        turnScreenReaderOn()
        app.items = MenuInApp.ITEMS.map { if (it.id == "delete") it.copy(enabled = false) else it }
        app.current = "rename"
        app.show {
            tapMore()
            val roles =
                listOf(
                    "Rename",
                    "Wrap lines",
                    "Export as",
                    "Recent first",
                ).map { says(it, SemanticsProperties.Role) }
            assertEquals(listOf(Role.Button, Role.Checkbox, Role.Button, Role.RadioButton), roles)
            assertEquals("the current one", true, says("Rename", SemanticsProperties.Selected))
            assertEquals(null, says("Export as", SemanticsProperties.Selected))
            assertEquals("nobody can choose it", Unit, says("Delete", SemanticsProperties.Disabled))
            val heading = onNode(hasContentDescription("View")).fetchSemanticsNode()
            assertEquals(Unit, heading.config.getOrNull(SemanticsProperties.Heading))
            assertEquals("not in capitals", 0, onAllNodes(hasText("VIEW")).fetchSemanticsNodes().size)
            assertEquals("nobody hears of a closed list", 0, onAllNodes(hasText("JSON")).fetchSemanticsNodes().size)
        }
    }

    @Test
    fun `it comes step by step, and with the animations of the system off it is there at once`() {
        /** How well one can read an entry, picture by picture. */
        fun ComposeUiTest.pictures(): List<Float> {
            mainClock.autoAdvance = false
            onNode(hasContentDescription("More")).performTouchInput { click() }
            return List(20) {
                frame()
                if (windows() == 1) return@List 1f
                screen().contrastIn(placeInMenu("Rename").translate(menuPlace().topLeft.toOffset()))
            }
        }
        showInChat(content = { app.Menu() }) {
            val seen = pictures()
            assertTrue("step by step: $seen", seen.distinct().size > 5)
            // At the very end, letters that get a little larger can look a little paler.
            assertTrue("it never goes back: $seen", seen.zipWithNext().all { (one, next) -> next > one - 0.1f })
            assertTrue("in the end one can read it: $seen", seen.last() > 7)
        }
        app.isOpen = false
        runComposeUiTest(effectContext = AnimationScale(0f)) {
            setContent { NockerlTheme { app.Menu() } }
            val seen = pictures()
            val end = seen.last()
            assertTrue("in the end one can read it: $seen", end > 7)
            assertEquals("never in between: $seen", emptyList<Float>(), seen.filter { it > 1.05f && it < end - 0.05f })
        }
    }

    @Test
    fun `while it goes away nobody can choose anything, and the app has the keyboard again`() =
        app.show {
            tapMore()
            mainClock.autoAdvance = false
            assertEquals(false, isBehind())
            entry("Rename").performTouchInput { click() }
            repeat(3) { frame() }
            assertEquals(2 to true, windows() to isBehind())
            entry("Delete").performTouchInput { click() }
            repeat(20) { frame() }
            assertEquals(1 to listOf("closes", "rename"), windows() to app.heard)
        }

    @Test
    fun `entries can change while it is open, and there can be none`() {
        app.items = emptyList()
        app.show {
            tapMore()
            assertEquals(2, windows())
            app.items = MenuInApp.ITEMS
            waitForIdle()
            entry("Export as").performTouchInput { click() }
            waitForIdle()
            app.items = MenuInApp.ITEMS.filter { it.id != "export" }
            waitForIdle()
            assertEquals(false, seenInMenu("JSON"))
            goBack()
            goBack()
            assertEquals(1, windows())
        }
    }

    @Test
    fun `the words of a list stand a step further in than the ones of its entry`() {
        val exports = MenuInApp.EXPORTS
        for (items in listOf(
            MenuInApp.ITEMS,
            listOf(NockerlMenuItem("export", "Export as", SearchIcon, submenu = exports)),
        )) {
            app.items = items
            app.isOpen = false
            app.show {
                tapMore()
                entry("Export as").performTouchInput { click() }
                waitForIdle()
                val (entry, first) = listOf("Export as", "Markdown").map { wordsIn(it) }
                assertEquals(16f, first - entry, 0.5f)
                assertEquals("all of them", first, wordsIn("Text"), 0.5f)
            }
        }
    }

    /** Where the words of an entry begin. */
    private fun ComposeUiTest.wordsIn(words: String): Float =
        onNode(hasText(words), useUnmergedTree = true).fetchSemanticsNode().place.left

    private fun <T> ComposeUiTest.says(
        words: String,
        what: SemanticsPropertyKey<T>,
    ): T? = entry(words).fetchSemanticsNode().config.getOrNull(what)

    /** Whether the window of the menu leaves the keyboard to the app. */
    private fun ComposeUiTest.isBehind(): Boolean {
        val said = menuWindow().layoutParams as WindowManager.LayoutParams
        return said.flags and WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE != 0
    }
}
