package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Text
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.LocalSaveableStateRegistry
import androidx.compose.runtime.saveable.SaveableStateRegistry
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties.VerticalScrollAxisRange
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasScrollAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isFocused
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlInboxEntry
import com.dizyx.nockerl.design.components.NockerlInboxOne
import com.dizyx.nockerl.design.components.NockerlInboxShow
import com.dizyx.nockerl.design.tokens.NockerlTheme
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import org.robolectric.shadows.ShadowInstrumentation

/** What moves in an inbox, and what stands still, picture by picture. One dp is one pixel. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
class InboxMovesTest {
    @Before
    fun host() = declareHostActivity()

    private fun ComposeUiTest.scroll(by: Float) {
        onNode(hasScrollAction()).performSemanticsAction(SemanticsActions.ScrollBy) { it(0f, by) }
        waitForIdle()
    }

    /** Where each row is that somebody sees. */
    private fun ComposeUiTest.tops(): Map<String, Float> {
        val list = onNode(hasScrollAction()).fetchSemanticsNode().boundsInRoot
        val rows = order().split(" ").map { it.trim('[', ']') }.filter { it.isNotEmpty() }
        return rows.associateWith { topOf(it) }.filterValues { it >= list.top && it < list.bottom }
    }

    /** So many pictures, and what [look] sees in each of them. */
    private fun <T> ComposeUiTest.follow(
        pictures: Int = 60,
        look: () -> T,
    ): List<T> =
        List(pictures) {
            mainClock.advanceTimeByFrame()
            look()
        }

    private fun long(entry: NockerlInboxEntry) =
        entry.copy(words = { Text("There is a lot to say about it. ".repeat(20)) })

    private fun read(from: Int = 1) = (from..30).joinToString(" ") { "-r$it" }

    private fun ones(many: Int) =
        List(many) {
            NockerlInboxOne("$it", "Report $it", "$it hours", words = { Text("It is so.") })
        }

    private fun one(id: Int) = hasContentDescription("Report $id,", substring = true) and hasClickAction()

    @Test
    fun `somebody has scrolled down and three new ones come, and nothing moves for him`() {
        val app = InboxApp(read())
        app.shown {
            scroll(700f)
            val before = tops()
            assertTrue("he sees some: $before", before.size > 5)
            mainClock.autoAdvance = false
            app.entries = messages("*a *b *c ${read()}")
            for (now in follow { tops() }) assertEquals(before, now.filterKeys { it in before })
        }
    }

    @Test
    fun `at the beginning, a new one unfolds below what waits, and the others make room for it`() {
        val app = InboxApp("?stove *wood -map")
        app.shown {
            tap(row("stove"))
            mainClock.advanceTimeBy(2000)
            val before = topOf("wood")
            mainClock.autoAdvance = false
            app.entries = messages("?stove *new *wood -map")
            val steps = follow { topOf("wood") }
            assertTrue("step by step: $steps", steps.zipWithNext { one, next -> next - one }.max() in 1f..25f)
            assertEquals("a row and its line", 75f, steps.last() - before)
            assertEquals("stove new wood map", order())
        }
    }

    @Test
    fun `the row below the finger stays there, when the one above it folds up`() {
        val app = InboxApp("*wood *snow *map ${read()}").apply { change("wood", ::long) }
        app.shown(high = 600) {
            tap(row("wood"))
            // As far as it will fold up, so that there is room for it above.
            scroll(400f)
            val before = topOf("snow")
            assertTrue("$before", before in 73f..500f)
            mainClock.autoAdvance = false
            onNode(row("snow")).performSemanticsAction(SemanticsActions.OnClick)
            assertEquals(setOf(before), follow { topOf("snow") }.toSet())
            assertEquals("[snow]", order().split(" ").first { it.startsWith("[") })
        }
    }

    @Test
    fun `one more comes into a row for many while one of them is open, and nothing moves below the finger`() {
        val app = InboxApp("!checks *wood ${read()}")
        app.change("checks") { it.copy(each = ones(15)) }
        app.shown(high = 700) {
            tap(row("checks"))
            tap(one(2))
            assertEquals(listOf("open checks", "open 2 of checks"), app.asked)
            val before = onNode(one(2)).fetchSemanticsNode().place.top
            mainClock.autoAdvance = false
            app.change("checks") { it.copy(each = listOf(NockerlInboxOne("new", "Report new", "now")) + it.each!!) }
            assertEquals(setOf(before), follow { onNode(one(2)).fetchSemanticsNode().place.top }.toSet())
            assertTrue(
                "the new one is there",
                onAllNodes(hasContentDescription("Report new", substring = true)).fetchSemanticsNodes().isNotEmpty(),
            )
        }
    }

    @Test
    fun `one that has been put away folds up, and more than ten are gone at once`() {
        val app = InboxApp("*wood *snow ${read()}")
        app.shown {
            val before = topOf("snow")
            mainClock.autoAdvance = false
            app.entries = messages("*snow ${read()}")
            val steps = follow { topOf("snow") }
            assertTrue("step by step: $steps", steps.zipWithNext { one, next -> one - next }.max() in 1f..25f)
            assertEquals(75f, before - steps.last())
            app.entries = messages("*snow ${read(from = 12)}")
            assertEquals(
                "snow r12 r13",
                follow(pictures = 2) { order() }
                    .last()
                    .split(" ")
                    .take(3)
                    .joinToString(" "),
            )
        }
    }

    @Test
    fun `a row that something has come into slides up, and nobody jumps`() {
        val app = InboxApp("?stove *a *b *c *checks -map")
        app.shown {
            tap(row("stove"))
            mainClock.autoAdvance = false
            app.entries =
                messages("?stove *checks *a *b *c -map").map { if (it.id == "checks") it.copy(fresh = "2 new") else it }
            val steps = follow(pictures = 90) { topOf("checks") to topOf("a") }
            val fastest = steps.zipWithNext { one, next -> one.first - next.first }.max()
            assertTrue("three rows, step by step: $fastest", fastest in 1f..60f)
            assertEquals("stove checks a b c map", order())
            assertEquals("a row and its line", 75f, steps.last().run { second - first })
        }
    }

    @Test
    fun `when the first one that he sees slides up, the others stay where they are`() {
        // The first row of which he sees all, and the one above it, of which he sees half.
        for (half in listOf(false, true)) {
            val app = InboxApp("*a *b ${read()}")
            app.shown {
                scroll(700f)
                val before = tops()
                val next = before.keys.first()
                val goes = if (half) "r${next.drop(1).toInt() - 1}" else next
                assertTrue("$goes: ${topOf(goes)}", topOf(goes) in if (half) 20f..50f else 73f..150f)
                mainClock.autoAdvance = false
                app.entries = messages("*$goes *a *b ${read().replace("-$goes ", "")}")
                val rest = before - goes
                for (now in follow { tops() }) assertEquals(rest, now.filterKeys { it in rest })
            }
        }
    }

    @Test
    fun `when somebody folds up a long list, its button stays below the finger`() {
        val app = InboxApp("!checks *wood ${read()}")
        app.change("checks") { it.copy(each = ones(30)) }

        fun button(words: String) = hasContentDescription("$words: The checks")
        app.shown(high = 700) {
            tap(row("checks"))
            scroll(200f)
            tap(button("Show all 30"))
            scroll(900f)
            val before = onNode(button("Show less")).fetchSemanticsNode().place.top
            assertTrue("$before", before in 100f..650f)
            mainClock.autoAdvance = false
            onNode(button("Show less")).performSemanticsAction(SemanticsActions.OnClick)
            val steps =
                follow {
                    onNode(
                        hasContentDescription(": The checks", substring = true),
                    ).fetchSemanticsNode().place.top
                }
            assertTrue("$before, $steps", steps.all { it in before - 1f..before + 1f })
        }
    }

    @Test
    fun `made anew, as when somebody opens his Fold, the same one is open at the same place`() {
        val app = InboxApp("?stove ${read()}")
        var saved by mutableStateOf(SaveableStateRegistry(null) { true })
        var isThere by mutableStateOf(true)
        runComposeUiTest {
            setContent {
                NockerlTheme {
                    CompositionLocalProvider(
                        LocalDensity provides Density(1f),
                        LocalSaveableStateRegistry provides saved,
                    ) {
                        if (isThere) Box(Modifier.size(443.dp, 900.dp)) { app.Inbox() }
                    }
                }
            }
            scroll(600f)
            val id = tops().keys.elementAt(3)
            tap(row(id))
            val before = tops()
            val all = saved.performSave()
            isThere = false
            waitForIdle()
            saved = SaveableStateRegistry(all) { true }
            isThere = true
            waitForIdle()
            assertEquals("[$id]", order().split(" ").single { it.startsWith("[") })
            assertEquals(before, tops())
        }
    }

    @Test
    fun `without animations everything is there at once`() {
        val app = InboxApp("*wood *snow -map").apply { change("wood", ::long) }
        app.shown(system = AnimationScale(0f)) {
            mainClock.autoAdvance = false
            onNode(row("wood")).performSemanticsAction(SemanticsActions.OnClick)
            val steps = follow(pictures = 10) { topOf("snow") }
            assertEquals("$steps", 1, steps.drop(2).toSet().size)
        }
    }

    @Test
    fun `of three hundred rows only the ones near the window exist, and the app gets more in time`() {
        val app = InboxApp((1..300).joinToString(" ") { "-r$it" }).apply { more = true }
        app.shown {
            assertTrue("${rowsSaid().size}", rowsSaid().size in 11..40)
            assertEquals(emptyList<String>(), app.asked)
            scroll(100_000f)
            assertEquals("r300", order().split(" ").last())
            assertEquals("once", listOf("more"), app.asked)
            app.entries = app.entries + messages("-last")
            app.more = false
            waitForIdle()
            assertEquals("once for this piece", listOf("more"), app.asked)
        }
    }

    @Test
    fun `the app hears that it is time for more when less than 600dp are below, on every screen`() {
        for (density in listOf(1f, 2f)) {
            val app = InboxApp((1..90).joinToString(" ") { "-r$it" }).apply { more = true }
            app.shown(wide = 220, high = 450, density = density) {
                while (app.asked.isEmpty()) scroll(20 * density)
                val range = onNode(hasScrollAction()).fetchSemanticsNode().config[VerticalScrollAxisRange]
                val below = (range.maxValue() - range.value()) / density
                assertTrue("$density pixels for each dp, and $below are below", below in 579f..600f)
            }
        }
    }

    @Test
    fun `another list is simply there, and begins at its beginning`() {
        val app = InboxApp(read())
        app.shown {
            scroll(700f)
            mainClock.autoAdvance = false
            app.show = NockerlInboxShow.ARCHIVED
            app.entries = messages("=a =b =c")
            assertEquals("a b c", follow(pictures = 2) { order() }.last())
            assertEquals("r1", 73f, topOf("a"))
        }
    }

    @Test
    fun `the keyboard goes from row to row, and whatever it is on can be seen`() {
        ShadowInstrumentation.getInstrumentation().setInTouchMode(false)
        val app = InboxApp(read())
        app.shown(high = 500) {
            onNode(row("r1")).performSemanticsAction(SemanticsActions.RequestFocus)
            repeat(12) {
                onRoot().performKeyInput { pressKey(Key.Tab) }
                waitForIdle()
            }
            val now = onNode(isFocused()).fetchSemanticsNode()
            assertTrue(SemanticsMatcher("r13") { "The r13," in it.config.toString() }.matches(now))
            assertTrue("${now.boundsInRoot}", now.boundsInRoot.height > 70 && now.boundsInRoot.bottom <= 500)
            onRoot().performKeyInput { pressKey(Key.Enter) }
            waitForIdle()
            assertTrue(onAllNodes(hasText("What there is to say about the r13.")).fetchSemanticsNodes().isNotEmpty())
        }
    }
}
