package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.LocalSaveableStateRegistry
import androidx.compose.runtime.saveable.SaveableStateRegistry
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.onAllNodesWithTag
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollToIndex
import androidx.compose.ui.unit.dp
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import kotlin.random.Random

/** Whatever somebody has done in a page is still there when that gets another place, or when he comes back to it. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w1300dp-h1300dp-mdpi")
class NavLineKeepsTest {
    private val garden = Garden(1280, 800).apply { beside = "inbox" }

    /** What is saved while the system makes the app anew, and whether that is there right now. */
    private var saved = SaveableStateRegistry(restoredValues = null) { true }
    private var isThere by mutableStateOf(true)

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `whoever turns his tablet and back again finds both pages as they were`() {
        val ways =
            mapOf<String, ComposeUiTest.(Pair<Int, Int>) -> Unit>(
                "the app stays" to { garden.size = it },
                // That is what most apps do, and the one of ours, too.
                "the system makes it anew" to { size ->
                    runOnIdle {
                        saved = SaveableStateRegistry(saved.performSave()) { true }
                        isThere = false
                    }
                    waitForIdle()
                    garden.size = size
                    isThere = true
                },
            )
        for ((what, turn) in ways) {
            garden.size = SIDEWAYS
            show {
                scroll("greenhouse", to = 30)
                scroll("inbox", to = 40)
                turn(UPRIGHT)
                waitForIdle()
                assertEquals("$what, upright", mapOf("inbox" to 40), rows())
                scroll("inbox", to = 50)
                turn(SIDEWAYS)
                waitForIdle()
                assertEquals("$what, sideways again", mapOf("greenhouse" to 30, "inbox" to 50), rows())
            }
        }
    }

    @Test
    fun `a page goes to the other place with everything that is in it, also what nobody has saved`() =
        show {
            scroll("inbox", to = 40)
            repeat(3) { onNodeWithTag("inbox taps").performClick() }
            // The inbox takes all of the room.
            garden.open = "inbox"
            garden.beside = null
            waitForIdle()
            assertEquals(mapOf("inbox" to 40) to 3, rows() to taps("inbox"))
            // And a chat takes its place.
            garden.open = "greenhouse"
            garden.beside = "inbox"
            waitForIdle()
            assertEquals(mapOf("greenhouse" to 0, "inbox" to 40) to 3, rows() to taps("inbox"))
        }

    @Test
    fun `while one is on its way, it is only in one of the two places`() {
        val chance = Random(7)
        val all = listOf("greenhouse", "pond", "inbox", "files")
        show {
            mainClock.autoAdvance = false
            repeat(300) { step ->
                when (chance.nextInt(4)) {
                    0 -> garden.open = all.random(chance)
                    1 -> garden.beside = (all + null).random(chance)
                    2 -> garden.open = garden.beside.also { garden.beside = garden.open } ?: garden.open
                    else -> garden.size = listOf(SIDEWAYS, UPRIGHT).random(chance)
                }
                repeat(chance.nextInt(1, 8)) { frame() }
                for (id in all) assertTrue("$id in step $step", onAllNodesWithTag(id).fetchSemanticsNodes().size <= 1)
            }
            mainClock.autoAdvance = true
            garden.open = "greenhouse"
            garden.beside = "inbox"
            garden.size = SIDEWAYS
            waitForIdle()
            assertEquals(setOf("greenhouse", "inbox"), rows().keys)
        }
    }

    /** A page with a long list, as the inbox and a chat have one, and something that it only remembers. */
    @Composable
    private fun Page(id: String) {
        var taps by remember { mutableIntStateOf(0) }
        Column(Modifier.fillMaxSize()) {
            Text("$taps", Modifier.testTag("$id taps").clickable { taps++ })
            LazyColumn(Modifier.fillMaxSize().testTag(id)) {
                items(100) { Text("$it", Modifier.fillMaxWidth().height(50.dp).testTag("$id row")) }
            }
        }
    }

    private fun show(then: ComposeUiTest.() -> Unit) =
        showInChat(content = {
            if (isThere) {
                CompositionLocalProvider(LocalSaveableStateRegistry provides saved) { garden.App { Page(it) } }
            }
        }) { then() }

    private fun ComposeUiTest.scroll(
        id: String,
        to: Int,
    ) {
        onNodeWithTag(id).performScrollToIndex(to)
        waitForIdle()
    }

    /** Each page that is there, and the first row that one sees of its list. */
    private fun ComposeUiTest.rows(): Map<String, Int> =
        listOf("greenhouse", "pond", "inbox", "files")
            .filter { onAllNodesWithTag(it).fetchSemanticsNodes().isNotEmpty() }
            .associateWith { id ->
                val top = onNodeWithTag(id).fetchSemanticsNode().place.top
                val rows = onAllNodesWithTag("$id row").fetchSemanticsNodes()
                rows
                    .first { it.place.bottom > top + 1 }
                    .number
            }

    private fun ComposeUiTest.taps(id: String): Int = onNodeWithTag("$id taps").fetchSemanticsNode().number

    private val SemanticsNode.number: Int get() = config[SemanticsProperties.Text].single().text.toInt()

    private companion object {
        val SIDEWAYS = 1280 to 800
        val UPRIGHT = 800 to 1280
    }
}
