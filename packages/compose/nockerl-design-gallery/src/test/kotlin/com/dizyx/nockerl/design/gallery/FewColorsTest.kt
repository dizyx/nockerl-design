package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.test.ExperimentalTestApi
import com.dizyx.nockerl.design.components.NockerlAlertIntent
import com.dizyx.nockerl.design.components.NockerlBadge
import com.dizyx.nockerl.design.components.NockerlBadgeTone
import com.dizyx.nockerl.design.components.NockerlBadgeVariant
import com.dizyx.nockerl.design.components.NockerlBanner
import com.dizyx.nockerl.design.components.NockerlCallout
import com.dizyx.nockerl.design.components.NockerlCalloutTone
import com.dizyx.nockerl.design.components.NockerlJobRow
import com.dizyx.nockerl.design.components.NockerlJobState
import com.dizyx.nockerl.design.components.NockerlRecordingHud
import com.dizyx.nockerl.design.components.NockerlRecordingHudPhase
import com.dizyx.nockerl.design.components.NockerlStatusDisc
import com.dizyx.nockerl.design.components.NockerlStatusDot
import com.dizyx.nockerl.design.components.NockerlStatusDotStatus
import com.dizyx.nockerl.design.components.NockerlSubagentCard
import com.dizyx.nockerl.design.components.NockerlSubagentStatus
import com.dizyx.nockerl.design.components.NockerlSubagentStep
import com.dizyx.nockerl.design.components.NockerlSubagentStepKind
import com.dizyx.nockerl.design.components.NockerlSubagentTool
import com.dizyx.nockerl.design.components.NockerlSystemLine
import com.dizyx.nockerl.design.components.NockerlThinking
import com.dizyx.nockerl.design.components.NockerlToast
import com.dizyx.nockerl.design.components.NockerlToolStatus
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.ThemeMode
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * A color is for what runs, what waits for somebody and what has failed. What went well is gray, and so is what somebody
 * only reads. So these parts are drawn, and every point of the picture is looked at.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-xhdpi")
class FewColorsTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `what went well is gray`() {
        only("a toast") { NockerlToast("The link is there.", intent = SUCCESS, title = "Copied", onDismiss = {}) }
        only("a banner") { NockerlBanner("It can be installed.", intent = SUCCESS, title = "Version 3 is out") }
        only("the coin of both") { NockerlStatusDisc(SUCCESS) }
        only("a coin that is sunk") { NockerlStatusDisc(SUCCESS, inset = true) }
        only("a job that is done") { NockerlJobRow(title = "Backup", state = NockerlJobState.SUCCESS) }
        only("a line about a job that is done") {
            NockerlSystemLine("Job done", status = NockerlToolStatus.DONE, line = "Run all tests")
        }
    }

    @Test
    fun `a soft badge only has a color when somebody is needed`() {
        for (tone in NockerlBadgeTone.entries) {
            val color =
                when (tone) {
                    NockerlBadgeTone.WARNING -> YELLOW
                    NockerlBadgeTone.DANGER -> RED
                    else -> null
                }
            only("$tone", *listOfNotNull(color).toTypedArray()) { NockerlBadge("Draft", tone) }
        }
        // One of its own stays, because it says whose it is.
        only("a color of its own", "purple") { NockerlBadge("Docs", color = Color(0xFF8957E5)) }
    }

    @Test
    fun `in a line about a job, only its sign has a color`() {
        val tones =
            mapOf(
                NockerlToolStatus.RUNNING to CYAN,
                NockerlToolStatus.FAILED to RED,
                NockerlToolStatus.NEEDS_ANSWER to YELLOW,
            )
        for ((status, tone) in tones) {
            only("$status", tone) { NockerlSystemLine("Job", status = status) }
            only(
                "$status, with more to say",
                tone,
            ) { NockerlSystemLine("Job", status = status, line = "Run the tests") }
        }
    }

    @Test
    fun `what somebody only reads is gray`() {
        only("what an agent thinks") { NockerlThinking(text = "Hm, hm", defaultExpanded = true) }
        only("a subagent with its steps and its calls") {
            NockerlSubagentCard(
                title = "Look around",
                status = NockerlSubagentStatus.DONE,
                latest = { NockerlSubagentStep(NockerlSubagentStepKind.THOUGHT, text = "Two more") },
                steps = {},
                calls = {},
            )
        }
        only("a tool of a subagent") { NockerlSubagentTool("grep", SearchIcon, status = NockerlToolStatus.DONE) }
    }

    @Test
    fun `what is online and what has just been written are cyan`() {
        only("a server that is online", CYAN) { NockerlStatusDot(NockerlStatusDotStatus.SUCCESS) }
        only("words that were pasted", CYAN) {
            NockerlRecordingHud(phase = NockerlRecordingHudPhase.RESULT, animate = false)
        }
    }

    @Test
    fun `a tip, a full badge and a coin with a color of its own keep theirs`() {
        only("a tip", GREEN) { NockerlCallout("Water it in the evening.", tone = NockerlCalloutTone.TIP) }
        only("a full badge", GREEN) {
            NockerlBadge("CI", NockerlBadgeTone.SUCCESS, variant = NockerlBadgeVariant.SOLID)
        }
        only("a coin", GREEN) { NockerlStatusDisc(SUCCESS, color = LocalNockerlColors.current.statusSuccess) }
    }

    /** Draws the part in both themes. All that is not gray in it has one of these [tones]. */
    private fun only(
        name: String,
        vararg tones: String,
        part: @Composable () -> Unit,
    ) {
        for (mode in listOf(ThemeMode.DARK, ThemeMode.LIGHT)) {
            showInChat(mode, density = 2f, content = part) {
                assertEquals("$name, $mode", tones.toSet(), screenshot().tones())
            }
        }
    }

    private fun Bitmap.tones(): Set<String> = colors().toSet().mapNotNull(::toneOf).toSet()

    /** What a color is called, or nothing for a gray. The grays of the cards have a little blue in them. */
    private fun toneOf(argb: Int): String? {
        val (red, green, blue) = listOf(argb shr 16 and 255, argb shr 8 and 255, argb and 255)
        if (maxOf(red, green, blue) - minOf(red, green, blue) < STRONG) return null
        val turned = FloatArray(3).also { android.graphics.Color.colorToHSV(argb, it) }[0]
        return when (turned) {
            in 90f..160f -> GREEN
            in 170f..210f -> CYAN
            in 240f..300f -> "purple"
            in 0f..12f, in 345f..360f -> RED
            in 12f..30f -> "orange"
            in 30f..60f -> YELLOW
            else -> "at $turned degrees"
        }
    }

    private companion object {
        const val STRONG = 32
        const val CYAN = "cyan"
        const val GREEN = "green"
        const val RED = "red"
        const val YELLOW = "yellow"
        val SUCCESS = NockerlAlertIntent.SUCCESS
    }
}
