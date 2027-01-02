package com.dizyx.nockerl.design.gallery

import androidx.activity.OnBackPressedDispatcher
import androidx.activity.compose.LocalOnBackPressedDispatcherOwner
import androidx.compose.foundation.layout.Column
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.InputModeManager
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performTextReplacement
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.LayoutDirection
import com.dizyx.nockerl.design.components.NockerlButton
import com.dizyx.nockerl.design.components.NockerlIconButton
import com.dizyx.nockerl.design.components.NockerlPageHead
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

/** The search in the head of a page: where its field comes, who hears what, and where the keyboard is. One dp is one pixel. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = PHONE)
class PageHeadSearchTest {
    private var open by mutableStateOf("pumps")
    private var back by mutableStateOf<String?>(null)
    private var title by mutableStateOf<String?>(null)
    private var search by mutableStateOf<String?>(null)
    private var finds by mutableStateOf(true)
    private var direction by mutableStateOf(LayoutDirection.Ltr)
    private val heard = mutableListOf<String?>()
    private lateinit var system: OnBackPressedDispatcher
    private lateinit var input: InputModeManager

    @Before
    fun host() = declareHostActivity()

    @Composable
    private fun Page() {
        system = LocalOnBackPressedDispatcherOwner.current!!.onBackPressedDispatcher
        input = LocalInputModeManager.current
        val hears: (String?) -> Unit = {
            heard += it
            search = it
        }
        CompositionLocalProvider(LocalLayoutDirection provides direction) {
            Column {
                // Without another one, Android would give the keyboard back to the magnifier by itself.
                NockerlButton("Before it", onClick = {})
                NockerlPageHead(
                    pages = PumpWords,
                    open = open,
                    modifier = Modifier.testTag("head"),
                    onOpen = {
                        heard += "opens $it"
                        open = it
                    },
                    back = back,
                    onBack = { heard += "goes back" },
                    title = title,
                    search = search,
                    onSearch = hears.takeIf { finds },
                    searchLabel = "Search in all pumps",
                    actions = { NockerlIconButton(FileIcon, "New", onClick = { heard += "new" }) },
                )
                Text("Below")
                NockerlButton("One of them", onClick = {})
            }
        }
    }

    private fun shown(then: ComposeUiTest.() -> Unit) = showInChat(content = { Page() }) { then() }

    // While the field goes, nobody can write in it any more, but it still has its name.
    private val writes = SemanticsMatcher.keyIsDefined(SemanticsProperties.EditableText)
    private val magnifier = hasContentDescription("Search in all pumps") and !writes
    private val field = hasSetTextAction()
    private val cross = hasContentDescription("Close the search")
    private val plus = hasContentDescription("New")
    private val word = hasContentDescription("Pumps, 3")

    /** Where that is in the head, from the side where one begins to read. */
    private fun ComposeUiTest.at(what: SemanticsMatcher): Rect {
        val head = onNode(hasTestTag("head")).fetchSemanticsNode().place
        val its = onNode(what).fetchSemanticsNode().place.translate(-head.left, -head.top)
        if (direction == LayoutDirection.Ltr) return its
        return Rect(head.width - its.right, its.top, head.width - its.left, its.bottom)
    }

    private fun ComposeUiTest.isThere(what: SemanticsMatcher): Boolean =
        onAllNodes(what).fetchSemanticsNodes().any { it.layoutInfo.isPlaced }

    private fun ComposeUiTest.press(key: Key) {
        onNode(hasTestTag("head")).performKeyInput { pressKey(key) }
        waitForIdle()
    }

    private fun ComposeUiTest.begins() {
        onNode(magnifier).performClick()
        waitForIdle()
    }

    private fun said(): List<String?> = heard.toList().also { heard.clear() }

    @Test
    fun `the magnifier stands right before the buttons, and nothing else moves for it`() {
        for (qualifiers in listOf(PHONE, TABLET)) {
            RuntimeEnvironment.setQualifiers(qualifiers)
            for (way in listOf(null, "Pumps")) {
                back = way
                finds = false
                shown {
                    val begins = if (way == null) word else hasContentDescription("Back to Pumps")
                    val places = { listOf(begins, plus).map { at(it).run { topLeft to bottom } } }
                    val before = places()
                    assertEquals("without the app nobody searches", false, isThere(magnifier))
                    finds = true
                    waitForIdle()
                    assertEquals(before, places())
                    val (sign, button) = at(magnifier) to at(plus)
                    assertEquals("for a finger", 48f to 48f, sign.width to sign.height)
                    assertEquals(button.center - Offset(48f, 0f), sign.center)
                }
            }
        }
    }

    @Test
    fun `the field takes the place of everything, from where the words began to the end of the buttons`() {
        for ((qualifiers, begins) in listOf(PHONE to 20f, TABLET to 36f)) {
            RuntimeEnvironment.setQualifiers(qualifiers)
            for (reads in LayoutDirection.entries) {
                direction = reads
                search = null
                shown {
                    val (button, high) = at(plus) to at(hasTestTag("head")).height
                    begins()
                    val (sign, words, x) = listOf(magnifier, field, cross).map { at(it) }
                    // The sign is 21 wide, in the middle of what a finger hits.
                    assertEquals("$qualifiers $reads", begins, sign.center.x - 10.5f, 0.6f)
                    assertEquals("12 behind the magnifier", begins + 21 + 12, words.left, 0.6f)
                    assertEquals("the x stands where the last button stood", button.center.x, x.center.x, 0.6f)
                    assertEquals(x.left, words.right, 0.6f)
                    for (one in listOf(sign, words, x)) assertEquals(button.center.y, one.center.y, 0.6f)
                    assertEquals("the head is as high as before", high, at(hasTestTag("head")).height)
                    assertEquals(false to false, isThere(word) to isThere(plus))
                }
            }
        }
    }

    @Test
    fun `the app hears each letter, and the x, Escape and Back end it`() =
        shown {
            val ways =
                listOf<ComposeUiTest.() -> Unit>(
                    { onNode(cross).performClick() },
                    { press(Key.Escape) },
                    { runOnIdle { system.onBackPressed() } },
                )
            for (way in listOf(null, "Pumps")) {
                back = way
                waitForIdle()
                for (ends in ways) {
                    begins()
                    onNode(field).assertIsFocused().performTextInput("w")
                    onNode(field).performTextInput("a")
                    ends()
                    waitForIdle()
                    assertEquals(listOf("", "w", "wa", null), said())
                    assertEquals(true to false, isThere(plus) to isThere(field))
                }
            }
            runOnIdle { system.onBackPressed() }
            assertEquals("and then Back does what it did before", listOf<String?>("goes back"), said())

            // With back and title, Escape on the head ends the search and the title stays.
            title = "Projects"
            waitForIdle()
            begins()
            onNode(field).assertIsFocused().performTextInput("g")
            press(Key.Escape)
            assertEquals(listOf("", "g", null), said())
            assertEquals(true to false, isThere(hasText("Projects")) to isThere(field))
        }

    @Test
    fun `an app can begin it, change its words and end it by itself`() {
        search = "wa"
        shown {
            onNode(field and hasText("wa")).assertIsFocused().performTextInput("t")
            assertEquals(listOf<String?>("wat"), said())
            search = "water"
            waitForIdle()
            onNode(field and hasText("water")).performTextReplacement("")
            assertEquals("an empty field is still a search", listOf<String?>("") to true, said() to isThere(field))
            // The app opens what somebody has found, and that has nothing to search in.
            search = null
            finds = false
            back = "Pumps"
            waitForIdle()
            assertEquals(false to false, isThere(field) to isThere(magnifier))
            assertEquals(emptyList<String>(), said())
        }
    }

    @Test
    fun `at the end the keyboard is at the magnifier, unless somebody has gone somewhere else`() =
        shown {
            runOnIdle { input.requestInputMode(InputMode.Keyboard) }
            onNode(magnifier).requestFocus()
            press(Key.Enter)
            onNode(field).assertIsFocused()
            press(Key.Escape)
            onNode(magnifier).assertIsFocused()
            press(Key.Enter)
            onNode(hasText("One of them")).requestFocus()
            waitForIdle()
            search = null
            waitForIdle()
            onNode(hasText("One of them")).assertIsFocused()
        }

    @Test
    fun `nobody hits what the field covers, and as soon as one sees another word again, it can be tapped`() =
        shown {
            val (other, button) = listOf(hasText("Light"), plus).map { onNode(it).fetchSemanticsNode().place.center }
            val place = at(magnifier).left
            mainClock.autoAdvance = false
            onNode(magnifier).performClick()
            for (picture in 1..20) {
                frame()
                tap(other)
                assertEquals("$picture", listOf<String?>(""), heard)
            }
            // The x has come to where the button was.
            tap(button)
            assertEquals(listOf("", null), said())
            repeat(10) { frame() }
            assertTrue("the magnifier is still on its way", at(magnifier).left < place - 1)
            tap(other)
            assertEquals(listOf<String?>("opens light"), said())
            repeat(60) { frame() }
            assertEquals(false, isThere(field))
        }

    @Test
    fun `on its way nothing jumps, and without motion all of it is there at once`() {
        for (scale in listOf(1f, 0f)) {
            search = null
            runComposeUiTest(effectContext = AnimationScale(scale)) {
                mainClock.autoAdvance = false
                setContent { NockerlTheme { Page() } }
                repeat(3) { frame() }
                val begins = at(magnifier).left
                search = ""
                val way = List(if (scale == 0f) 3 else 50) { frame().at(magnifier).left }
                assertEquals("$way", 20 - 13.5f, way.last(), 0.6f)
                if (scale == 1f) {
                    val steps = (listOf(begins) + way).zipWithNext { from, to -> from - to }
                    assertTrue("$steps", steps.max() < 90 && steps.min() > -2 && steps.count { it > 1 } > 8)
                }
            }
        }
    }
}

private const val PHONE = "w443dp-h970dp-mdpi"
private const val TABLET = "w1280dp-h800dp-mdpi"
