package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Share
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.ProvideTextStyle
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.InputModeManager
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasStateDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.Popup
import com.dizyx.nockerl.design.components.NockerlButton
import com.dizyx.nockerl.design.components.NockerlButtonSize
import com.dizyx.nockerl.design.components.NockerlButtonVariant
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
    fun `words in a card have letters of 14, whatever the page around it says`() {
        var inside: TextStyle? = null
        showInChat(content = {
            ProvideTextStyle(TextStyle(fontSize = 23.sp, lineHeight = 30.sp)) {
                NockerlCard(title = "Greenhouse") {
                    inside = LocalTextStyle.current
                    Text("Two beds")
                }
            }
        }) {
            onNodeWithText("Two beds").assertIsDisplayed()
            assertEquals(14.sp, inside?.fontSize)
            assertEquals(20.sp, inside?.lineHeight)
        }
    }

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
    fun `flush removes content padding and onClick makes a non-expandable card a button with a focus ring`() {
        var taps = 0
        lateinit var input: InputModeManager
        showInChat(content = {
            input = LocalInputModeManager.current
            Column(Modifier.padding(12.dp)) {
                NockerlCard(
                    title = "Greenhouse",
                    flush = true,
                    onClick = { taps += 1 },
                    modifier = Modifier.testTag("card"),
                ) {
                    NockerlListItem(primary = "Tomatoes", modifier = Modifier.testTag("row"))
                }
            }
        }) { colors ->
            val cardNode = onNodeWithTag("card")
            cardNode.assert(SemanticsMatcher.expectValue(SemanticsProperties.Role, Role.Button))
            val card = cardNode.fetchSemanticsNode().boundsInRoot
            val row = onNodeWithTag("row").fetchSemanticsNode().boundsInRoot
            // Only the 1dp card border separates the flush row from the card edges.
            assertTrue("flush left gap ${row.left - card.left}", row.left - card.left <= 2f)
            assertTrue("flush right gap ${card.right - row.right}", card.right - row.right <= 2f)

            // Focus ring draws in accent cyan outside the card bounds when focused by keyboard.
            val cyan = colors.accentPrimary.toArgb()
            assertTrue("no ring before keyboard focus", cyan !in screenshot().colors())
            runOnIdle { input.requestInputMode(InputMode.Keyboard) }
            cardNode.requestFocus()
            waitForIdle()
            assertTrue("cyan keyboard focus ring around focused clickable card", cyan in screenshot().colors())

            cardNode.performClick()
            waitForIdle()
            assertEquals(1, taps)
        }
    }

    @Test
    fun `buttons do not inflate head or foot, align icons to 32dp and text to 16dp, and keep 48dp touch`() {
        showInChat(content = {
            Column(Modifier.width(380.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                NockerlCard(
                    title = "Plain head",
                    note = "garden · main",
                    icon = Icons.Filled.Settings,
                    count = 3,
                    modifier = Modifier.testTag("head-plain"),
                )
                NockerlCard(
                    title = "Icon actions",
                    note = "garden · main",
                    icon = Icons.Filled.Settings,
                    count = 3,
                    actions = {
                        NockerlIconButton(Icons.Filled.Refresh, "Refresh", onClick = {}, size = 32.dp)
                        NockerlIconButton(Icons.Filled.MoreVert, "More", onClick = {}, size = 32.dp)
                    },
                    modifier = Modifier.testTag("head-icons"),
                )
                NockerlCard(
                    title = "Text action",
                    note = "garden · main",
                    actions = {
                        NockerlButton(
                            "Edit",
                            onClick = {},
                            size = NockerlButtonSize.SM,
                            modifier = Modifier.testTag("edit-btn"),
                        )
                    },
                    modifier = Modifier.testTag("head-text-btn"),
                )
                NockerlCard(
                    title = "Foot words",
                    foot = { Text("Saved 2 minutes ago", Modifier.weight(1f)) },
                    modifier = Modifier.testTag("foot-words"),
                )
                NockerlCard(
                    title = "Foot buttons",
                    foot = {
                        Text("Unsaved changes", Modifier.weight(1f))
                        NockerlButton(
                            "Reset",
                            onClick = {},
                            variant = NockerlButtonVariant.GHOST,
                            size = NockerlButtonSize.SM,
                        )
                        NockerlButton("Save", onClick = {}, size = NockerlButtonSize.SM)
                    },
                    modifier = Modifier.testTag("foot-buttons"),
                )
            }
        }) {
            val plainH = onNodeWithTag("head-plain").fetchSemanticsNode().boundsInRoot.height
            val iconsH = onNodeWithTag("head-icons").fetchSemanticsNode().boundsInRoot.height
            val textBtnH = onNodeWithTag("head-text-btn").fetchSemanticsNode().boundsInRoot.height
            assertEquals("head with icons matches plain head", plainH, iconsH, 0.5f)
            assertEquals("head with SM button matches plain head", plainH, textBtnH, 0.5f)
            // Head without buttons: 62dp inner + 2dp borders = 64dp total.
            assertEquals("closed head height", 64f, plainH, 1f)

            // Trailing 32dp icon button center sits 32dp from inner edge (33dp from outer card edge).
            val iconCard = onNodeWithTag("head-icons").fetchSemanticsNode().boundsInRoot
            val more = onNodeWithContentDescription("More").fetchSemanticsNode().boundsInRoot
            val refresh = onNodeWithContentDescription("Refresh").fetchSemanticsNode().boundsInRoot
            assertEquals("icon center from inner edge", 32f, (iconCard.right - 1f) - more.center.x, 1f)
            assertTrue("two icon buttons do not overlap", refresh.right <= more.left + 0.5f)

            // Trailing text button ends 16dp from inner edge (17dp from outer card edge).
            val textCard = onNodeWithTag("head-text-btn").fetchSemanticsNode().boundsInRoot
            val edit = onNodeWithTag("edit-btn").fetchSemanticsNode().boundsInRoot
            assertEquals("text button end from inner edge", 16f, (textCard.right - 1f) - edit.right, 1f)

            // Foot heights: card height minus (title-only 56dp head + 2dp outer border + 1dp panel top hairline).
            val footWordsCard = onNodeWithTag("foot-words").fetchSemanticsNode().boundsInRoot.height
            val footButtonsCard = onNodeWithTag("foot-buttons").fetchSemanticsNode().boundsInRoot.height
            val headOnly = 56f + 2f + 1f
            assertEquals("foot with only words", 40f, footWordsCard - headOnly, 1f)
            assertEquals("foot with SM buttons", 56f, footButtonsCard - headOnly, 1f)
        }

        // Verify a finger hits both adjacent 32dp icon buttons across their full 48dp x 48dp areas
        // without triggering an expandable card head behind them, and both adjacent foot buttons too.
        val around = listOf(Offset(-23f, 0f), Offset(23f, 0f), Offset(0f, -23f), Offset(0f, 23f))
        for (away in around) {
            val hits = mutableListOf<String>()
            showInChat(content = {
                NockerlCard(
                    title = "Session settings",
                    note = "garden · main",
                    expandable = true,
                    defaultExpanded = true,
                    onExpandedChange = { hits += "toggle" },
                    actions = {
                        NockerlIconButton(
                            Icons.Filled.Refresh,
                            "Refresh",
                            onClick = { hits += "refresh" },
                            size = 32.dp,
                        )
                        NockerlIconButton(Icons.Filled.MoreVert, "More", onClick = { hits += "more" }, size = 32.dp)
                    },
                    foot = {
                        Text("Unsaved", Modifier.weight(1f))
                        NockerlButton(
                            "Reset",
                            onClick = { hits += "reset" },
                            variant = NockerlButtonVariant.GHOST,
                            size = NockerlButtonSize.SM,
                        )
                        NockerlButton("Save", onClick = { hits += "save" }, size = NockerlButtonSize.SM)
                    },
                ) { Text("Body") }
            }) {
                onNodeWithContentDescription("Refresh").performTouchInput { click(center + away) }
                onNodeWithContentDescription("More").performTouchInput { click(center + away) }
                onNodeWithText("Reset").performTouchInput { click(center + away) }
                onNodeWithText("Save").performTouchInput { click(center + away) }
                waitForIdle()
                assertEquals("48dp touch area at offset $away", listOf("refresh", "more", "reset", "save"), hits)
            }
        }
    }

    @Test
    fun `dialogs and popups opened from card actions or foot keep full 48dp button heights`() {
        val controls: @Composable () -> Unit = {
            Row {
                Box(Modifier.testTag("b")) { NockerlButton("Save", onClick = {}, size = NockerlButtonSize.SM) }
                Box(Modifier.testTag("i")) {
                    NockerlIconButton(Icons.Filled.Refresh, "Ref", onClick = {}, size = 32.dp)
                }
            }
        }
        var refBtnH = 0f
        var refIconH = 0f
        showInChat(content = { Column { Dialog(onDismissRequest = {}) { controls() } } }) {
            refBtnH = onNodeWithTag("b").fetchSemanticsNode().boundsInRoot.height
            refIconH = onNodeWithTag("i").fetchSemanticsNode().boundsInRoot.height
            assertTrue("reference dialog button height $refBtnH > 0", refBtnH > 0f)
            assertEquals("reference dialog icon matches button", refBtnH, refIconH, 0.5f)
        }
        val overlay: @Composable (Boolean) -> Unit = { isDialog ->
            if (isDialog) Dialog(onDismissRequest = {}) { controls() } else Popup { controls() }
        }
        for (fromActions in listOf(true, false)) {
            for (isDialog in listOf(true, false)) {
                val label = "${if (fromActions) "actions" else "foot"} ${if (isDialog) "Dialog" else "Popup"}"
                showInChat(content = {
                    NockerlCard(
                        title = "Session settings",
                        actions = if (fromActions) ({ overlay(isDialog) }) else null,
                        foot = if (!fromActions) ({ overlay(isDialog) }) else null,
                    ) { Text("Body") }
                }) {
                    val btnH = onNodeWithTag("b").fetchSemanticsNode().boundsInRoot.height
                    val iconH = onNodeWithTag("i").fetchSemanticsNode().boundsInRoot.height
                    assertEquals("$label NockerlButton", refBtnH, btnH, 0.5f)
                    assertEquals("$label NockerlIconButton", refIconH, iconH, 0.5f)
                }
            }
        }
    }

    private fun androidx.compose.ui.test.ComposeUiTest.onNodeAll(desc: String) =
        onAllNodes(hasContentDescription(desc)).fetchSemanticsNodes()
}
