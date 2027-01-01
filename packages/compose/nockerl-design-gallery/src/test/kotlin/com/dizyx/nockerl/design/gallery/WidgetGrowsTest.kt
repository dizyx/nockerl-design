package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.InputModeManager
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isHeading
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.test.swipeUp
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlFilterKind
import com.dizyx.nockerl.design.components.NockerlFilterPill
import com.dizyx.nockerl.design.components.NockerlFilterValue
import com.dizyx.nockerl.design.components.NockerlWidget
import com.dizyx.nockerl.design.components.NockerlWidgetGrid
import com.dizyx.nockerl.design.components.NockerlWidgetGridItem
import com.dizyx.nockerl.design.components.NockerlWidgetShape.LARGE
import com.dizyx.nockerl.design.components.NockerlWidgetShape.SQUARE
import com.dizyx.nockerl.design.components.NockerlWidgetShape.TALL
import com.dizyx.nockerl.design.components.NockerlWidgetShape.WIDE
import com.dizyx.nockerl.design.components.NockerlWidgetState.FAILED
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * What a widget that grows does: the tap on its head, TalkBack, the `large` an app keeps, a `largeBody` that
 * comes later, scrolling lists, Escape, the page that scrolls along, 58 cards, the place in a list that stays.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
class WidgetGrowsTest {
    @Before
    fun host() {
        declareHostActivity()
        turnScreenReaderOn()
    }

    @Test
    fun `tapping a card makes it larger, TalkBack hears its role and state, and tapping its head shrinks it`() {
        val heard = mutableListOf<List<String>>()
        val opened = mutableListOf<String?>()
        val items =
            listOf(
                NockerlWidgetGridItem("errors", "Errors", SQUARE, grows = LARGE),
                NockerlWidgetGridItem("log", "Log", TALL, grows = WIDE),
                NockerlWidgetGridItem("news", "News", SQUARE),
            )
        showInChat(content = {
            GrowingPage(widgets = items, onLarge = { heard += it }) { id, modifier ->
                NockerlWidget(
                    title = id,
                    modifier = modifier,
                    body = smallRows,
                    largeBody = largeRows,
                    onOpen = { opened += it },
                )
            }
        }) {
            val errorsHead = headOf("errors").fetchSemanticsNode()
            assertEquals(Role.Button, errorsHead.config.getOrNull(SemanticsProperties.Role))
            assertEquals("Collapsed", errorsHead.config.getOrNull(SemanticsProperties.StateDescription))
            assertEquals("Make larger", errorsHead.config.getOrNull(SemanticsActions.OnClick)?.label)
            assertNull(
                "non-growing card has no expanded state",
                headOf("news").fetchSemanticsNode().config.getOrNull(SemanticsProperties.StateDescription),
            )

            // Errors grows from a square to the full width, Log from a tall card to one that is wide as well.
            headOf("errors").performSemanticsAction(SemanticsActions.OnClick)
            waitForIdle()
            headOf("log").performSemanticsAction(SemanticsActions.OnClick)
            waitForIdle()
            assertEquals(listOf(listOf("errors"), listOf("errors", "log")), heard)
            assertEquals(
                "Expanded",
                headOf("errors").fetchSemanticsNode().config.getOrNull(SemanticsProperties.StateDescription),
            )
            assertEquals(
                "Make small",
                headOf("errors")
                    .fetchSemanticsNode()
                    .config
                    .getOrNull(SemanticsActions.OnClick)
                    ?.label,
            )
            assertEquals(412f, onNodeWithTag("errors").fetchSemanticsNode().place.width, 1f)
            assertEquals(412f, onNodeWithTag("errors").fetchSemanticsNode().place.height, 1f)
            assertEquals(412f, onNodeWithTag("log").fetchSemanticsNode().place.width, 1f)
            assertEquals(412f, onNodeWithTag("log").fetchSemanticsNode().place.height, 1f)

            // The large body stands there, and a tap on one of its rows opens the row without shrinking the card.
            onAllNodes(isHeading() and hasText("What it means")).assertCountEquals(2)
            onAllNodes(hasContentDescription("Shop, Since noon"))[0].performClick()
            waitForIdle()
            assertEquals(listOf<String?>("shop"), opened)
            assertEquals(
                "Expanded",
                headOf("errors").fetchSemanticsNode().config.getOrNull(SemanticsProperties.StateDescription),
            )

            // A tap on the head shrinks again, and a card that cannot grow opens itself as before.
            headOf("errors").performSemanticsAction(SemanticsActions.OnClick)
            waitForIdle()
            assertEquals(listOf("log"), heard.last())
            assertEquals(200f, onNodeWithTag("errors").fetchSemanticsNode().place.width, 1f)
            headOf("news").performSemanticsAction(SemanticsActions.OnClick)
            waitForIdle()
            assertEquals(listOf<String?>("shop", null), opened)
        }
    }

