package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.material3.Text
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlSheetFooter
import com.dizyx.nockerl.design.components.NockerlSheetHeader
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlShadowTintAlpha
import com.dizyx.nockerl.design.tokens.ThemeMode
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import kotlin.math.abs

/** What separates the header and the footer of a sheet from the content that scrolls below them. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-xhdpi")
class SheetEdgeTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `there is a thin line, and a hard shadow on the content while something is below`() {
        for (mode in listOf(ThemeMode.DARK, ThemeMode.LIGHT)) {
            for (isScrolled in listOf(false, true)) {
                showInChat(mode, density = 2f, content = {
                    NockerlSheetHeader("Cluster", scrolledUnder = isScrolled)
                    Box(
                        Modifier
                            .fillMaxWidth()
                            .height(40.dp)
                            .background(LocalNockerlColors.current.cardSurface2)
                            .testTag(CONTENT),
                    )
                    NockerlSheetFooter(scrolledUnder = isScrolled) { Text("Close") }
                }) { colors ->
                    val content = onNodeWithTag(CONTENT).fetchSemanticsNode().place
                    val line = colors.altHairline.compositeOver(colors.chatBg)
                    val shadow = colors.shadowTint.copy(alpha = NockerlShadowTintAlpha.level2)
                    val ground = colors.cardSurface2
                    val shade = if (isScrolled) shadow.compositeOver(ground) else ground
                    // 1 dp for the line and 1.5 dp for the shadow, and each dp is two pixels here.
                    val expected = List(2) { line } + List(3) { shade } + List(5) { ground }
                    val picture = screenshot()

                    fun pixels(
                        from: Float,
                        to: Float,
                    ) = picture.colors(Rect(4f, from, 5f, to)).map(::Color)
                    val below = pixels(content.top - 2, content.top + 8)
                    val above = pixels(content.bottom - 8, content.bottom + 2).reversed()
                    for ((edge, seen) in mapOf("header" to below, "footer" to above)) {
                        val isRight = seen.zip(expected).all { (now, wanted) -> now.isLike(wanted) }
                        assertTrue("$mode, $isScrolled, $edge: $seen", isRight)
                    }
                }
            }
        }
    }

    /** Two colors that are mixed on the screen are rounded there. */
    private fun Color.isLike(other: Color): Boolean =
        listOf(red - other.red, green - other.green, blue - other.blue).all { abs(it) < 1.5f / 255 }

    private companion object {
        const val CONTENT = "content"
    }
}
