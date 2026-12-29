package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlDateRangePicker
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** The calendar for a range of days scrolls through the months by itself. One dp is one pixel here. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class DateRangeTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `in a column that scrolls it is as high as a dialog with a calendar`() =
        showInChat(content = {
            Column(Modifier.verticalScroll(rememberScrollState())) {
                Range()
                Text("Below it")
            }
        }) {
            assertEquals(568, high())
            assertEquals(568f, onNodeWithText("Below it").fetchSemanticsNode().place.top, 1f)
        }

    @Test
    fun `with an end to the room it takes all of it`() =
        showInChat(content = { Box(Modifier.height(700.dp)) { Range() } }) { assertEquals(700, high()) }

    @Composable
    private fun Range() =
        NockerlDateRangePicker(
            startDateMillis = null,
            endDateMillis = null,
            onRangeSelected = { _, _ -> },
            modifier = Modifier.testTag("range"),
        )

    private fun ComposeUiTest.high() = onNodeWithTag("range").fetchSemanticsNode().size.height
}
