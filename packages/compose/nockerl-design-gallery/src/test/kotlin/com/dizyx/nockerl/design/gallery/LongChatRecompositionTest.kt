package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Build
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Info
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.layout.layout
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlChatInput
import com.dizyx.nockerl.design.components.NockerlCodeBlock
import com.dizyx.nockerl.design.components.NockerlFacetedBackground
import com.dizyx.nockerl.design.components.NockerlMessage
import com.dizyx.nockerl.design.components.NockerlMessageFrom
import com.dizyx.nockerl.design.components.NockerlMessageStatus
import com.dizyx.nockerl.design.components.NockerlProjectPage
import com.dizyx.nockerl.design.components.NockerlProseDensity
import com.dizyx.nockerl.design.components.NockerlProseStyle
import com.dizyx.nockerl.design.components.NockerlProseText
import com.dizyx.nockerl.design.components.NockerlRunsOn
import com.dizyx.nockerl.design.components.NockerlSession
import com.dizyx.nockerl.design.components.NockerlSessionState
import com.dizyx.nockerl.design.components.NockerlThinking
import com.dizyx.nockerl.design.components.NockerlTool
import com.dizyx.nockerl.design.components.NockerlToolCard
import com.dizyx.nockerl.design.components.NockerlToolStatus
import com.dizyx.nockerl.design.components.nockerlProseStyle
import com.dizyx.nockerl.design.tokens.NockerlTheme
import com.dizyx.nockerl.design.tokens.ThemeMode
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@Immutable
private data class GardenChatItem(
    val id: String,
    val index: Int,
    val from: NockerlMessageFrom,
    val text: String,
    val time: String,
    val hasTool: Boolean,
)

@Stable
private class RecomposeCount {
    var count = 0
    var measures = 0
    var draws = 0

    fun reset() {
        count = 0
        measures = 0
        draws = 0
    }
}

private fun Modifier.countPhases(counter: RecomposeCount): Modifier =
    this
        .layout { measurable, constraints ->
            counter.measures++
            val p = measurable.measure(constraints)
            layout(p.width, p.height) { p.placeRelative(0, 0) }
        }.drawWithContent {
            counter.draws++
            drawContent()
        }

