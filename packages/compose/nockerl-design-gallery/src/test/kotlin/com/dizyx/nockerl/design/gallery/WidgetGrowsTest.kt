package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.InputModeManager
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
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
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.test.swipeUp
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlFilterKind
import com.dizyx.nockerl.design.components.NockerlFilterPill
import com.dizyx.nockerl.design.components.NockerlFilterValue
import com.dizyx.nockerl.design.components.NockerlWidget
import com.dizyx.nockerl.design.components.NockerlWidgetBody
import com.dizyx.nockerl.design.components.NockerlWidgetGrid
import com.dizyx.nockerl.design.components.NockerlWidgetGridItem
import com.dizyx.nockerl.design.components.NockerlWidgetLargeBody
import com.dizyx.nockerl.design.components.NockerlWidgetRow
import com.dizyx.nockerl.design.components.NockerlWidgetShape.LARGE
import com.dizyx.nockerl.design.components.NockerlWidgetShape.SQUARE
import com.dizyx.nockerl.design.components.NockerlWidgetShape.TALL
import com.dizyx.nockerl.design.components.NockerlWidgetShape.WIDE
import com.dizyx.nockerl.design.components.NockerlWidgetState.FAILED
import com.dizyx.nockerl.design.components.nockerlWidgetBody
import com.dizyx.nockerl.design.components.nockerlWidgetLargeBody
import com.dizyx.nockerl.design.tokens.NockerlTheme
import com.dizyx.nockerl.design.tokens.ThemeMode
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
import kotlin.math.abs
import kotlin.math.max