    @Test
    fun `controlled large has the last word, and without a grid a card never grows`() {
        var large by mutableStateOf(listOf("log", "news", "gone"))
        val heard = mutableListOf<List<String>>()
        val items =
            listOf(
                NockerlWidgetGridItem("errors", "Errors", SQUARE, grows = LARGE),
                NockerlWidgetGridItem("log", "Log", TALL, grows = WIDE),
                NockerlWidgetGridItem("news", "News", SQUARE),
            )
        showInChat(content = {
            GrowingPage(widgets = items, large = large, onLarge = { heard += it }) { id, modifier ->
                NockerlWidget(title = id, modifier = modifier, body = smallRows, largeBody = largeRows)
            }
        }) {
            assertEquals(
                "Collapsed",
                headOf("errors").fetchSemanticsNode().config.getOrNull(SemanticsProperties.StateDescription),
            )
            assertEquals(
                "Expanded",
                headOf("log").fetchSemanticsNode().config.getOrNull(SemanticsProperties.StateDescription),
            )
            headOf("errors").performClick()
            waitForIdle()
            assertEquals(listOf("log", "news", "gone", "errors"), heard.single())
            assertEquals(
                "still collapsed until app updates large",
                "Collapsed",
                headOf("errors").fetchSemanticsNode().config.getOrNull(SemanticsProperties.StateDescription),
            )
            large = heard.single()
            waitForIdle()
            assertEquals(
                "Expanded",
                headOf("errors").fetchSemanticsNode().config.getOrNull(SemanticsProperties.StateDescription),
            )
        }

        showInChat(
            content = { InCard(203, 203) { NockerlWidget("Errors", body = smallRows, largeBody = largeRows) } },
        ) {
            assertEquals(
                emptyList<String>(),
                onAllNodes(hasClickAction()).fetchSemanticsNodes().map { it.id.toString() },
            )
            onNodeWithText("What it means").assertDoesNotExist()
        }
    }

    @Test
    fun `when largeBody arrives later, the card grows at once without loading and fades the large body in`() {
        var arrived by mutableStateOf(false)
        val items = listOf(NockerlWidgetGridItem("errors", "Errors", SQUARE, grows = LARGE))
        showInChat(content = {
            GrowingPage(widgets = items) { _, modifier ->
                NockerlWidget(
                    title = "Errors",
                    modifier = modifier,
                    value = "3",
                    says = "today",
                    state = FAILED,
                    body = errorsSmall,
                    largeBody = if (arrived) errorsLarge else emptyList(),
                    sign = ::widgetSign,
                )
            }
        }) {
            headOf("Errors").performClick()
            waitForIdle()
            assertEquals(412f, onNodeWithTag("errors").fetchSemanticsNode().place.width, 1f)
            assertEquals(412f, onNodeWithTag("errors").fetchSemanticsNode().place.height, 1f)
            assertFalse("nothing says loading", readingOrder().any { "loading" in it.lowercase() })
            onNode(hasContentDescription("The connection was lost", substring = true)).assertDoesNotExist()

            arrived = true
            waitForIdle()
            onNode(hasContentDescription("The connection was lost", substring = true)).assertExists()
        }
    }

