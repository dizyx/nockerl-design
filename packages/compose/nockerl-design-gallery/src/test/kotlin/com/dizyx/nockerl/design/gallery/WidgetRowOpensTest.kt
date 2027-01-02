package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasStateDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isEnabled
import androidx.compose.ui.test.isFocused
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.test.swipeUp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlPeak
import com.dizyx.nockerl.design.components.NockerlPeakChart
import com.dizyx.nockerl.design.components.NockerlWidget
import com.dizyx.nockerl.design.components.NockerlWidgetBody
import com.dizyx.nockerl.design.components.NockerlWidgetGrid
import com.dizyx.nockerl.design.components.NockerlWidgetGridItem
import com.dizyx.nockerl.design.components.NockerlWidgetLargeBody
import com.dizyx.nockerl.design.components.NockerlWidgetRow
import com.dizyx.nockerl.design.components.NockerlWidgetRowAction
import com.dizyx.nockerl.design.components.NockerlWidgetRowActionState
import com.dizyx.nockerl.design.components.NockerlWidgetRowDetail
import com.dizyx.nockerl.design.components.NockerlWidgetRows
import com.dizyx.nockerl.design.components.NockerlWidgetShape.LARGE
import com.dizyx.nockerl.design.components.NockerlWidgetShape.SQUARE
import com.dizyx.nockerl.design.components.NockerlWidgetShape.TALL
import com.dizyx.nockerl.design.components.NockerlWidgetShape.WIDE
import kotlinx.coroutines.CompletableDeferred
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
import org.robolectric.shadows.ShadowInstrumentation

