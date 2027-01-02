package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Share
import androidx.compose.material3.Text
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasStateDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlButton
import com.dizyx.nockerl.design.components.NockerlButtonSize
import com.dizyx.nockerl.design.components.NockerlCard
import com.dizyx.nockerl.design.components.NockerlIconButton
import com.dizyx.nockerl.design.components.NockerlListItem
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-xxhdpi")
class CardTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `expandable head merges for TalkBack with state, keeps actions separate, and hides closed body and foot`() {
        val events = mutableListOf<String>()
        showInChat(content = {
            NockerlCard(
                title = "Context window",
                note = "Details",
                icon = Icons.Filled.Settings,
                count = 3,
                actions = {
                    NockerlIconButton(
                        icon = Icons.Filled.Refresh,
                        contentDescription = "Refresh",
                        onClick = { events += "refresh" },
                        size = 32.dp,
                    )
                },
                foot = { Text("Foot text") },
                expandable = true,
                defaultExpanded = false,
                onExpandedChange = { events += if (it) "open" else "close" },
            ) {
                Text("Secret body")
            }
        }) {
            val headMatcher =
                hasText("Context window") and
                    hasStateDescription("Collapsed") and
                    SemanticsMatcher.expectValue(SemanticsProperties.Role, Role.Button)
            val head = onNode(headMatcher)
            head.assertIsDisplayed()
            // Touch target height clears 48dp (showInChat renders at density = 1f, so 1dp = 1px).
            val headBounds = head.fetchSemanticsNode().boundsInRoot
            assertTrue("head height ${headBounds.height}px", headBounds.height >= 48f)

            // Closed: body and foot do not exist in the semantics tree.
            onNodeWithText("Secret body").assertDoesNotExist()
            onNodeWithText("Foot text").assertDoesNotExist()

            // Action button is independently tappable and does not open the card.
            onNode(hasContentDescription("Refresh")).performClick()
            waitForIdle()
            assertEquals(listOf("refresh"), events)
            onNodeWithText("Secret body").assertDoesNotExist()

            // Tapping the head opens body and foot and updates TalkBack state to Expanded.
            head.performClick()
            waitForIdle()
            assertEquals(listOf("refresh", "open"), events)
            onNode(hasText("Context window") and hasStateDescription("Expanded")).assertIsDisplayed()
            onNodeWithText("Secret body").assertIsDisplayed()
            onNodeWithText("Foot text").assertIsDisplayed()
        }
    }

    @Test
    fun `two expandable cards animate concurrently and handle mid-flight reversal without losing state`() {
        showInChat(content = {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                NockerlCard(
                    title = "First card",
                    expandable = true,
                    defaultExpanded = false,
                    modifier = Modifier.testTag("c1"),
                ) { Text("First body") }
                NockerlCard(
                    title = "Second card",
                    expandable = true,
                    defaultExpanded = false,
                    modifier = Modifier.testTag("c2"),
                ) { Text("Second body") }
            }
        }) {
            mainClock.autoAdvance = false
            val h1Closed = onNodeWithTag("c1").fetchSemanticsNode().size.height
            val h2Closed = onNodeWithTag("c2").fetchSemanticsNode().size.height

            onNode(hasText("First card")).performClick()
            onNode(hasText("Second card")).performClick()
            mainClock.advanceTimeBy(80)
            waitForIdle()
            val h1Mid = onNodeWithTag("c1").fetchSemanticsNode().size.height
            assertTrue("mid-flight c1=$h1Mid > closed=$h1Closed", h1Mid > h1Closed)

            // Tap first card again mid-flight to close it while second card finishes opening.
            onNode(hasText("First card")).performClick()
            mainClock.advanceTimeBy(600)
            waitForIdle()

            val h1End = onNodeWithTag("c1").fetchSemanticsNode().size.height
            val h2End = onNodeWithTag("c2").fetchSemanticsNode().size.height
            assertEquals(h1Closed, h1End)
            assertTrue("c2 opened $h2End > $h2Closed", h2End > h2Closed)
            onNodeWithText("First body").assertDoesNotExist()
            onNodeWithText("Second body").assertIsDisplayed()
        }
    }

    @Test
    fun `stretched card in a grid pins its foot to the bottom`() {
        showInChat(content = {
            Row(
                modifier = Modifier.fillMaxWidth().height(IntrinsicSize.Min),
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                NockerlCard(
                    title = "Short",
                    modifier = Modifier.weight(1f).fillMaxHeight().testTag("short"),
                    foot = { Text("Pinned", Modifier.testTag("short-foot")) },
                ) { Text("One line.") }
                NockerlCard(
                    title = "Tall",
                    modifier = Modifier.weight(1f).fillMaxHeight().testTag("tall"),
                    foot = { Text("Bottom") },
                ) {
                    repeat(6) { Text("Line $it") }
                }
            }
        }) {
            val shortCard = onNodeWithTag("short").fetchSemanticsNode().boundsInRoot
            val tallCard = onNodeWithTag("tall").fetchSemanticsNode().boundsInRoot
            val foot = onNodeWithTag("short-foot").fetchSemanticsNode().boundsInRoot
            assertEquals(tallCard.height, shortCard.height, 1f)
            // Foot sits near the lower edge of the stretched short card (within foot vertical padding + border).
            assertTrue(
                "foot bottom ${foot.bottom} should be close to card bottom ${shortCard.bottom}",
                shortCard.bottom - foot.bottom <= 20f,
            )
        }
    }

    @Test
    fun `long title, 200-char note, 3 actions at 224dp, 2x font at 320dp, and RTL stay in bounds`() {
        val longTitle = "SupercalifragilisticexpialidociousConfigurationManagerIdentifier"
        val longNote = "A ".repeat(100)
        for (cfg in listOf(
            Triple(224.dp, 1f, LayoutDirection.Ltr),
            Triple(320.dp, 2f, LayoutDirection.Ltr),
            Triple(320.dp, 1f, LayoutDirection.Rtl),
        )) {
            val (w, scale, dir) = cfg
            showInChat(fontScale = scale, content = {
                CompositionLocalProvider(LocalLayoutDirection provides dir) {
                    Column(Modifier.width(w), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        NockerlCard(
                            title = longTitle,
                            note = longNote,
                            icon = Icons.Filled.Settings,
                            count = 42,
                            actions = {
                                NockerlIconButton(Icons.Filled.Refresh, "Refresh", onClick = {}, size = 32.dp)
                                NockerlIconButton(Icons.Filled.Share, "Share", onClick = {}, size = 32.dp)
                                NockerlIconButton(Icons.Filled.MoreVert, "More", onClick = {}, size = 32.dp)
                            },
                            foot = {
                                Text(
                                    "Unsaved changes",
                                    Modifier.weight(1f),
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                                NockerlButton("Save", onClick = {}, size = NockerlButtonSize.SM)
                            },
                            modifier = Modifier.testTag("long"),
                        ) { Text("Body") }
                        NockerlCard(
                            title = "Session settings",
                            note = "garden · main",
                            icon = Icons.Filled.Settings,
                            actions = {
                                NockerlIconButton(Icons.Filled.Refresh, "Refresh", onClick = {}, size = 32.dp)
                                NockerlIconButton(Icons.Filled.Share, "Share", onClick = {}, size = 32.dp)
                                NockerlIconButton(Icons.Filled.MoreVert, "More", onClick = {}, size = 32.dp)
                            },
                            modifier = Modifier.testTag("two"),
                        ) { Text("Body") }
                    }
                }
            }) {
                val longBox = onNodeWithTag("long").fetchSemanticsNode().boundsInRoot
                val twoBox = onNodeWithTag("two").fetchSemanticsNode().boundsInRoot
                val expectedW = w.value
                assertTrue("long width ${longBox.width} <= $expectedW ($cfg)", longBox.width <= expectedW + 1f)
                assertTrue("two width ${twoBox.width} <= $expectedW ($cfg)", twoBox.width <= expectedW + 1f)
                // In RTL, the title stands to the right of the actions.
                if (dir == LayoutDirection.Rtl) {
                    val titleBounds = onNodeWithText("Session settings").fetchSemanticsNode().boundsInRoot
                    val moreBounds = onNodeAll("More").last().boundsInRoot
                    assertTrue(
                        "RTL title ${titleBounds.left} >= more ${moreBounds.right}",
                        titleBounds.left >= moreBounds.right - 2f,
                    )
                }
            }
        }
    }

    @Test
    fun `flush removes content padding and onClick makes a non-expandable card tappable`() {
        var taps = 0
        showInChat(content = {
            NockerlCard(
                title = "Greenhouse",
                flush = true,
                onClick = { taps += 1 },
                modifier = Modifier.testTag("card"),
            ) {
                NockerlListItem(primary = "Tomatoes", modifier = Modifier.testTag("row"))
            }
        }) {
            val card = onNodeWithTag("card").fetchSemanticsNode().boundsInRoot
            val row = onNodeWithTag("row").fetchSemanticsNode().boundsInRoot
            // Only the 1dp card border separates the flush row from the card edges.
            assertTrue("flush left gap ${row.left - card.left}", row.left - card.left <= 2f)
            assertTrue("flush right gap ${card.right - row.right}", card.right - row.right <= 2f)
            onNodeWithTag("card").performClick()
            waitForIdle()
            assertEquals(1, taps)
        }
    }

    private fun androidx.compose.ui.test.ComposeUiTest.onNodeAll(desc: String) =
        onAllNodes(hasContentDescription(desc)).fetchSemanticsNodes()
}
