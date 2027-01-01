package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.getBoundsInRoot
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.DpRect
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.height
import androidx.compose.ui.unit.width
import com.dizyx.nockerl.design.components.NockerlButton
import com.dizyx.nockerl.design.tokens.NockerlTheme
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/** What stands before and behind the words of a button. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class ButtonContentTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `a sign behind the words is as far from them as one before them`() =
        show("Personal", wide = null) {
            val (before, words, behind) = places("Personal")
            assertEquals("before", 8f, (words.left - before.right).value, 0.6f)
            assertEquals("behind", 8f, (behind.left - words.right).value, 0.6f)
            assertEquals("in the middle", middleOf(words), middleOf(behind), 0.6f)
        }

    @Test
    fun `long words make room for it`() =
        show(LONG, wide = 180.dp) {
            val (_, words, behind) = places(LONG)
            assertEquals("the sign has its whole size", 12f, behind.width.value, 0.1f)
            assertEquals("and its whole height", 12f, behind.height.value, 0.1f)
            assertTrue("the words end before it", words.right <= behind.left)
            assertTrue("and it stands in the button", behind.right <= onNodeWithTag("button").getBoundsInRoot().right)
        }

    private fun middleOf(one: DpRect): Float = (one.top + one.bottom).value / 2

    private fun ComposeUiTest.places(words: String) =
        Triple(
            onNodeWithTag("before", useUnmergedTree = true).getBoundsInRoot(),
            onNodeWithText(words, useUnmergedTree = true).getBoundsInRoot(),
            onNodeWithTag("behind", useUnmergedTree = true).getBoundsInRoot(),
        )

    private fun show(
        words: String,
        wide: Dp?,
        test: ComposeUiTest.() -> Unit,
    ) = runComposeUiTest {
        setContent {
            NockerlTheme {
                NockerlButton(
                    text = words,
                    onClick = {},
                    modifier = Modifier.testTag("button").then(if (wide == null) Modifier else Modifier.width(wide)),
                    maxLines = 1,
                    leadingContent = { Box(Modifier.size(12.dp).testTag("before")) },
                    trailingContent = { Box(Modifier.size(12.dp).testTag("behind")) },
                )
            }
        }
        test()
    }

    private companion object {
        const val LONG = "An account with a name that is far too long for this button"
    }
}
