package com.dizyx.nockerl.design.components

import com.dizyx.nockerl.design.components.NockerlWidgetState.DONE
import com.dizyx.nockerl.design.components.NockerlWidgetState.FAILED
import com.dizyx.nockerl.design.components.NockerlWidgetState.WAITS
import org.junit.Assert.assertEquals
import org.junit.Test

/** What the upper part of a card says, also while nothing is known yet, and when something went wrong. */
class WidgetHeadTest {
    private fun head(
        value: String? = null,
        says: String? = null,
        about: String? = null,
        state: NockerlWidgetState? = null,
        isLoading: Boolean = false,
        hasFailed: Boolean = false,
        asOf: String? = null,
        hasMore: Boolean = false,
    ) = WidgetHead("Errors", value, says, about, state, isLoading, hasFailed, asOf, hasMore)

    @Test
    fun `a screen reader hears one sentence`() {
        assertEquals("Errors", head().said)
        assertEquals("Errors, 3 today", head("3", "today").said)
        assertEquals("Errors, 3 today, failed, The last 30 days", head("3", "today", "The last 30 days", FAILED).said)
        assertEquals(
            "Errors, 3, failed, from 6:40 PM",
            head("3", state = FAILED, hasFailed = true, asOf = "6:40 PM").said,
        )
        assertEquals("Errors, loading", head(isLoading = true).said)
        assertEquals("Errors, could not load", head(hasFailed = true, about = "The last 30 days").said)
    }

    @Test
    fun `a sign stands in front of the number only when it means something`() {
        assertEquals(FAILED, head("3", state = FAILED).mark)
        assertEquals(WAITS, head("2", state = WAITS).mark)
        assertEquals("that is what everybody expects", null, head("3", state = DONE).mark)
        assertEquals("nothing is wrong with none", null, head("0 %", state = FAILED).mark)
        assertEquals("no number, no sign", null, head(state = FAILED, hasMore = true).mark)
    }

    @Test
    fun `nothing at all is no reason for a sign`() {
        val seen = listOf("0", "0 %", "€ 0.00", "10", "0.4 GB", "None", "").map(::isNothing)
        assertEquals(listOf(true, true, true, false, false, false, false), seen)
    }

    @Test
    fun `what is known stays while it loads again, and when that fails, a line says from when it is`() {
        val known = head("23", about = "This week", isLoading = true)
        assertEquals(listOf(false, false, "This week"), listOf(known.isQuiet, known.isWrong, known.line))
        assertEquals("from 6:40 PM", head("23", about = "This week", hasFailed = true, asOf = "6:40 PM").line)
        assertEquals("Could not load.", head("23", about = "This week", hasFailed = true).line)
        assertEquals("also without a number", "Could not load.", head(hasFailed = true, hasMore = true).line)
    }

    @Test
    fun `without anything old it is quiet at first, and then it could not load`() {
        fun looks(head: WidgetHead) = Triple(head.isQuiet, head.isWrong, head.line)
        assertEquals(Triple(true, false, null), looks(head(about = "This week", isLoading = true)))
        assertEquals(Triple(false, true, null), looks(head(about = "This week", hasFailed = true)))
        assertEquals("it tries again", Triple(false, true, null), looks(head(isLoading = true, hasFailed = true)))
        assertEquals("nothing is in it", Triple(false, false, null), looks(head()))
    }

    @Test
    fun `an empty text is none, and words without a number mean nothing`() {
        val empty = head(value = "", says = "today", about = "")
        assertEquals(listOf(null, null, null), listOf(empty.number, empty.says, empty.line))
        assertEquals("Errors", empty.said)
    }

    @Test
    fun `the app hears the id that the server has sent, and none when there was none`() {
        assertEquals(listOf("shop", "shop", null, null), listOf("shop", "shop\n1", "\n0", "").map(::sentId))
    }
}