/**
 * Expandable rows in a large widget: only in a large card, aligned closed rows, accordion open/close, graph shrinking
 * down to 80dp, scrolling into sight, long names, five pairs at 328dp, 2x font, RTL, button lifecycle, and keyboard focus.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
class WidgetRowOpensTest {
    @Before
    fun host() {
        declareHostActivity()
        turnScreenReaderOn()
    }

    private val days =
        listOf(31, 44, 28, 62, 57, 12, 8, 39, 71, 66, 48, 83, 21, 52).mapIndexed { i, value ->
            NockerlPeak(
                "d$i",
                if (i == 0) {
                    "Dec 20"
                } else if (i == 13) {
                    "Now"
                } else {
                    "Dec ${20 + i}"
                },
                value,
            )
        }

    private fun cdnRows(
        requests: String = "12,300",
        longName: Boolean = false,
        fivePairs: Boolean = false,
        mixed: Boolean = false,
        onRun: (suspend () -> String?)? = null,
    ): List<NockerlWidgetRow> {
        val shopDetails =
            if (fivePairs) {
                listOf(
                    NockerlWidgetRowDetail(requests, "requests"),
                    NockerlWidgetRowDetail("640 MB", "traffic"),
                    NockerlWidgetRowDetail("71 %", "from the cache"),
                    NockerlWidgetRowDetail("$0.18", "this month"),
                    NockerlWidgetRowDetail(
                        "shop.example\nwww.shop.example\ncdn.shop.example\nassets.shop.example\nimg.shop.example",
                        "addresses",
                    ),
                )
            } else {
                listOf(
                    NockerlWidgetRowDetail(requests, "requests"),
                    NockerlWidgetRowDetail("640 MB", "traffic"),
                    NockerlWidgetRowDetail("71 %", "from the cache"),
                )
            }
        return listOf(
            NockerlWidgetRow(
                id = "garden",
                name =
                    if (longName) {
                        "a-very-long-website-name-that-must-end-in-dots.garden.example"
                    } else {
                        "garden.example"
                    },
                says = "41,000 requests",
                end = "1.2 GB",
                external = true,
                details =
                    listOf(
                        NockerlWidgetRowDetail("41,000", "requests"),
                        NockerlWidgetRowDetail("1.2 GB", "traffic"),
                        NockerlWidgetRowDetail("88 %", "from the cache"),
                    ),
                action = NockerlWidgetRowAction("Empty the cache", onRun = onRun),
            ),
            NockerlWidgetRow(
                id = "shop",
                name = "shop.example",
                says = "$requests requests",
                end = "640 MB",
                external = true,
                details = shopDetails,
                action = NockerlWidgetRowAction("Empty the cache", onRun = onRun),
            ),
            NockerlWidgetRow(
                id = "photos",
                name = "photos.example",
                says = "8,100 requests",
                end = "18 GB",
                details =
                    if (mixed) {
                        emptyList()
                    } else {
                        listOf(
                            NockerlWidgetRowDetail("8,100", "requests"),
                            NockerlWidgetRowDetail("18 GB", "traffic"),
                            NockerlWidgetRowDetail("Off", "cache"),
                        )
                    },
            ),
            NockerlWidgetRow(
                id = "pond",
                name = "pond.example",
                says = "940 requests",
                end = "31 MB",
                details =
                    listOf(
                        NockerlWidgetRowDetail("940", "requests"),
                        NockerlWidgetRowDetail("31 MB", "traffic"),
                        NockerlWidgetRowDetail("93 %", "from the cache"),
                    ),
                action = NockerlWidgetRowAction("Empty the cache", onRun = onRun),
            ),
        )
    }

    @Test
    fun `rows only open in a large card and behave as today in every other size`() {
        val cases =
            listOf(
                Triple(SQUARE, null, false),
                Triple(TALL, null, false),
                Triple(WIDE, null, false),
                Triple(SQUARE, TALL, true),
                Triple(SQUARE, WIDE, true),
            )
        for ((shape, grows, isLarge) in cases) {
            val opened = mutableListOf<String>()
            showInChat(content = {
                Box(Modifier.width(419.dp)) {
                    NockerlWidgetGrid(
                        widgets = listOf(NockerlWidgetGridItem("cdn", "CDN", shape, grows = grows)),
                        large = if (isLarge) listOf("cdn") else emptyList(),
                    ) { _, _ ->
                        NockerlWidget("CDN", value = "98 %", says = "from the cache") {
                            NockerlWidgetRows(cdnRows(), onOpen = { opened += it }, defaultOpen = "shop")
                        }
                    }
                }
            }) {
                assertEquals(
                    "no expandable row for $shape/$grows",
                    0,
                    onAllNodes(
                        hasContentDescription(".example", substring = true) and
                            (hasStateDescription("Expanded") or hasStateDescription("Collapsed")),
                    ).fetchSemanticsNodes()
                        .size,
                )
                onNodeWithText("Empty the cache").assertDoesNotExist()
                onNode(hasContentDescription("shop.example", substring = true)).performClick()
                waitForIdle()
                assertEquals(listOf("shop"), opened)
            }
        }
    }

    @Test
    fun `in a large card rows open one at a time, hide says and end, align end numbers, and lead nowhere else`() {
        val opened = mutableListOf<String>()
        showInChat(content = {
            Box(Modifier.width(419.dp)) {
                NockerlWidgetGrid(
                    widgets = listOf(NockerlWidgetGridItem("cdn", "CDN", LARGE, grows = LARGE)),
                    large = listOf("cdn"),
                ) { _, _ ->
                    NockerlWidget("CDN", value = "98 %", says = "from the cache") {
                        NockerlPeakChart(
                            days,
                            modifier = Modifier.testTag("chart"),
                            fillsHeight = true,
                            contentDescription = "Requests",
                        )
                        NockerlWidgetRows(cdnRows(mixed = true), onOpen = { opened += it })
                    }
                }
            }
        }) {
            val gardenEnd = onNode(hasText("1.2 GB"), useUnmergedTree = true).fetchSemanticsNode().place
            val photosEnd = onNode(hasText("18 GB"), useUnmergedTree = true).fetchSemanticsNode().place
            assertEquals("end numbers align across mixed rows", gardenEnd.right, photosEnd.right, 1f)

            val gardenRow =
                onNode(
                    hasContentDescription("garden.example, 41,000 requests, 1.2 GB"),
                ).fetchSemanticsNode()
            val photosRow = onNode(hasContentDescription("photos.example, 8,100 requests, 18 GB")).fetchSemanticsNode()
            assertEquals("closed row is no higher than plain row", photosRow.place.height, gardenRow.place.height, 1.5f)
            assertEquals("Collapsed", gardenRow.config.getOrNull(SemanticsProperties.StateDescription))
            assertEquals(Role.Button, gardenRow.config.getOrNull(SemanticsProperties.Role))
            assertNull(photosRow.config.getOrNull(SemanticsProperties.StateDescription))

            val chartBefore = onNodeWithTag("chart").fetchSemanticsNode().place.height
            assertTrue("chart starts above 110dp: $chartBefore", chartBefore > 110f)

            // Tap shop.example: opens, hides says and end, shrinks graph down to 80dp, does not call onOpen.
            onNode(hasContentDescription("shop.example, 12,300 requests, 640 MB")).performClick()
            waitForIdle()
            assertEquals(emptyList<String>(), opened)
            val shopOpen = onNode(hasContentDescription("shop.example")).fetchSemanticsNode()
            assertEquals("Expanded", shopOpen.config.getOrNull(SemanticsProperties.StateDescription))
            onNode(hasText("12,300 requests"), useUnmergedTree = true).assertDoesNotExist()
            onNodeWithText("Empty the cache").assertExists()
            onNodeWithText("71 %").assertExists()
            onNodeWithText("from the cache").assertExists()
            val chartOpen = onNodeWithTag("chart").fetchSemanticsNode().place.height
            assertTrue("chart shrank down to ~80dp: $chartOpen", chartOpen in 79f..82f)

            // Non-expandable sibling row still calls onOpen.
            onNode(hasContentDescription("photos.example, 8,100 requests, 18 GB")).performClick()
            waitForIdle()
            assertEquals(listOf("photos"), opened)

            // Tapping garden.example opens it and closes shop.example (one at a time).
            onNode(hasContentDescription("garden.example, 41,000 requests, 1.2 GB")).performClick()
            waitForIdle()
            assertEquals(
                "Expanded",
                onNode(hasContentDescription("garden.example"))
                    .fetchSemanticsNode()
                    .config
                    .getOrNull(SemanticsProperties.StateDescription),
            )
            assertEquals(
                "Collapsed",
                onNode(hasContentDescription("shop.example, 12,300 requests, 640 MB"))
                    .fetchSemanticsNode()
                    .config
                    .getOrNull(SemanticsProperties.StateDescription),
            )

            // Second tap closes garden.example and restores chart height.
            onNode(hasContentDescription("garden.example")).performClick()
            waitForIdle()
            onNodeWithText("Empty the cache").assertDoesNotExist()
            val chartClosed = onNodeWithTag("chart").fetchSemanticsNode().place.height
            assertEquals(chartBefore, chartClosed, 1.5f)
        }
    }

    @Test
    fun `graph above largeBody rows also shrinks down to 80dp when a row opens`() {
        showInChat(content = {
            Box(Modifier.width(419.dp)) {
                NockerlWidgetGrid(
                    widgets = listOf(NockerlWidgetGridItem("cdn", "CDN", LARGE, grows = LARGE)),
                    large = listOf("cdn"),
                ) { _, _ ->
                    NockerlWidget(
                        title = "CDN",
                        value = "98 %",
                        says = "from the cache",
                        largeBody =
                            listOf(
                                NockerlWidgetLargeBody(NockerlWidgetBody.Peaks(days)),
                                NockerlWidgetLargeBody(NockerlWidgetBody.Rows(cdnRows())),
                            ),
                    )
                }
            }
        }) {
            val chartBefore =
                onNode(
                    hasContentDescription("Dec 20", substring = true),
                ).fetchSemanticsNode().place.height
            onNode(hasContentDescription("shop.example, 12,300 requests, 640 MB")).performClick()
            waitForIdle()
            val chartOpen = onNode(hasContentDescription("Dec 20", substring = true)).fetchSemanticsNode().place.height
            assertTrue("chart before=$chartBefore open=$chartOpen", chartBefore > 110f && chartOpen in 79f..82f)
        }
    }

    @Test
    fun `long name, five pairs at 328dp inner width, 2x font, and RTL stay within card`() {
        // 360dp card width -> 328dp inner width (16dp padding each side on phone).
        showInChat(content = {
            Box(Modifier.width(360.dp)) {
                NockerlWidgetGrid(
                    widgets = listOf(NockerlWidgetGridItem("cdn", "CDN", LARGE, grows = LARGE)),
                    large = listOf("cdn"),
                ) { _, _ ->
                    NockerlWidget("CDN", Modifier.testTag("card"), value = "98 %", says = "from the cache") {
                        NockerlPeakChart(days, fillsHeight = true)
                        NockerlWidgetRows(cdnRows(longName = true, fivePairs = true), defaultOpen = "shop")
                    }
                }
            }
        }) {
            val card = onNodeWithTag("card").fetchSemanticsNode().place
            assertEquals(360f, card.width, 1f)
            val req = onNodeWithText("12,300").fetchSemanticsNode().place
            val traffic = onNodeWithText("640 MB").fetchSemanticsNode().place
            val addresses = onNode(hasText("www.shop.example", substring = true)).fetchSemanticsNode().place
            val btn = onNodeWithText("Empty the cache").fetchSemanticsNode().place
            assertEquals("short pairs stand beside each other", req.top, traffic.top, 2f)
            assertTrue("addresses stand below short pairs", addresses.top >= req.bottom)
            assertTrue("addresses span multiple lines: ${addresses.height}", addresses.height > 70f)
            assertTrue("button stays inside card", btn.right <= card.right + 1f)
        }

        // Letters twice as large.
        showInChat(fontScale = 2f, content = {
            Box(Modifier.width(419.dp)) {
                NockerlWidgetGrid(
                    widgets = listOf(NockerlWidgetGridItem("cdn", "CDN", LARGE, grows = LARGE)),
                    large = listOf("cdn"),
                ) { _, _ ->
                    NockerlWidget("CDN", Modifier.testTag("card"), value = "98 %", says = "from the cache") {
                        NockerlWidgetRows(cdnRows(fivePairs = true), defaultOpen = "shop")
                    }
                }
            }
        }) {
            val card = onNodeWithTag("card").fetchSemanticsNode().place
            val btn = onNodeWithText("Empty the cache").fetchSemanticsNode().place
            assertTrue("button stays inside card at 2x font", btn.right <= card.right + 1f)
        }

        // Right to left.
        showInChat(content = {
            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                Box(Modifier.width(419.dp)) {
                    NockerlWidgetGrid(
                        widgets = listOf(NockerlWidgetGridItem("cdn", "CDN", LARGE, grows = LARGE)),
                        large = listOf("cdn"),
                    ) { _, _ ->
                        NockerlWidget("CDN", value = "98 %", says = "from the cache") {
                            NockerlWidgetRows(cdnRows(fivePairs = true), defaultOpen = "shop")
                        }
                    }
                }
            }
        }) {
            val req = onNodeWithText("12,300").fetchSemanticsNode().place
            val traffic = onNodeWithText("640 MB").fetchSemanticsNode().place
            assertTrue(
                "pairs flow right-to-left in RTL: req=${req.left} traffic=${traffic.left}",
                req.left > traffic.left,
            )
        }
    }

    @Test
    fun `a list longer than the card scrolls and brings an open row into sight`() {
        val many =
            List(10) { i ->
                NockerlWidgetRow(
                    id = "r$i",
                    name = "site-${i + 1}.example",
                    says = "${(i + 1) * 1000} requests",
                    end = "${(i + 1) * 10} MB",
                    details =
                        listOf(
                            NockerlWidgetRowDetail("${(i + 1) * 1000}", "requests"),
                            NockerlWidgetRowDetail("${(i + 1) * 10} MB", "traffic"),
                        ),
                    action = NockerlWidgetRowAction("Empty the cache"),
                )
            }
        for (withGraph in listOf(true, false)) {
            showInChat(content = {
                Box(Modifier.width(419.dp)) {
                    NockerlWidgetGrid(
                        widgets = listOf(NockerlWidgetGridItem("cdn", "CDN", LARGE, grows = LARGE)),
                        large = listOf("cdn"),
                    ) { _, _ ->
                        NockerlWidget("CDN", Modifier.testTag("card"), value = "98 %", says = "from the cache") {
                            if (withGraph) NockerlPeakChart(days, fillsHeight = true)
                            NockerlWidgetRows(many, defaultOpen = "r9")
                        }
                    }
                }
            }) {
                val card = onNodeWithTag("card").fetchSemanticsNode().place
                val btn = onNodeWithText("Empty the cache").fetchSemanticsNode().place
                assertTrue(
                    "open row button in sight (withGraph=$withGraph): btn=$btn card=$card",
                    btn.bottom <= card.bottom + 2f && btn.top >= card.top,
                )
            }
        }
    }

    @Test
    fun `button runs once, survives closing, shows check or error, clears on new numbers, and keeps keyboard focus`() {
        ShadowInstrumentation.getInstrumentation().setInTouchMode(false)
        var requests by mutableStateOf("12,300")
        var deferred = CompletableDeferred<String?>()
        var calls = 0

        showInChat(content = {
            Box(Modifier.width(419.dp)) {
                NockerlWidgetGrid(
                    widgets = listOf(NockerlWidgetGridItem("cdn", "CDN", LARGE, grows = LARGE)),
                    large = listOf("cdn"),
                ) { _, _ ->
                    NockerlWidget("CDN", value = "98 %", says = "from the cache") {
                        NockerlWidgetRows(
                            cdnRows(
                                requests = requests,
                                onRun = {
                                    calls++
                                    deferred.await()
                                },
                            ),
                        )
                    }
                }
            }
        }) {
            // Focus row, press Enter to open: focus stays on row, Tab goes straight to button.
            onNode(hasContentDescription("shop.example, 12,300 requests, 640 MB")).requestFocus()
            onNode(
                hasContentDescription("shop.example, 12,300 requests, 640 MB"),
            ).performKeyInput { pressKey(Key.Enter) }
            waitForIdle()
            onNode(hasContentDescription("shop.example")).assertIsFocused()

            onRoot().performKeyInput { pressKey(Key.Tab) }
            waitForIdle()
            assertTrue(
                "Tab lands on Empty the cache button",
                onNodeWithText("Empty the cache").fetchSemanticsNode().config.getOrNull(SemanticsProperties.Focused) ==
                    true ||
                    onAllNodes(isFocused()).fetchSemanticsNodes().any {
                        it.config.getOrNull(SemanticsProperties.Text)?.any { t -> t.text == "Empty the cache" } == true
                    },
            )

            // Press button: runs once, becomes disabled so second click does nothing.
            onNodeWithText("Empty the cache").performClick()
            waitForIdle()
            onNodeWithText("Empty the cache").performClick()
            waitForIdle()
            assertEquals(1, calls)
            assertFalse(isEnabled().matches(onNodeWithText("Empty the cache").fetchSemanticsNode()))

            // Close while running, finish while closed: the closed row itself announces it with non-zero size.
            onNode(hasContentDescription("shop.example")).performClick()
            waitForIdle()
            deferred.complete("Emptied just now")
            waitForIdle()
            val closedRow =
                onNode(hasContentDescription("shop.example, 12,300 requests, 640 MB, Emptied just now"))
                    .fetchSemanticsNode()
            assertTrue("closed row has real size", closedRow.place.height > 20f && closedRow.place.width > 100f)
            assertEquals(LiveRegionMode.Polite, closedRow.config.getOrNull(SemanticsProperties.LiveRegion))

            // Reopen and see result with polite liveRegion beside the button.
            onNode(hasContentDescription("shop.example, 12,300 requests, 640 MB, Emptied just now")).performClick()
            waitForIdle()
            onNodeWithText("Emptied just now").assertExists()
            assertTrue(
                "outcome has polite liveRegion",
                onAllNodes(hasText("Emptied just now"))
                    .fetchSemanticsNodes()
                    .any { node ->
                        generateSequence(node) { it.parent }
                            .any { it.config.getOrNull(SemanticsProperties.LiveRegion) == LiveRegionMode.Polite }
                    },
            )

            // New numbers arriving while open clear the previous outcome and show updated numbers.
            requests = "12,900"
            waitForIdle()
            onNodeWithText("Emptied just now").assertDoesNotExist()
            onNodeWithText("12,900").assertExists()

            // Failure shows error words from the app, and an empty error falls back to plain words.
            deferred = CompletableDeferred()
            onNodeWithText("Empty the cache").performClick()
            waitForIdle()
            deferred.completeExceptionally(IllegalStateException("Could not reach the CDN"))
            waitForIdle()
            onNodeWithText("Could not reach the CDN").assertExists()

            deferred = CompletableDeferred()
            onNodeWithText("Empty the cache").performClick()
            waitForIdle()
            deferred.completeExceptionally(IllegalStateException())
            waitForIdle()
            onNodeWithText("That did not work.").assertExists()
        }
    }

    @Test
    fun `last row stays clear when all fit and scroll stays put on list changes`() {
        // 4 rows with 3 pairs fit inside the 419dp card: last row is whole and no scroll stop is added for empty room.
        showInChat(content = {
            Box(Modifier.width(419.dp)) {
                NockerlWidgetGrid(
                    widgets = listOf(NockerlWidgetGridItem("cdn", "CDN", LARGE, grows = LARGE)),
                    large = listOf("cdn"),
                ) { _, _ ->
                    NockerlWidget("CDN", Modifier.testTag("card"), value = "98 %", says = "from the cache") {
                        NockerlPeakChart(days, fillsHeight = true)
                        NockerlWidgetRows(cdnRows(), defaultOpen = "shop")
                    }
                }
            }
        }) {
            val card = onNodeWithTag("card").fetchSemanticsNode().place
            val lastRow = onNode(hasContentDescription("pond.example, 940 requests, 31 MB")).fetchSemanticsNode().place
            assertTrue("last row fits inside card: last=$lastRow card=$card", lastRow.bottom <= card.bottom + 1f)
            assertEquals(
                "scroll area is not focusable when only bottom padding overflows",
                0,
                onAllNodes(hasContentDescription("CDN")).fetchSemanticsNodes().size,
            )
        }

        // Open the first row, scroll away toward the end, then add a row and make the open row taller: list stays put.
        var rowCount by mutableStateOf(10)
        var tallerOpen by mutableStateOf(false)
        showInChat(content = {
            val rows =
                List(rowCount) { i ->
                    NockerlWidgetRow(
                        id = "r$i",
                        name = "site-${i + 1}.example",
                        says = "${(i + 1) * 1000} requests",
                        end = "${(i + 1) * 10} MB",
                        details =
                            if (i == 0 && tallerOpen) {
                                listOf(
                                    NockerlWidgetRowDetail("1,000", "requests"),
                                    NockerlWidgetRowDetail("10 MB", "traffic"),
                                    NockerlWidgetRowDetail("82 %", "from the cache"),
                                    NockerlWidgetRowDetail("$0.18", "this month"),
                                    NockerlWidgetRowDetail(
                                        "site-1.example\nwww.site-1.example\ncdn.site-1.example\nimg.site-1.example",
                                        "addresses",
                                    ),
                                )
                            } else {
                                listOf(
                                    NockerlWidgetRowDetail("${(i + 1) * 1000}", "requests"),
                                    NockerlWidgetRowDetail("${(i + 1) * 10} MB", "traffic"),
                                )
                            },
                        action = NockerlWidgetRowAction("Empty the cache"),
                    )
                }
            Box(Modifier.width(419.dp)) {
                NockerlWidgetGrid(
                    widgets = listOf(NockerlWidgetGridItem("cdn", "CDN", LARGE, grows = LARGE)),
                    large = listOf("cdn"),
                ) { _, _ ->
                    NockerlWidget("CDN", Modifier.testTag("card"), value = "98 %", says = "from the cache") {
                        NockerlPeakChart(days, fillsHeight = true)
                        NockerlWidgetRows(rows, defaultOpen = "r0")
                    }
                }
            }
        }) {
            val chartBefore =
                onNode(hasContentDescription("Dec 20", substring = true)).fetchSemanticsNode().place
            val scrollNode = onNode(hasContentDescription("CDN"))
            repeat(4) { scrollNode.performTouchInput { swipeUp() } }
            waitForIdle()
            val chartAfter =
                onNode(hasContentDescription("Dec 20", substring = true)).fetchSemanticsNode().place
            assertEquals("leading graph stays pinned while list scrolls", chartBefore.top, chartAfter.top, 1f)
            val lastBefore =
                onNode(hasContentDescription("site-10.example, 10000 requests, 100 MB")).fetchSemanticsNode().place
            val firstBefore = onNode(hasContentDescription("site-1.example")).fetchSemanticsNode().place
            assertTrue("scrolled away from open first row: first=${firstBefore.top}", firstBefore.top < 0f)

            rowCount = 11
            tallerOpen = true
            waitForIdle()
            val firstAfter = onNode(hasContentDescription("site-1.example")).fetchSemanticsNode().place
            assertTrue(
                "list did not jump back to the open first row: before=${firstBefore.top} after=${firstAfter.top} lastBefore=$lastBefore",
                firstAfter.top < 0f,
            )
        }
    }

    @Test
    fun `an exception in onRun under controlled state is caught and leaves the controlled state untouched`() {
        var calls = 0
        showInChat(content = {
            Box(Modifier.width(419.dp)) {
                NockerlWidgetGrid(
                    widgets = listOf(NockerlWidgetGridItem("cdn", "CDN", LARGE, grows = LARGE)),
                    large = listOf("cdn"),
                ) { _, _ ->
                    NockerlWidget("CDN", value = "98 %", says = "from the cache") {
                        NockerlWidgetRows(
                            rows =
                                listOf(
                                    NockerlWidgetRow(
                                        id = "shop",
                                        name = "shop.example",
                                        details = listOf(NockerlWidgetRowDetail("12,300", "requests")),
                                        action =
                                            NockerlWidgetRowAction(
                                                label = "Empty the cache",
                                                state = NockerlWidgetRowActionState.DONE,
                                                result = "Controlled",
                                                onRun = {
                                                    calls++
                                                    throw IllegalStateException("boom")
                                                },
                                            ),
                                    ),
                                ),
                            defaultOpen = "shop",
                        )
                    }
                }
            }
        }) {
            onNodeWithText("Empty the cache").performClick()
            waitForIdle()
            assertEquals(1, calls)
            onNodeWithText("Controlled").assertExists()
            onNodeWithText("boom").assertDoesNotExist()
        }
    }
}