    @Test
    fun `in a large card free room is below all lists, lists scroll and fade, and Escape shrinks with focus kept`() {
        lateinit var input: InputModeManager
        val items =
            listOf(
                NockerlWidgetGridItem("servers", "Servers", SQUARE, grows = LARGE),
                NockerlWidgetGridItem("keys", "Keys", SQUARE, grows = TALL),
                NockerlWidgetGridItem("long", "Long", SQUARE, grows = WIDE),
            )
        showInChat(content = {
            input = LocalInputModeManager.current
            GrowingPage(widgets = items, large = listOf("servers", "keys", "long")) { id, modifier ->
                when (id) {
                    "servers" -> ServersCard(modifier)
                    "keys" -> KeysCard(modifier)
                    else ->
                        NockerlWidget(
                            "A title that is much longer than the card has room for in one line",
                            modifier,
                            value = "7",
                            body = smallRows,
                            largeBody = largeRows,
                        )
                }
            }
        }) { colors ->
            // The free room of a large card stands below its last list, not between two of them.
            val mailRow = onNode(hasContentDescription("mail, 2 cores", substring = true)).fetchSemanticsNode().place
            val backupsHeading = onNodeWithText("Backups").fetchSemanticsNode().place
            assertTrue(
                "heading stands close below first table: ${backupsHeading.top - mailRow.bottom}",
                backupsHeading.top - mailRow.bottom in 0f..24f,
            )

            // The list of Keys has more rows than the card has room for, so a finger slide scrolls it.
            val firstBefore = onNode(hasContentDescription("Key 1, 2 min")).fetchSemanticsNode().place.top
            onNodeWithTag("keys").performTouchInput { swipeUp(startY = bottom - 20f, endY = top + 90f) }
            waitForIdle()
            val firstAfter = onNode(hasContentDescription("Key 1, 2 min")).fetchSemanticsNode().place.top
            assertTrue("list scrolled: before=$firstBefore after=$firstAfter", firstAfter < firstBefore - 20f)

            // The long title ends before the arrows at the upper right: their box takes 44dp of the card,
            // and the 7dp just before it hold no ink of the title.
            val longBox = onNodeWithTag("long").fetchSemanticsNode().place
            val gapInk =
                screenshot().strongestIn(
                    Rect(longBox.right - 44f, longBox.top + 14f, longBox.right - 37f, longBox.top + 36f),
                    colors.cardSurface1,
                ) { dot, ground -> dot.farFrom(ground) }
            assertTrue("title leaves clear gap before upper-right arrows: gapInk=$gapInk", gapInk < 20)

            // A keyboard reaches the head of a card.
            runOnIdle { input.requestInputMode(InputMode.Keyboard) }
            headOf("Keys").requestFocus()
            headOf("Keys").assertIsFocused()
        }
    }

    @Test
    fun `Escape shrinks a large card and keeps focus on its head`() {
        lateinit var input: InputModeManager
        val items = listOf(NockerlWidgetGridItem("keys", "Keys", SQUARE, grows = TALL))
        showInChat(content = {
            input = LocalInputModeManager.current
            GrowingPage(widgets = items) { _, modifier -> KeysCard(modifier) }
        }) {
            headOf("Keys").performClick()
            waitForIdle()
            assertEquals(
                "Expanded",
                headOf("Keys").fetchSemanticsNode().config.getOrNull(SemanticsProperties.StateDescription),
            )
            runOnIdle { input.requestInputMode(InputMode.Keyboard) }
            headOf("Keys").requestFocus()
            onNodeWithTag("keys").performKeyInput { pressKey(Key.Escape) }
            waitForIdle()
            assertEquals(
                "Collapsed",
                headOf("Keys").fetchSemanticsNode().config.getOrNull(SemanticsProperties.StateDescription),
            )
            headOf("Keys").assertIsFocused()
        }
    }

    @Test
    fun `the page scrolls along so a growing card stands above the filter pill`() {
        val scroll = ScrollState(0)
        val items =
            List(6) { i ->
                NockerlWidgetGridItem("w$i", "Widget $i", SQUARE, grows = LARGE)
            }
        showInChat(content = {
            NockerlFilterPill(
                count = items.size,
                says = "widgets",
                value = NockerlFilterValue(),
                onChange = {},
                kinds = listOf(NockerlFilterKind("logs", "Logs", WidgetSigns.load.icon)),
                modifier = Modifier.width(443.dp).height(640.dp),
            ) { free ->
                Column(
                    Modifier
                        .fillMaxSize()
                        .verticalScroll(scroll)
                        .padding(horizontal = 15.dp)
                        .padding(bottom = free),
                ) {
                    Spacer(Modifier.height(60.dp))
                    NockerlWidgetGrid(widgets = items) { id, _ ->
                        NockerlWidget(
                            id,
                            Modifier.testTag(id),
                            body = errorsSmall,
                            largeBody = errorsLarge,
                            sign = ::widgetSign,
                        )
                    }
                }
            }
        }) {
            val before = scroll.value
            // A card near the bottom of the 640dp that the pill leaves open is the one that is tapped.
            headOf("w4").performClick()
            waitForIdle()
            assertTrue("page scrolled down: before=$before after=${scroll.value}", scroll.value > before + 40)
            val cardBottom = onNodeWithTag("w4").fetchSemanticsNode().boundsInWindow.bottom
            assertTrue("card bottom ($cardBottom) stands above pill", cardBottom < 640f - 50f)
        }
    }

