package com.dizyx.nockerl.design.gallery

import androidx.compose.runtime.Composable
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.runComposeUiTest
import com.dizyx.nockerl.design.components.NockerlTodoItem
import com.dizyx.nockerl.design.components.NockerlTodoState
import com.dizyx.nockerl.design.components.NockerlTodoWidget
import com.dizyx.nockerl.design.tokens.NockerlTheme
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/** What a screen reader says about the steps of a plan. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class TodoWidgetTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `it comes to each step once, and says how that one is doing`() {
        val steps = listOf("Done, Look", "Running, Write, the second file", "Blocked, Ask", "Pending, Send")
        read(listOf("Plan", "1 / 4") + steps) { NockerlTodoWidget(items = STEPS, title = "Plan") }
    }

    @Test
    fun `an app says it in its own words`() {
        val steps = listOf("DONE!, Look", "RUNNING!, Write, the second file", "BLOCKED!, Ask", "PENDING!, Send")
        read(listOf("1 / 4") + steps) { NockerlTodoWidget(items = STEPS, stateDescription = { "$it!" }) }
    }

    private fun read(
        expected: List<String>,
        content: @Composable () -> Unit,
    ) {
        turnScreenReaderOn()
        runComposeUiTest {
            setContent { NockerlTheme { content() } }
            assertEquals(expected, readingOrder())
        }
    }

    private companion object {
        val STEPS =
            listOf(
                NockerlTodoItem("Look", NockerlTodoState.DONE),
                NockerlTodoItem("Write", NockerlTodoState.RUNNING, detail = "the second file"),
                NockerlTodoItem("Ask", NockerlTodoState.BLOCKED),
                NockerlTodoItem("Send", NockerlTodoState.PENDING),
            )
    }
}