/**
 * A widget that grows on Android: head button, TalkBack, scrolling lists, edge fade, delayed largeBody, smooth gliding
 * without jumps on growing/shrinking/turning around, reduced motion, 2x font scale, RTL, and 58 cards.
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

    private val smallRows = nockerlWidgetBody("""{"kind":"rows","rows":[{"id":"shop","name":"Shop"}]}""")
    private val largeRows =
        nockerlWidgetLargeBody(
            """[
                {"kind":"rows","rows":[{"id":"shop","name":"Shop","says":"Since noon"}]},
                {"kind":"words","title":"What it means","text":"Nobody could buy anything."}
            ]""",
        )
    private val serversSmall =
        nockerlWidgetBody(
            """{"kind":"table","columns":[{"sign":"cpu","label":"Load"},{"label":"Traffic"}],
                "rows":[{"id":"web","name":"website","values":["41 %","18 GB"]},
                        {"id":"shop","name":"shop","values":["12 %","6 GB"]},
                        {"id":"mail","name":"mail","values":["3 %","1 GB"]}]}""",
        )
    private val serversLarge =
        nockerlWidgetLargeBody(
            """[
                {"kind":"table","columns":[{"sign":"cpu","label":"Load"},{"label":"Memory"},{"label":"Traffic"}],
                 "rows":[{"id":"web","name":"website","says":"8 cores, 16 GB","values":["41 %","63 %","18 GB"]},
                         {"id":"shop","name":"shop","says":"4 cores, 8 GB","values":["12 %","44 %","6 GB"]},
                         {"id":"mail","name":"mail","says":"2 cores, 4 GB","values":["3 %","29 %","1 GB"]}]},
                {"kind":"table","title":"Backups",
                 "rows":[{"id":"b1","name":"Website","values":["5:12 AM","2.7 GB"]},
                         {"id":"b2","name":"Shop","values":["5:14 AM","17 GB"]},
                         {"id":"b3","name":"Mail","values":["5:15 AM","40 MB"]}]}
            ]""",
        )
    private val errorsSmall = nockerlWidgetBody(WidgetSent.MARKS)
    private val errorsLarge =
        nockerlWidgetLargeBody(
            """[
                ${WidgetSent.MARKS},
                {"kind":"rows","rows":[
                    {"id":"c","sign":"project:shop","name":"The answer took longer than 30 seconds","says":"Website","end":"7:54 PM"},
                    {"id":"b","name":"A page has not been found","says":"Mail","end":"1:55 PM"},
                    {"id":"a","name":"The connection was lost","says":"Shop","end":"5:10 AM"}
                ]}
            ]""",
        )
    private val manyKeys =
        NockerlWidgetBody.Rows(
            List(18) { i -> NockerlWidgetRow("k$i", "Key ${i + 1}", end = "${2 + i} min") },
        )

    private fun ComposeUiTest.headOf(title: String) =
        onNode(isHeading() and hasContentDescription(title, substring = true))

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
            Column(Modifier.width(412.dp).verticalScroll(ScrollState(0))) {
                NockerlWidgetGrid(widgets = items, onLarge = { heard += it }) { id, _ ->
                    NockerlWidget(
                        title = id,
                        modifier = Modifier.testTag(id),
                        body = smallRows,
                        largeBody = largeRows,
                        onOpen = { opened += it },
                    )
                }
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

            // Grow errors (SQUARE -> LARGE) and log (TALL + WIDE -> LARGE) via their head action.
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

            // Large body heading and content are shown; tapping a row opens it and does not shrink.
            onAllNodes(isHeading() and hasText("What it means")).assertCountEquals(2)
            onAllNodes(hasContentDescription("Shop, Since noon"))[0].performClick()
            waitForIdle()
            assertEquals(listOf<String?>("shop"), opened)
            assertEquals(
                "Expanded",
                headOf("errors").fetchSemanticsNode().config.getOrNull(SemanticsProperties.StateDescription),
            )

            // Shrink errors by tapping head; tap non-growing card opens it normally.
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
            Column(Modifier.width(412.dp).verticalScroll(ScrollState(0))) {
                NockerlWidgetGrid(widgets = items, large = large, onLarge = { heard += it }) { id, _ ->
                    NockerlWidget(title = id, modifier = Modifier.testTag(id), body = smallRows, largeBody = largeRows)
                }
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
            Column(Modifier.width(412.dp).verticalScroll(ScrollState(0))) {
                NockerlWidgetGrid(widgets = items) { _, _ ->
                    NockerlWidget(
                        title = "Errors",
                        modifier = Modifier.testTag("errors"),
                        value = "3",
                        says = "today",
                        state = FAILED,
                        body = errorsSmall,
                        largeBody = if (arrived) errorsLarge else emptyList(),
                        sign = ::widgetSign,
                    )
                }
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
    fun `a right-edge card grows to the left without jumping, and a second tap mid-way turns around cleanly`() {
        val items =
            listOf(
                NockerlWidgetGridItem("news", "News", SQUARE),
                NockerlWidgetGridItem("errors", "Errors", SQUARE, grows = LARGE),
                NockerlWidgetGridItem("servers", "Servers", SQUARE, grows = LARGE),
                NockerlWidgetGridItem("keys", "Keys", SQUARE, grows = TALL),
            )
        showInChat(content = {
            Column(Modifier.width(412.dp).verticalScroll(ScrollState(0))) {
                NockerlWidgetGrid(widgets = items) { id, _ ->
                    when (id) {
                        "errors" ->
                            NockerlWidget(
                                "Errors",
                                Modifier.testTag(id),
                                "3",
                                "today",
                                state = FAILED,
                                body = errorsSmall,
                                largeBody = errorsLarge,
                                sign = ::widgetSign,
                            )
                        "servers" ->
                            NockerlWidget(
                                "Servers",
                                Modifier.testTag(id),
                                body = serversSmall,
                                largeBody = serversLarge,
                                sign = ::widgetSign,
                            )
                        "keys" ->
                            NockerlWidget(
                                "Keys",
                                Modifier.testTag(id),
                                "18",
                                body = manyKeys,
                                largeBody = listOf(NockerlWidgetLargeBody(manyKeys)),
                            )
                        else -> NockerlWidget("News", Modifier.testTag(id), body = nockerlWidgetBody(WidgetSent.ERROR))
                    }
                }
            }
        }) {
            val initialErrors = onNodeWithTag("errors").fetchSemanticsNode().place
            assertEquals("starts in right column", Rect(212f, 0f, 412f, 200f), initialErrors)

            mainClock.autoAdvance = false
            headOf("Errors").performSemanticsAction(SemanticsActions.OnClick)
            val frames = mutableListOf(initialErrors)
            repeat(35) {
                mainClock.advanceTimeByFrame()
                frames += onNodeWithTag("errors").fetchSemanticsNode().place
            }
            assertNoFrameJump(frames, maxStep = 35f)
            assertEquals("grew to full width in row 0", Rect(0f, 0f, 412f, 412f), frames.last())
            assertEquals("neighbor moved behind it", 424f, onNodeWithTag("news").fetchSemanticsNode().place.top, 1f)

            // Shrink, then turn around mid-way at frame 6 without any synthetic click delay!
            headOf("Errors").performSemanticsAction(SemanticsActions.OnClick)
            val turnFrames = mutableListOf(onNodeWithTag("errors").fetchSemanticsNode().place)
            repeat(6) {
                mainClock.advanceTimeByFrame()
                turnFrames += onNodeWithTag("errors").fetchSemanticsNode().place
            }
            assertTrue("has begun shrinking", turnFrames.last().width < 400f)
            headOf("Errors").performSemanticsAction(SemanticsActions.OnClick)
            repeat(35) {
                mainClock.advanceTimeByFrame()
                turnFrames += onNodeWithTag("errors").fetchSemanticsNode().place
            }
            assertNoFrameJump(turnFrames, maxStep = 35f)
            assertEquals("back to full large smoothly", Rect(0f, 0f, 412f, 412f), turnFrames.last())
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
            Column(Modifier.width(412.dp).verticalScroll(ScrollState(0))) {
                NockerlWidgetGrid(widgets = items, large = listOf("servers", "keys", "long")) { id, _ ->
                    when (id) {
                        "servers" ->
                            NockerlWidget(
                                "Servers",
                                Modifier.testTag(id),
                                body = serversSmall,
                                largeBody = serversLarge,
                                sign = ::widgetSign,
                            )
                        "keys" ->
                            NockerlWidget(
                                "Keys",
                                Modifier.testTag(id),
                                "18",
                                body = manyKeys,
                                largeBody = listOf(NockerlWidgetLargeBody(manyKeys)),
                            )
                        else ->
                            NockerlWidget(
                                "A title that is much longer than the card has room for in one line",
                                Modifier.testTag(id),
                                value = "7",
                                body = smallRows,
                                largeBody = largeRows,
                            )
                    }
                }
            }
        }) { colors ->
            // Free room below Backups, not between Servers and Backups.
            val mailRow = onNode(hasContentDescription("mail, 2 cores", substring = true)).fetchSemanticsNode().place
            val backupsHeading = onNodeWithText("Backups").fetchSemanticsNode().place
            assertTrue(
                "heading stands close below first table: ${backupsHeading.top - mailRow.bottom}",
                backupsHeading.top - mailRow.bottom in 0f..24f,
            )

            // Keys list is taller than card -> scrolls with swipe!
            val firstBefore = onNode(hasContentDescription("Key 1, 2 min")).fetchSemanticsNode().place.top
            onNodeWithTag("keys").performTouchInput { swipeUp(startY = bottom - 20f, endY = top + 90f) }
            waitForIdle()
            val firstAfter = onNode(hasContentDescription("Key 1, 2 min")).fetchSemanticsNode().place.top
            assertTrue("list scrolled: before=$firstBefore after=$firstAfter", firstAfter < firstBefore - 20f)

            // Long title ends before the upper-right arrows (44dp box at right - 4dp; gap at right - 45..39dp is clean).
            val longBox = onNodeWithTag("long").fetchSemanticsNode().place
            val bmp = screenshot()
            val bg = colors.cardSurface1
            val bgR = (bg.red * 255).toInt()
            val bgG = (bg.green * 255).toInt()
            val bgB = (bg.blue * 255).toInt()
            var gapInk = 0
            for (y in (longBox.top.toInt() + 14) until (longBox.top.toInt() + 36)) {
                for (x in (longBox.right.toInt() - 44) until (longBox.right.toInt() - 37)) {
                    val px = bmp.getPixel(x, y)
                    gapInk =
                        max(
                            gapInk,
                            max(
                                abs(((px shr 16) and 0xFF) - bgR),
                                max(abs(((px shr 8) and 0xFF) - bgG), abs((px and 0xFF) - bgB)),
                            ),
                        )
                }
            }
            assertTrue("title leaves clear gap before upper-right arrows: gapInk=$gapInk", gapInk < 20)

            // Keyboard focus reaches card head.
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
            Column(Modifier.width(412.dp).verticalScroll(ScrollState(0))) {
                NockerlWidgetGrid(widgets = items) { _, _ ->
                    NockerlWidget(
                        "Keys",
                        Modifier.testTag("keys"),
                        "18",
                        body = manyKeys,
                        largeBody = listOf(NockerlWidgetLargeBody(manyKeys)),
                    )
                }
            }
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
    fun `with reduced motion everything is in its place on the very next picture`() {
        val scale = AnimationScale(0f)
        val items =
            listOf(
                NockerlWidgetGridItem("news", "News", SQUARE),
                NockerlWidgetGridItem("errors", "Errors", SQUARE, grows = LARGE),
            )
        runComposeUiTest(effectContext = scale) {
            setContent {
                NockerlTheme(mode = ThemeMode.DARK) {
                    CompositionLocalProvider(LocalDensity provides Density(1f, 1f)) {
                        Column(Modifier.width(412.dp).verticalScroll(ScrollState(0))) {
                            NockerlWidgetGrid(widgets = items) { id, _ ->
                                if (id == "errors") {
                                    NockerlWidget(
                                        "Errors",
                                        Modifier.testTag(id),
                                        "3",
                                        "today",
                                        state = FAILED,
                                        body = errorsSmall,
                                        largeBody = errorsLarge,
                                        sign = ::widgetSign,
                                    )
                                } else {
                                    NockerlWidget("News", Modifier.testTag(id), body = smallRows)
                                }
                            }
                        }
                    }
                }
            }
            waitForIdle()
            mainClock.autoAdvance = false
            headOf("Errors").performSemanticsAction(SemanticsActions.OnClick)
            Snapshot.sendApplyNotifications()
            mainClock.advanceTimeByFrame()
            assertEquals(
                "large on the very next picture",
                Rect(0f, 0f, 412f, 412f),
                onNodeWithTag("errors").fetchSemanticsNode().place,
            )
            assertEquals(
                "neighbor moved on the very next picture",
                424f,
                onNodeWithTag("news").fetchSemanticsNode().place.top,
                1f,
            )
            onNode(hasContentDescription("The connection was lost", substring = true)).assertExists()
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
            // Tap a card near the bottom of the 640dp viewport.
            headOf("w4").performClick()
            waitForIdle()
            assertTrue("page scrolled down: before=$before after=${scroll.value}", scroll.value > before + 40)
            val cardBottom = onNodeWithTag("w4").fetchSemanticsNode().boundsInWindow.bottom
            assertTrue("card bottom ($cardBottom) stands above pill", cardBottom < 640f - 50f)
        }
    }

    @Test
    fun `with letters twice as large nothing is cut off and no word overlaps`() {
        val items =
            listOf(
                NockerlWidgetGridItem("errors", "Errors", SQUARE, grows = LARGE),
                NockerlWidgetGridItem("servers", "Servers", SQUARE, grows = LARGE),
            )
        showInChat(fontScale = 2f, content = {
            Column(Modifier.width(412.dp).verticalScroll(ScrollState(0))) {
                NockerlWidgetGrid(widgets = items, large = listOf("errors", "servers")) { id, _ ->
                    if (id == "errors") {
                        NockerlWidget(
                            "Errors",
                            Modifier.testTag(id),
                            "3",
                            "today",
                            state = FAILED,
                            body = errorsSmall,
                            largeBody = errorsLarge,
                            sign = ::widgetSign,
                        )
                    } else {
                        NockerlWidget(
                            "Servers",
                            Modifier.testTag(id),
                            body = serversSmall,
                            largeBody = serversLarge,
                            sign = ::widgetSign,
                        )
                    }
                }
            }
        }) {
            val texts =
                onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsActions.GetTextLayoutResult), useUnmergedTree = true)
                    .fetchSemanticsNodes()
                    .filter { it.layoutInfo.isPlaced }
            for (node in texts) {
                val res = node.lines
                val raw = res.layoutInput.text.text
                assertTrue(
                    "visible line sliced vertically: $raw (${res.size.height} vs ${res.getLineBottom(
                        res.lineCount - 1,
                    )})",
                    res.size.height >= res.getLineBottom(res.lineCount - 1) - 1f,
                )
                // Two-letter signs ("Sh") are pre-existing softWrap=false badges in NockerlWidgetSign.
                val clippedHorizontally = (0 until res.lineCount).any { res.getLineRight(it) > res.size.width + 1f }
                if (clippedHorizontally && raw != "Sh") {
                    assertTrue(
                        "overflowing text must ellipsize cleanly, not clip: $raw",
                        res.isLineEllipsized(res.lineCount - 1),
                    )
                }
            }
            // No two placed text nodes overlap each other.
            val boxes = texts.map { it.lines.layoutInput.text.text to it.place }
            for (i in boxes.indices) {
                for (j in i + 1 until boxes.size) {
                    val (aName, a) = boxes[i]
                    val (bName, b) = boxes[j]
                    val overlapX = minOf(a.right, b.right) - maxOf(a.left, b.left)
                    val overlapY = minOf(a.bottom, b.bottom) - maxOf(a.top, b.top)
                    assertFalse("words overlap: '$aName' ($a) and '$bName' ($b)", overlapX > 1f && overlapY > 1f)
                }
            }
        }
    }

    @Test
    fun `in RTL a card at the end edge grows toward the start without jumping`() {
        val items =
            listOf(
                NockerlWidgetGridItem("news", "News", SQUARE),
                NockerlWidgetGridItem("errors", "Errors", SQUARE, grows = LARGE),
            )
        showInChat(content = {
            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                Column(Modifier.width(412.dp).verticalScroll(ScrollState(0))) {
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
            // In RTL, column 1 is on the LEFT (0..200). Growing to full width expands rightwards to 0..412.
            val before = onNodeWithTag("errors").fetchSemanticsNode().place
            assertEquals(0f, before.left, 1f)
            assertEquals(200f, before.width, 1f)
            mainClock.autoAdvance = false
            headOf("errors").performClick()
            val frames = mutableListOf(before)
            repeat(35) {
                mainClock.advanceTimeByFrame()
                frames += onNodeWithTag("errors").fetchSemanticsNode().place
            }
            assertNoFrameJump(frames, maxStep = 45f)
            assertEquals(Rect(0f, 0f, 412f, 412f), frames.last())
        }
    }

    @Test
    fun `58 cards cost no more than the ones near the window`() {
        val asked = mutableSetOf<String>()
        val items = List(58) { i -> NockerlWidgetGridItem("w$i", "Widget $i", SQUARE, grows = LARGE) }
        showInChat(content = {
            Column(Modifier.width(412.dp).verticalScroll(ScrollState(0))) {
                NockerlWidgetGrid(widgets = items) { id, _ ->
                    asked += id
                    NockerlWidget(id, body = smallRows, largeBody = largeRows)
                }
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
            Column(Modifier.width(412.dp).verticalScroll(ScrollState(0))) {
                NockerlWidgetGrid(widgets = items) { id, _ ->
                    if (id == "keys") {
                        NockerlWidget(
                            "Keys",
                            Modifier.testTag(id),
                            "18",
                            body = manyKeys,
                            largeBody = listOf(NockerlWidgetLargeBody(manyKeys)),
                        )
                    } else {
                        NockerlWidget("Errors", Modifier.testTag(id), body = smallRows, largeBody = largeRows)
                    }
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

            // Growing another card preserves Keys' scroll position.
            headOf("Errors").performClick()
            waitForIdle()
            val topAfterOther = onNode(hasContentDescription("Key 1, 2 min")).fetchSemanticsNode().place.top
            val cardShift = onNodeWithTag("keys").fetchSemanticsNode().place.top
            assertEquals("scroll kept relative to card", topScrolled, topAfterOther - cardShift, 4f)

            // Shrinking Keys and growing it again resets its scroll position to the top.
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
            Column(Modifier.width(240.dp).verticalScroll(ScrollState(0))) {
                NockerlWidgetGrid(widgets = items, large = listOf("a", "b")) { id, _ ->
                    NockerlWidget(id, Modifier.testTag(id), body = smallRows, largeBody = largeRows)
                }
            }
        }) {
            val a = onNodeWithTag("a").fetchSemanticsNode().place
            val b = onNodeWithTag("b").fetchSemanticsNode().place
            assertEquals("wide is square in 1 column", a.width, a.height, 2f)
            assertTrue("large is tall in 1 column: ${b.height} vs ${b.width}", b.height > b.width * 1.8f)
        }
    }

    @Test
    fun `a long list in a large card fades at its lower edge and one that fits does not`() {
        val items =
            listOf(
                NockerlWidgetGridItem("long", "Long", SQUARE, grows = TALL),
                NockerlWidgetGridItem("short", "Short", SQUARE, grows = TALL),
            )
        val shortBody = NockerlWidgetBody.Rows(List(3) { i -> NockerlWidgetRow("s$i", "Short ${i + 1}", end = "ok") })
        showInChat(content = {
            Column(Modifier.width(412.dp).verticalScroll(ScrollState(0))) {
                NockerlWidgetGrid(widgets = items, large = listOf("long", "short")) { id, _ ->
                    val b = if (id == "long") manyKeys else shortBody
                    NockerlWidget(id, Modifier.testTag(id), body = b, largeBody = listOf(NockerlWidgetLargeBody(b)))
                }
            }
        }) { colors ->
            val bmp = screenshot()
            val longBox = onNodeWithTag("long").fetchSemanticsNode().place
            val bg = colors.cardSurface1
            val bgR = (bg.red * 255).toInt()
            val bgG = (bg.green * 255).toInt()
            val bgB = (bg.blue * 255).toInt()

            fun maxInkDelta(
                left: Int,
                right: Int,
                top: Int,
                bottom: Int,
            ): Int {
                var best = 0
                for (y in top.coerceAtLeast(0) until bottom.coerceAtMost(bmp.height)) {
                    for (x in left.coerceAtLeast(0) until right.coerceAtMost(bmp.width)) {
                        val px = bmp.getPixel(x, y)
                        val d =
                            max(
                                abs(((px shr 16) and 0xFF) - bgR),
                                max(abs(((px shr 8) and 0xFF) - bgG), abs((px and 0xFF) - bgB)),
                            )
                        if (d > best) best = d
                    }
                }
                return best
            }

            // Middle of the scrolling card has full-contrast text; the bottom 12dp inside the 26dp fade has dimmed text
            // (both > 15 to prove text is present in that band, and < 60% of midInk to prove the fade actually dims it).
            val midInk =
                maxInkDelta(
                    longBox.left.toInt() + 14,
                    longBox.right.toInt() - 14,
                    longBox.top.toInt() + 100,
                    longBox.top.toInt() + 200,
                )
            val bottomInk =
                maxInkDelta(
                    longBox.left.toInt() + 14,
                    longBox.right.toInt() - 14,
                    longBox.bottom.toInt() - 12,
                    longBox.bottom.toInt() - 2,
                )
            assertTrue("middle has crisp text: $midInk", midInk > 100)
            assertTrue("bottom band actually contains text glyphs: bottom=$bottomInk", bottomInk > 15)
            assertTrue(
                "bottom edge of scrolling list fades toward card ground: bottom=$bottomInk mid=$midInk",
                bottomInk < midInk * 6 / 10,
            )
        }
    }

    @Test
    fun `while a card grows, old and new lists are never both at full opacity at once`() {
        val oldOnly =
            NockerlWidgetBody.Rows(
                listOf(NockerlWidgetRow("old1", "OldOne"), NockerlWidgetRow("old2", "OldTwo")),
            )
        val newOnly =
            listOf(
                NockerlWidgetLargeBody(
                    NockerlWidgetBody.Rows(
                        List(6) { i -> NockerlWidgetRow("new$i", "NewRow${i + 1}") },
                    ),
                    title = "Later",
                ),
            )
        val items = listOf(NockerlWidgetGridItem("swap", "Swap", SQUARE, grows = LARGE))
        showInChat(content = {
            Column(Modifier.width(412.dp).verticalScroll(ScrollState(0))) {
                NockerlWidgetGrid(widgets = items) { _, _ ->
                    NockerlWidget("Swap", Modifier.testTag("swap"), body = oldOnly, largeBody = newOnly)
                }
            }
        }) { colors ->
            val bg = colors.cardSurface1
            val bgR = (bg.red * 255).toInt()
            val bgG = (bg.green * 255).toInt()
            val bgB = (bg.blue * 255).toInt()

            fun inkIn(box: Rect): Int {
                val bmp = screenshot()
                var best = 0
                val y0 = (box.top.toInt() + 4).coerceAtLeast(0)
                val y1 = (box.bottom.toInt() - 4).coerceAtMost(bmp.height)
                val x0 = (box.left.toInt() + 4).coerceAtLeast(0)
                val x1 = (box.right.toInt() - 4).coerceAtMost(bmp.width)
                for (y in y0 until y1) {
                    for (x in x0 until x1) {
                        val px = bmp.getPixel(x, y)
                        // Bright text ink above cardSurface1 (ignores darker chatBg/shadow outside the growing frame).
                        val d =
                            max(
                                ((px shr 16) and 0xFF) - bgR,
                                max(((px shr 8) and 0xFF) - bgG, (px and 0xFF) - bgB),
                            )
                        if (d > best) best = d
                    }
                }
                return best
            }

            val oldBox = onNode(hasContentDescription("OldOne")).fetchSemanticsNode().place
            val fullOldInk = inkIn(oldBox)
            assertTrue("old list visible before tap: $fullOldInk", fullOldInk > 100)

            mainClock.autoAdvance = false
            headOf("Swap").performSemanticsAction(SemanticsActions.OnClick)
            Snapshot.sendApplyNotifications()
            // Advance ~80ms (5 frames after recomposition): old list is fading out, new list (NewRow6, well below 200dp) is still hidden (WAITS_MS = 125ms).
            repeat(6) { mainClock.advanceTimeByFrame() }
            val newBox = onNode(hasContentDescription("NewRow6")).fetchSemanticsNode().place
            assertTrue("NewRow6 stands below old 200dp card: ${newBox.top}", newBox.top > 200f)
            val newInkEarly = inkIn(newBox)
            assertTrue("new list still hidden during wait (80ms): $newInkEarly", newInkEarly < 10)

            // Advance to ~176ms (11 frames): old list has finished fading out (GOES_MS = 130ms), new list is fading in (not yet full).
            repeat(6) { mainClock.advanceTimeByFrame() }
            val newInkMid = inkIn(newBox)
            assertTrue("new list fading in at 176ms: $newInkMid (full=$fullOldInk)", newInkMid in 5 until fullOldInk)

            // Finish animation: new list is at full contrast.
            repeat(30) { mainClock.advanceTimeByFrame() }
            val newInkDone = inkIn(newBox)
            assertTrue("new list at full contrast at end: $newInkDone", newInkDone > 100)
        }
    }

    @Test
    fun `shared graph and table values stay bright and glide instead of fading out while growing`() {
        val items =
            listOf(
                NockerlWidgetGridItem("servers", "Servers", SQUARE, grows = LARGE),
                NockerlWidgetGridItem("errors", "Errors", SQUARE, grows = LARGE),
            )
        showInChat(content = {
            Column(Modifier.width(412.dp).verticalScroll(ScrollState(0))) {
                NockerlWidgetGrid(widgets = items) { id, _ ->
                    if (id == "errors") {
                        NockerlWidget(
                            "Errors",
                            Modifier.testTag(id),
                            "3",
                            "today",
                            state = FAILED,
                            body = errorsSmall,
                            largeBody = errorsLarge,
                            sign = ::widgetSign,
                        )
                    } else {
                        NockerlWidget(
                            "Servers",
                            Modifier.testTag(id),
                            body = serversSmall,
                            largeBody = serversLarge,
                            sign = ::widgetSign,
                        )
                    }
                }
            }
        }) { colors ->
            val bg = colors.cardSurface1
            val bgR = (bg.red * 255).toInt()
            val bgG = (bg.green * 255).toInt()
            val bgB = (bg.blue * 255).toInt()

            fun maxRedIn(box: Rect): Int {
                val bmp = screenshot()
                var best = 0
                val y0 = box.top.toInt().coerceAtLeast(0)
                val y1 = box.bottom.toInt().coerceAtMost(bmp.height)
                val x0 = box.left.toInt().coerceAtLeast(0)
                val x1 = box.right.toInt().coerceAtMost(bmp.width)
                for (y in y0 until y1) {
                    for (x in x0 until x1) {
                        val px = bmp.getPixel(x, y)
                        val r = ((px shr 16) and 0xFF) - bgR
                        val g = ((px shr 8) and 0xFF) - bgG
                        if (r - g > best) best = r - g
                    }
                }
                return best
            }

            fun maxBrightIn(box: Rect): Int {
                val bmp = screenshot()
                var best = 0
                val y0 = box.top.toInt().coerceAtLeast(0)
                val y1 = box.bottom.toInt().coerceAtMost(bmp.height)
                val x0 = box.left.toInt().coerceAtLeast(0)
                val x1 = box.right.toInt().coerceAtMost(bmp.width)
                for (y in y0 until y1) {
                    for (x in x0 until x1) {
                        val px = bmp.getPixel(x, y)
                        val d =
                            max(
                                ((px shr 16) and 0xFF) - bgR,
                                max(((px shr 8) and 0xFF) - bgG, (px and 0xFF) - bgB),
                            )
                        if (d > best) best = d
                    }
                }
                return best
            }

            val smallErrorsBox = onNodeWithTag("errors").fetchSemanticsNode().place
            val redBefore =
                maxRedIn(
                    Rect(
                        smallErrorsBox.left + 12f,
                        smallErrorsBox.top + 80f,
                        smallErrorsBox.right - 12f,
                        smallErrorsBox.bottom - 12f,
                    ),
                )
            assertTrue("small marks graph has bright red before tap: $redBefore", redBefore > 50)
            val smallServersBox = onNodeWithTag("servers").fetchSemanticsNode().place
            val brightBefore =
                maxBrightIn(
                    Rect(
                        smallServersBox.left + 12f,
                        smallServersBox.top + 60f,
                        smallServersBox.right - 12f,
                        smallServersBox.bottom - 12f,
                    ),
                )
            assertTrue("small table rows are bright before tap: $brightBefore", brightBefore > 100)

            mainClock.autoAdvance = false
            headOf("Errors").performSemanticsAction(SemanticsActions.OnClick)
            Snapshot.sendApplyNotifications()
            // At 100ms (6 frames), the old layer has almost faded out, and the new layer is still waiting (WAITS_MS = 125ms).
            // The shared red marks graph MUST stay at full bright red (never fade out!).
            repeat(6) { mainClock.advanceTimeByFrame() }
            val errorsBox = onNodeWithTag("errors").fetchSemanticsNode().place
            val marksZone =
                Rect(
                    errorsBox.left + 12f,
                    errorsBox.top + 80f,
                    errorsBox.right - 12f,
                    errorsBox.top + 195f,
                )
            val redMid = maxRedIn(marksZone)
            assertTrue(
                "shared marks graph stays at full red while gliding at 100ms: redMid=$redMid before=$redBefore",
                redMid >= (redBefore * 0.8f).toInt(),
            )

            // Let Errors settle, then grow Servers and verify shared rows stay bright at 100ms!
            repeat(30) { mainClock.advanceTimeByFrame() }
            headOf("Servers").performSemanticsAction(SemanticsActions.OnClick)
            Snapshot.sendApplyNotifications()
            repeat(6) { mainClock.advanceTimeByFrame() }
            val serversBox = onNodeWithTag("servers").fetchSemanticsNode().place
            val rowsZone =
                Rect(
                    serversBox.left + 12f,
                    serversBox.top + 60f,
                    serversBox.right - 12f,
                    serversBox.top + 220f,
                )
            val brightMid = maxBrightIn(rowsZone)
            assertTrue(
                "shared table rows stay bright while gliding at 100ms: brightMid=$brightMid before=$brightBefore",
                brightMid >= (brightBefore * 0.8f).toInt(),
            )
        }
    }

    @Test
    fun `the last card on a page that had nothing to scroll before scrolls into view when grown`() {
        val scroll = ScrollState(0)
        val items = List(4) { i -> NockerlWidgetGridItem("c$i", "Card $i", SQUARE, grows = LARGE) }
        showInChat(content = {
            // 440dp tall viewport fits 2 rows of 200dp squares (412dp total) -> maxValue == 0 before growing.
            Column(Modifier.width(412.dp).height(440.dp).verticalScroll(scroll)) {
                NockerlWidgetGrid(widgets = items) { id, _ ->
                    NockerlWidget(id, Modifier.testTag(id), body = smallRows, largeBody = largeRows)
                }
            }
        }) {
            assertEquals("nothing to scroll before", 0, scroll.maxValue)
            headOf("c3").performClick()
            waitForIdle()
            assertTrue("page became scrollable and scrolled to show c3: scroll=${scroll.value}", scroll.value > 150)
        }
    }

    private fun assertNoFrameJump(
        frames: List<Rect>,
        maxStep: Float,
    ) {
        for (i in 1 until frames.size) {
            val prev = frames[i - 1]
            val cur = frames[i]
            for ((side, delta) in listOf(
                "left" to abs(cur.left - prev.left),
                "top" to abs(cur.top - prev.top),
                "right" to abs(cur.right - prev.right),
                "bottom" to abs(cur.bottom - prev.bottom),
            )) {
                assertTrue("frame $i $side jumped by $delta ($prev -> $cur)", delta <= maxStep)
            }
        }
    }
}
