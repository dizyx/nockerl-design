package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.components.NockerlBadge
import com.dizyx.nockerl.design.components.NockerlBadgeTone
import com.dizyx.nockerl.design.components.NockerlLanguageBadge
import com.dizyx.nockerl.design.components.NockerlNodeCell
import com.dizyx.nockerl.design.components.NockerlNodeMetric
import com.dizyx.nockerl.design.components.NockerlRecordingHud
import com.dizyx.nockerl.design.components.NockerlStatusDotStatus
import com.dizyx.nockerl.design.components.NockerlTodoItem
import com.dizyx.nockerl.design.components.NockerlTodoState
import com.dizyx.nockerl.design.components.NockerlTodoWidget
import com.dizyx.nockerl.design.tokens.NockerlMono
import com.dizyx.nockerl.design.tokens.NockerlTypography
import com.dizyx.nockerl.design.tokens.R
import com.dizyx.nockerl.design.tokens.nockerlMono
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** Every font that we ask for is really there. Where one is missing, Android quietly takes another one. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-xxhdpi")
class FontsTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `each of our five weights is a little bolder than the one before`() {
        val ink =
            listOf(100, 200, 300, 400, 500).map { weight ->
                val picture = pictureOf(NockerlTypography.bodyLarge.copy(fontWeight = FontWeight(weight)))
                picture.colors().sumOf { Color(it).luminance().toDouble() }
            }
        assertTrue("$ink", ink.zipWithNext().all { (thinner, bolder) -> thinner < bolder })
    }

    @Test
    fun `nobody gets a bold that was never drawn`() {
        val body = NockerlTypography.bodyLarge
        for ((style, boldest) in listOf(body to FontWeight.Medium, body.nockerlMono() to FontWeight.Normal)) {
            val (asked, drawn) = listOf(FontWeight.Bold, boldest).map { pictureOf(style.copy(fontWeight = it)) }
            assertTrue("$boldest", asked.sameAs(drawn))
        }
    }

    @Test
    fun `a slanted text in Space Mono has the letters that were drawn for it`() {
        val slanted = TextStyle(fontFamily = NockerlMono, fontStyle = FontStyle.Italic)
        // Without a font for it, Compose only tilts the upright letters.
        val tilted = slanted.copy(fontFamily = FontFamily(Font(R.font.nockerl_space_mono_regular)))
        val (drawn, onlyTilted) = pictureOf(slanted) to pictureOf(tilted)
        assertFalse(drawn.sameAs(onlyTilted))
    }

    @Test
    fun `code and technical words are in Space Mono`() {
        val metrics = listOf(NockerlNodeMetric(label = "MEM", value = "87 / 119 GB", ratio = 0.7f))
        val steps = listOf(NockerlTodoItem("Read", NockerlTodoState.PENDING))
        val places =
            mapOf<String, @Composable () -> Unit>(
                "small" to { NockerlBadge(text = "small", tone = NockerlBadgeTone.NEUTRAL, mono = true) },
                "kotlin" to { NockerlLanguageBadge("Kotlin") },
                "87 / 119 GB" to {
                    NockerlNodeCell(name = "node-1", status = NockerlStatusDotStatus.SUCCESS, metrics = metrics)
                },
                "0:07" to { NockerlRecordingHud(elapsedLabel = "0:07", onCancel = {}, animate = false) },
                "0 / 1" to { NockerlTodoWidget(items = steps, title = "Plan") },
            )
        for ((words, content) in places) {
            showInChat(density = 3f, content = content) {
                val written = text(words).lines.layoutInput
                assertEquals(words, NockerlMono, written.style.fontFamily)
            }
        }
    }

    @Test
    fun `a text in Space Mono is exactly as high as its lines`() {
        for ((letters, line) in listOf(10 to 14, 12 to 16, 12 to 20, 14 to 20)) {
            val style = TextStyle(fontSize = letters.sp, lineHeight = line.sp).nockerlMono()
            for (lines in listOf(1, 3)) {
                val words = List(lines) { "Ågjy" }.joinToString("\n")
                showInChat(density = 3f, content = { Text(words, style = style) }) {
                    assertEquals("$letters/$line, $lines lines", lines * line * 3, text(words).size.height)
                }
            }
        }
    }

    private fun pictureOf(style: TextStyle): Bitmap {
        lateinit var picture: Bitmap
        showInChat(density = 3f, content = { Text(WORDS, style = style) }) { picture = screenshot() }
        return picture
    }

    private fun ComposeUiTest.text(words: String) = onNodeWithText(words, useUnmergedTree = true).fetchSemanticsNode()

    private companion object {
        const val WORDS = "The tests run now, and a few of them fail"
    }
}
