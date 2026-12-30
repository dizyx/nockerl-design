package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInRoot
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertTrue
import kotlin.math.abs

/** Something in the middle of a long list. */
internal fun LazyListScope.around(card: @Composable () -> Unit) {
    items(20) { Text("before $it", Modifier.height(100.dp)) }
    item { card() }
    items(20) { Text("after $it", Modifier.height(100.dp)) }
}

private val KINDS: Map<String, @Composable (LazyListState, ScrollState, @Composable () -> Unit) -> Unit> =
    Modifier.height(891.dp).let { screen ->
        mapOf(
            "a list" to { list, _, card -> LazyColumn(screen, list) { around(card) } },
            "a chat" to { list, _, card -> LazyColumn(screen, list, reverseLayout = true) { around(card) } },
            // As in every chat that goes on behind the message box.
            END to { list, _, card ->
                LazyColumn(screen, list, contentPadding = PaddingValues(bottom = 110.dp), reverseLayout = true) {
                    item { card() }
                    items(40) { Text("before $it", Modifier.height(100.dp)) }
                }
            },
            "a page" to { _, page, card ->
                Column(screen.verticalScroll(page)) {
                    repeat(20) { Text("before $it", Modifier.height(100.dp)) }
                    card()
                    repeat(20) { Text("after $it", Modifier.height(100.dp)) }
                }
            },
        )
    }

private const val END = "the end of a chat"

/**
 * Taps on the [button] of a [card] in the middle of every kind of list, and at the end of a chat, so that it opens and
 * closes twice, and looks at every picture on the way. The screen has to be 891 high.
 *
 * @param rounds how often to tap. After two of them, it is closed again.
 * @param what may not move by more than a pixel: the button itself, or something above it.
 */
@OptIn(ExperimentalTestApi::class)
internal fun staysBelowTheFinger(
    button: SemanticsMatcher,
    rounds: List<String> = listOf("opens", "closes", "opens again", "closes again"),
    what: SemanticsMatcher = button,
    card: @Composable () -> Unit,
) {
    for ((name, show) in KINDS) {
        val (list, page) = LazyListState() to ScrollState(0)
        var now = 0f
        val placed = Modifier.onGloballyPositioned { now = it.positionInRoot().y }
        showInChat(content = { show(list, page) { Box(placed) { card() } } }) {
            fun top(): Float? {
                // Something can exist a second time only to say how high it would be.
                val found = onAllNodes(what).fetchSemanticsNodes().singleOrNull { it.layoutInfo.isPlaced }
                return found?.place?.top
            }
            when (name) {
                "a page" -> runOnIdle { runBlocking { page.scrollTo(1_700) } }
                END -> Unit
                else -> runOnIdle { runBlocking { list.scrollToItem(20, -300) } }
            }
            mainClock.autoAdvance = false
            for (round in rounds) {
                val before = checkNotNull(top()) { "$name: there is no ${what.description}" }
                val (start, drawn) = now to mutableListOf<Float>()
                onNode(button).performTouchInput {
                    down(Offset(centerX, 5f))
                    up()
                }
                val places =
                    List(30) {
                        mainClock.advanceTimeByFrame()
                        // This is drawn now. Whatever the list still has to do comes with the next picture, and flickers.
                        drawn += now
                        waitForIdle()
                        top() ?: -9999f
                    }
                val farthest = places.maxOf { abs(it - before) }
                assertTrue("$name, $round: $before, then $places", farthest <= 1f)
                assertTrue("$name, $round, drawn: $start, then $drawn", drawn.maxOf { abs(it - start) } <= 1f)
            }
        }
    }
}