/**
 * Recomposition counts for a 600-message garden chat: streaming a word, typing in the message box,
 * parent recompositions with unchanged inputs, and ten seconds at rest. Never measures wall-clock time.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
class LongChatRecompositionTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun streamingAndTypingAndIdleDoNotRecomposeUnchangedMessages() =
        runComposeUiTest {
            val sessions =
                listOf(
                    NockerlSession(
                        "main",
                        "Main",
                        NockerlSessionState.WORKS,
                        0.4f,
                        runsOn = NockerlRunsOn("Large 2.1", "Garden"),
                    ),
                )
            val tools =
                listOf(
                    NockerlTool("about", "About", Icons.Filled.Info, isAbout = true),
                    NockerlTool("tasks", "Tasks", Icons.Filled.Check),
                )
            var items by mutableStateOf(
                List(600) { i ->
                    val from = if (i % 2 == 0) NockerlMessageFrom.USER else NockerlMessageFrom.AGENT
                    GardenChatItem(
                        id = "garden-$i",
                        index = i,
                        from = from,
                        text = "Bed reading $i: moisture 44 percent around the Brandywine tomatoes.",
                        time = "10:${(i % 60).toString().padStart(2, '0')} AM",
                        hasTool = from == NockerlMessageFrom.AGENT && i % 4 == 1,
                    )
                },
            )
            val draftState = TextFieldState()
            val olderCount = RecomposeCount()
            val streamCount = RecomposeCount()
            val inputCount = RecomposeCount()
            val pillSlotCount = RecomposeCount()
            val pageCount = RecomposeCount()
            val pillLeading: @Composable () -> Unit = {
                SideEffect { pillSlotCount.count++ }
                Box(Modifier)
            }

            setContent {
                NockerlTheme(mode = ThemeMode.DARK) {
                    Box(Modifier.fillMaxSize()) {
                        NockerlFacetedBackground(Modifier.matchParentSize(), animate = true)
                        val listState = rememberLazyListState(initialFirstVisibleItemIndex = 594)
                        SideEffect { pageCount.count++ }
                        NockerlProjectPage(
                            name = "Greenhouse",
                            sessions = sessions,
                            open = "main",
                            onOpen = {},
                            tools = tools,
                            messages = listState,
                            modifier = Modifier.fillMaxSize(),
                        ) { _, top ->
                            Column(Modifier.fillMaxSize()) {
                                val style = nockerlProseStyle(NockerlProseDensity.COMPACT)
                                LazyColumn(
                                    state = listState,
                                    contentPadding =
                                        PaddingValues(
                                            top = top,
                                            start = 16.dp,
                                            end = 16.dp,
                                            bottom = 16.dp,
                                        ),
                                    modifier = Modifier.weight(1f).fillMaxWidth(),
                                ) {
                                    items(items, key = { it.id }) { row ->
                                        if (row.index == 599) {
                                            SideEffect { streamCount.count++ }
                                            NockerlMessage(
                                                from = NockerlMessageFrom.AGENT,
                                                status = NockerlMessageStatus.WORKING,
                                                meta = remember { listOf("12s") },
                                                modifier = Modifier.countPhases(streamCount),
                                            ) {
                                                NockerlProseText(AnnotatedString(row.text), style = style.text)
                                            }
                                        } else {
                                            OlderGardenRow(row, style, olderCount)
                                        }
                                    }
                                }
                                Box(
                                    Modifier
                                        .fillMaxWidth()
                                        .padding(
                                            horizontal = 16.dp,
                                            vertical = 8.dp,
                                        ).countPhases(inputCount),
                                ) {
                                    SideEffect { inputCount.count++ }
                                    NockerlChatInput(
                                        state = draftState,
                                        onSend = {},
                                        onMic = {},
                                        leadingAccessory = pillLeading,
                                        placeholder = "Message Greenhouse…",
                                    )
                                }
                            }
                        }
                    }
                }
            }
            waitForIdle()

            // Streaming a word at the end recomposes and measures only the streaming message.
            listOf(olderCount, streamCount, inputCount, pillSlotCount, pageCount).forEach { it.reset() }
            runOnIdle {
                val last = items.last()
                items = items.dropLast(1) + last.copy(text = last.text + " basil")
            }
            waitForIdle()
            assertEquals(0, olderCount.count)
            assertEquals(0, olderCount.measures)
            assertEquals(1, streamCount.count)
            assertEquals(0, inputCount.count)
            assertEquals(0, inputCount.measures)
            assertEquals(0, pageCount.count)

            // First character transitions sendMode from mic to send; subsequent characters skip ChatInputPill.
            runOnIdle { draftState.edit { append("C") } }
            waitForIdle()
            listOf(olderCount, streamCount, inputCount, pillSlotCount, pageCount).forEach { it.reset() }
            for (ch in "heck bed A") {
                runOnIdle { draftState.edit { append(ch) } }
                waitForIdle()
            }
            assertEquals(0, olderCount.count)
            assertEquals(0, olderCount.measures)
            assertEquals(0, streamCount.count)
            assertEquals(0, inputCount.count)
            assertEquals(0, pillSlotCount.count)
            assertEquals(0, pageCount.count)

            // Ten seconds at rest trigger zero recompositions or re-measures of chat content.
            listOf(olderCount, streamCount, inputCount, pillSlotCount, pageCount).forEach { it.reset() }
            mainClock.autoAdvance = false
            repeat(100) { mainClock.advanceTimeBy(100L) }
            mainClock.autoAdvance = true
            waitForIdle()
            assertEquals(0, olderCount.count)
            assertEquals(0, olderCount.measures)
            assertEquals(0, streamCount.count)
            assertEquals(0, inputCount.count)
            assertEquals(0, pillSlotCount.count)
            assertEquals(0, pageCount.count)
        }

    @Test
    fun unchangedChatComponentsSkipWhenParentRecomposes() =
        runComposeUiTest {
            var tick by mutableIntStateOf(0)
            val toolBodyCount = RecomposeCount()
            val inputLeadingCount = RecomposeCount()
            val projectChatCount = RecomposeCount()

            val toolBody: @Composable androidx.compose.foundation.layout.ColumnScope.() -> Unit = {
                SideEffect { toolBodyCount.count++ }
                Text("ok")
            }
            val leadingSlot: @Composable () -> Unit = {
                SideEffect { inputLeadingCount.count++ }
                Box(Modifier)
            }
            val projectChat: @Composable (String, Dp) -> Unit = { _, _ ->
                SideEffect { projectChatCount.count++ }
                Text("chat")
            }
            val noop: () -> Unit = {}
            val noopStr: (String) -> Unit = {}

            setContent {
                NockerlTheme(mode = ThemeMode.DARK) {
                    val t = tick
                    val sessions = remember { listOf(NockerlSession("main", "Main", NockerlSessionState.RESTS, 0.2f)) }
                    val tools =
                        remember {
                            listOf(
                                NockerlTool("about", "About", Icons.Filled.Info, isAbout = true),
                                NockerlTool("tasks", "Tasks", Icons.Filled.Check),
                            )
                        }
                    val labels = remember { listOf("24h") }
                    Column(Modifier.fillMaxSize()) {
                        Text("t=$t")
                        NockerlToolCard(
                            name = "Bash",
                            icon = Icons.Filled.Build,
                            line = "garden-ctl check",
                            labels = labels,
                            status = NockerlToolStatus.DONE,
                            time = "2s",
                            defaultExpanded = true,
                            content = toolBody,
                        )
                        NockerlThinking(detail = "12 words", text = "Check south bed moisture.")
                        NockerlCodeBlock(code = "val moisture = 44", filename = "bed.kt", language = "kotlin")
                        NockerlChatInput(
                            value = "tomatoes",
                            onValueChange = noopStr,
                            onSend = noop,
                            onMic = noop,
                            leadingAccessory = leadingSlot,
                        )
                        NockerlProjectPage(
                            name = "Greenhouse",
                            sessions = sessions,
                            open = "main",
                            onOpen = noopStr,
                            tools = tools,
                            modifier = Modifier.weight(1f),
                            chat = projectChat,
                        )
                    }
                }
            }
            waitForIdle()
            listOf(toolBodyCount, inputLeadingCount, projectChatCount).forEach { it.reset() }
            runOnIdle { tick++ }
            waitForIdle()

            assertEquals(0, toolBodyCount.count)
            assertEquals(0, inputLeadingCount.count)
            assertEquals(0, projectChatCount.count)
        }
}

@Composable
private fun OlderGardenRow(
    row: GardenChatItem,
    style: NockerlProseStyle,
    counter: RecomposeCount,
) {
    SideEffect { counter.count++ }
    val meta = remember(row.time) { listOf(row.time) }
    NockerlMessage(
        from = row.from,
        modifier = Modifier.countPhases(counter),
        status = if (row.from == NockerlMessageFrom.USER) NockerlMessageStatus.SENT else null,
        meta = meta,
    ) {
        NockerlProseText(AnnotatedString(row.text), style = style.text)
        if (row.hasTool) {
            NockerlToolCard(
                name = "Bash",
                icon = Icons.Filled.Build,
                line = "garden-ctl check",
                status = NockerlToolStatus.DONE,
                time = "1s",
            ) {
                Text("ok")
            }
        }
    }
}
