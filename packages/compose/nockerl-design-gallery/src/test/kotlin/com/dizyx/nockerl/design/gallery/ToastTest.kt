package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.click
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlToast
import com.dizyx.nockerl.design.tokens.NockerlTheme
import com.dizyx.nockerl.design.tokens.ThemeMode
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/** What [NockerlToast] does with a touch while it floats over the app. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-xhdpi")
class ToastTest {
    private var appBehind = 0
    private var retried = 0
    private var dismissed = 0

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `a tap on the toast does not reach the app behind it`() {
        runComposeUiTest {
            showToast()
            // Nine by five taps, from edge to edge. The two buttons are among them.
            onNodeWithTag(TOAST).performTouchInput {
                for (x in 1..9) {
                    for (y in 1..5) click(Offset(width * x / 10f, height * y / 6f))
                }
            }
            waitForIdle()
            assertEquals("reached the app behind", 0, appBehind)
        }
    }

    @Test
    fun `the space around the toast still belongs to the app`() {
        runComposeUiTest {
            showToast()
            onNodeWithTag(APP).performTouchInput { click(Offset(8.dp.toPx(), 8.dp.toPx())) }
            waitForIdle()
            assertEquals("reached the app behind", 1, appBehind)
        }
    }

    @Test
    fun `both buttons work`() {
        runComposeUiTest {
            showToast()
            onNodeWithText("Retry").performTouchInput { click() }
            onNodeWithContentDescription("Dismiss").performTouchInput { click() }
            waitForIdle()
            assertEquals("retried", 1, retried)
            assertEquals("dismissed", 1, dismissed)
        }
    }

    private fun ComposeUiTest.showToast() =
        setContent {
            NockerlTheme(mode = ThemeMode.DARK) {
                Box(modifier = Modifier.fillMaxSize()) {
                    Box(modifier = Modifier.fillMaxSize().testTag(APP).clickable { appBehind++ })
                    NockerlToast(
                        message = "The gateway returned a 502.",
                        title = "Message failed to send",
                        actionLabel = "Retry",
                        onAction = { retried++ },
                        onDismiss = { dismissed++ },
                        modifier = Modifier.padding(16.dp).testTag(TOAST),
                    )
                }
            }
        }

    private companion object {
        const val APP = "app"
        const val TOAST = "toast"
    }
}
