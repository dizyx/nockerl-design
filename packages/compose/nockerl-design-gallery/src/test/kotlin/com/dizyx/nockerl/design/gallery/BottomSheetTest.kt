package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlBottomSheet
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** How wide a sheet from below is. One dp is one pixel. */
@OptIn(ExperimentalTestApi::class, ExperimentalMaterial3Api::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35])
class BottomSheetTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    @Config(qualifiers = "w1280dp-h800dp-mdpi")
    fun `in a wide window it is 640 wide, and stands in the middle`() = assertPlace(320f..960f)

    @Test
    @Config(qualifiers = "w411dp-h891dp-mdpi")
    fun `on a phone it is as wide as the screen`() = assertPlace(0f..411f)

    private fun assertPlace(expected: ClosedFloatingPointRange<Float>) =
        showInChat(content = {
            NockerlBottomSheet(onDismissRequest = {}) {
                Spacer(Modifier.fillMaxWidth().height(200.dp).testTag("inside"))
            }
        }) {
            val place = onNodeWithTag("inside").fetchSemanticsNode().boundsInWindow
            assertEquals(expected, place.left..place.right)
        }
}
