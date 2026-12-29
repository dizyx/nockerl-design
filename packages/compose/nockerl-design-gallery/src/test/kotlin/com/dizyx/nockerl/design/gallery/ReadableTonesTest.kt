// The old cards for subagents and the one for an agent stay here until they go with 3.0.
@file:Suppress("DEPRECATION")

package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.runComposeUiTest
import com.dizyx.nockerl.design.components.NockerlAgentWidget
import com.dizyx.nockerl.design.components.NockerlBadge
import com.dizyx.nockerl.design.components.NockerlBadgeTone
import com.dizyx.nockerl.design.components.NockerlChip
import com.dizyx.nockerl.design.components.NockerlDateRangePicker
import com.dizyx.nockerl.design.components.NockerlSpawnBlockCard
import com.dizyx.nockerl.design.components.NockerlSpawnStatus
import com.dizyx.nockerl.design.components.NockerlThinking
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlColors
import com.dizyx.nockerl.design.tokens.NockerlDarkColors
import com.dizyx.nockerl.design.tokens.NockerlTheme
import com.dizyx.nockerl.design.tokens.ThemeMode
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * Small words in a tone have a contrast of at least 4.5, and a sign on a colored tile has at least 3.
 * Both are measured in what is really drawn, on the two card colors and in both themes.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-xxxhdpi")
class ReadableTonesTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `a soft badge, in every tone`() =
        readable(NockerlBadgeTone.entries.map { it.name }) {
            for (tone in NockerlBadgeTone.entries) NockerlBadge(text = tone.name, tone = tone)
        }

    @Test
    fun `a chip that is not chosen`() = readable(listOf("Sessions")) { NockerlChip(text = "Sessions", onClick = {}) }

    @Test
    fun `the state of a subagent`() {
        val states = NockerlSpawnStatus.entries
        readable(states.map { it.label }) {
            for (state in states) NockerlSpawnBlockCard(title = "Build", status = state, animate = false)
        }
        readable(states.map { it.label }) {
            for (state in states) NockerlAgentWidget(name = "Build", status = state, animate = false)
        }
    }

    @Test
    fun `the days between two dates`() =
        readable(listOf("June 12")) {
            NockerlDateRangePicker(
                startDateMillis = JUNE_10,
                endDateMillis = JUNE_10 + 10 * DAY,
                onRangeSelected = { _, _ -> },
            )
        }

    @Test
    fun `the sign on a colored tile is dark in both themes`() {
        val sign = NockerlDarkColors.canvas
        onCards({
            NockerlSpawnBlockCard(title = "Build", status = NockerlSpawnStatus.SUCCESS, animate = false)
        }) { place, colors ->
            assertTrue("subagent, $place", sign.toArgb() in screenshot().colors())
            assertTrue("subagent, $place", contrast(sign, colors.family.agent) >= 3f)
        }
        onCards({ NockerlThinking() }) { place, colors ->
            assertTrue("thinking, $place", sign.toArgb() in screenshot().colors())
            assertTrue("thinking, $place", contrast(sign, colors.thinking) >= 3f)
        }
    }

    private fun readable(
        words: List<String>,
        content: @Composable () -> Unit,
    ) {
        val tooWeak = mutableListOf<String>()
        onCards(content) { place, _ ->
            val picture = screenshot()
            for (word in words) {
                val node = onAllNodes(hasText(word, substring = true), useUnmergedTree = true)[0]
                val contrast = picture.contrastIn(node.fetchSemanticsNode().boundsInRoot)
                if (contrast < 4.5f) tooWeak += "$word, $place: %.2f".format(contrast)
            }
        }
        assertEquals(emptyList<String>(), tooWeak)
    }

    /** Shows [content] four times: on each of the two card colors, in both themes. */
    private fun onCards(
        content: @Composable () -> Unit,
        then: ComposeUiTest.(place: String, NockerlColors) -> Unit,
    ) {
        for (mode in listOf(ThemeMode.DARK, ThemeMode.LIGHT)) {
            for ((name, ground) in CARDS) {
                runComposeUiTest {
                    lateinit var colors: NockerlColors
                    setContent {
                        NockerlTheme(mode = mode) {
                            colors = LocalNockerlColors.current
                            Column(modifier = Modifier.fillMaxSize().background(ground(colors))) { content() }
                        }
                    }
                    waitForIdle()
                    then("$mode, $name", colors)
                }
            }
        }
    }

    private companion object {
        val CARDS = mapOf("card 1" to NockerlColors::cardSurface1, "card 2" to NockerlColors::cardSurface2)
        const val DAY = 86_400_000L
        const val JUNE_10 = 1_749_513_600_000L
    }
}
