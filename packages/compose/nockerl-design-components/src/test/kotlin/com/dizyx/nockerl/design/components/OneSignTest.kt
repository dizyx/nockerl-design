package com.dizyx.nockerl.design.components

import androidx.compose.ui.graphics.vector.ImageVector
import com.dizyx.nockerl.design.tokens.DarkColors
import com.dizyx.nockerl.design.tokens.LightColors
import org.junit.Assert.assertEquals
import org.junit.Test

/**
 * The same thing has the same sign in every part: a ring runs, a hand waits for somebody, an x has failed, and an empty
 * square has stopped. The ring turns, so it is no drawing, and whatever runs has none here.
 */
class OneSignTest {
    @Test
    fun `whatever waits for somebody has the hand`() =
        have(
            HandSign,
            "a tool" to NockerlToolStatus.NEEDS_ANSWER.sign,
            "a reply" to NockerlMessageStatus.NEEDS_ANSWER.sign,
            "a job" to NockerlJobState.NEEDS_ANSWER.sign,
            "a session" to NockerlSessionState.ASKS.sign,
            "a project" to NockerlNavMark.ASKS.sign,
        )

    @Test
    fun `whatever has failed has the x`() =
        have(
            CrossSign,
            "a tool" to NockerlToolStatus.FAILED.sign,
            "a message that was not sent" to NockerlMessageStatus.NOT_SENT.sign,
            "a reply" to NockerlMessageStatus.FAILED.sign,
            "a job" to NockerlJobState.ERROR.sign,
            "a session" to NockerlSessionState.FAILED.sign,
            "a project" to NockerlNavMark.FAILED.sign,
            *NockerlSubagentStatus.entries
                .filter { it.isBroken }
                .map { "a subagent, $it" to it.sign }
                .toTypedArray(),
        )

    @Test
    fun `whatever somebody has stopped has the empty square`() =
        have(
            SquareSign,
            "a tool" to NockerlToolStatus.STOPPED.sign,
            "a subagent" to NockerlSubagentStatus.STOPPED_BY_YOU.sign,
            "a reply" to NockerlMessageStatus.STOPPED.sign,
        )

    @Test
    fun `whatever runs has the ring, and no drawing`() =
        have(
            null,
            "a tool" to NockerlToolStatus.RUNNING.sign,
            "a subagent" to NockerlSubagentStatus.RUNNING.sign,
            "a reply" to NockerlMessageStatus.WORKING.sign,
            "a job" to NockerlJobState.RUNNING.sign,
            "a session" to NockerlSessionState.WORKS.sign,
        )

    @Test
    fun `the hand is yellow and the x is red`() {
        for (colors in listOf(DarkColors, LightColors)) {
            val waits =
                listOf(NockerlJobState.NEEDS_ANSWER.tone(colors), NockerlMessageStatus.NEEDS_ANSWER.tone(colors))
            val failed = listOf(NockerlJobState.ERROR.tone(colors), NockerlMessageStatus.NOT_SENT.tone(colors))
            assertEquals(listOf(colors.statusWarning, colors.statusError), (waits.distinct() + failed.distinct()))
        }
    }

    private fun have(
        sign: ImageVector?,
        vararg parts: Pair<String, ImageVector?>,
    ) {
        for ((part, drawn) in parts) assertEquals(part, sign?.name, drawn?.name)
    }
}