    @Test
    fun `58 cards cost no more than the ones near the window`() {
        val asked = mutableSetOf<String>()
        val items = List(58) { i -> NockerlWidgetGridItem("w$i", "Widget $i", SQUARE, grows = LARGE) }
        showInChat(content = {
            GrowingPage(widgets = items) { id, _ ->
                asked += id
                NockerlWidget(id, body = smallRows, largeBody = largeRows)
            }
        }) {
            assertTrue("only visible + buffer composed, got ${asked.size}", asked.size <= 16)
        }
    }

    @Test
    fun `scroll position stays when another card grows and resets after shrinking and growing again`() {
        val items =
            listOf(
                NockerlWidgetGridItem("keys", "Keys", SQUARE, grows = TALL),
                NockerlWidgetGridItem("errors", "Errors", SQUARE, grows = LARGE),
            )
        showInChat(content = {
            GrowingPage(widgets = items) { id, modifier ->
                if (id == "keys") {
                    KeysCard(modifier)
                } else {
                    NockerlWidget("Errors", modifier, body = smallRows, largeBody = largeRows)
                }
            }
        }) {
            headOf("Keys").performClick()
            waitForIdle()
            val topAtStart = onNode(hasContentDescription("Key 1, 2 min")).fetchSemanticsNode().place.top
            onNodeWithTag("keys").performTouchInput { swipeUp(startY = bottom - 20f, endY = top + 90f) }
            waitForIdle()
            val topScrolled = onNode(hasContentDescription("Key 1, 2 min")).fetchSemanticsNode().place.top
            assertTrue("keys scrolled", topScrolled < topAtStart - 20f)

            // Another card grows, and the list of Keys stays where the finger left it.
            headOf("Errors").performClick()
            waitForIdle()
            val topAfterOther = onNode(hasContentDescription("Key 1, 2 min")).fetchSemanticsNode().place.top
            val cardShift = onNodeWithTag("keys").fetchSemanticsNode().place.top
            assertEquals("scroll kept relative to card", topScrolled, topAfterOther - cardShift, 4f)

            // Keys shrinks and grows again, and begins its list at the top once more.
            headOf("Keys").performClick()
            waitForIdle()
            headOf("Keys").performClick()
            waitForIdle()
            val cardShift2 = onNodeWithTag("keys").fetchSemanticsNode().place.top
            val topReset = onNode(hasContentDescription("Key 1, 2 min")).fetchSemanticsNode().place.top
            assertEquals("scroll reset to top", topAtStart, topReset - cardShift2, 4f)
        }
    }

    @Test
    fun `in one column wide is square and large is tall`() {
        val items =
            listOf(
                NockerlWidgetGridItem("a", "A", SQUARE, grows = WIDE),
                NockerlWidgetGridItem("b", "B", SQUARE, grows = LARGE),
            )
        showInChat(content = {
            GrowingPage(widgets = items, wide = 240, large = listOf("a", "b")) { id, modifier ->
                NockerlWidget(id, modifier, body = smallRows, largeBody = largeRows)
            }
        }) {
            val a = onNodeWithTag("a").fetchSemanticsNode().place
            val b = onNodeWithTag("b").fetchSemanticsNode().place
            assertEquals("wide is square in 1 column", a.width, a.height, 2f)
            assertTrue("large is tall in 1 column: ${b.height} vs ${b.width}", b.height > b.width * 1.8f)
        }
    }

    @Test
    fun `the last card on a page that had nothing to scroll before scrolls into view when grown`() {
        val scroll = ScrollState(0)
        val items = List(4) { i -> NockerlWidgetGridItem("c$i", "Card $i", SQUARE, grows = LARGE) }
        showInChat(content = {
            // The 440dp of view room hold 2 rows of 200dp squares (412dp), so nothing scrolls before the tap.
            GrowingPage(widgets = items, high = 440, scroll = scroll) { id, modifier ->
                NockerlWidget(id, modifier, body = smallRows, largeBody = largeRows)
            }
        }) {
            assertEquals("nothing to scroll before", 0, scroll.maxValue)
            headOf("c3").performClick()
            waitForIdle()
            assertTrue("page became scrollable and scrolled to show c3: scroll=${scroll.value}", scroll.value > 150)
        }
    }
}
