package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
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
            "a page" to { _, page, card ->
                Column(screen.verticalScroll(page)) {
                    repeat(20) { Text("before $it", Modifier.height(100.dp)) }
                    card()
                    repeat(20) { Text("after $it", Modifier.height(100.dp)) }
                }
            },
        )
    }

/**
 * Taps on the [button] of a [card] in the middle of every kind of list, so that it opens and closes twice, and looks at
 * every picture on the way. The screen has to be 891 high.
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
        showInChat(content = { show(list, page, card) }) {
            fun top(): Float? {
                val found = onAllNodes(what).fetchSemanticsNodes().singleOrNull()
                return found?.place?.top
            }
            runOnIdle { runBlocking { if (name == "a page") page.scrollTo(1_700) else list.scrollToItem(20, -300) } }
            mainClock.autoAdvance = false
            for (round in rounds) {
                val before = checkNotNull(top()) { "$name: there is no ${what.description}" }
                onNode(button).performTouchInput {
                    down(Offset(centerX, 5f))
                    up()
                }
                val places =
                    List(30) {
                        mainClock.advanceTimeByFrame()
                        waitForIdle()
                        top() ?: -9999f
                    }
                val farthest = places.maxOf { abs(it - before) }
                assertTrue("$name, $round: $before, then $places", farthest <= 1f)
            }
        }
    }
}
