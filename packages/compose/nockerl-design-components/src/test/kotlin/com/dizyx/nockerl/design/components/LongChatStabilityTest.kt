package com.dizyx.nockerl.design.components

import androidx.compose.foundation.text.input.TextFieldState
import com.dizyx.nockerl.design.tokens.DarkColors
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Test

/**
 * Structural equality checks for internal value objects passed into restartable composables.
 * Without structural equality, Compose treats freshly constructed instances as changed and skips nothing.
 */
class LongChatStabilityTest {
    @Test
    fun cardLookUsesStructuralEquality() {
        val first = liftedCard(DarkColors)
        val second = liftedCard(DarkColors)
        assertEquals(first, second)
        assertEquals(first.hashCode(), second.hashCode())
        assertNotEquals(first, first.copy(isLifted = false))
    }

    @Test
    fun codeHeadUsesStructuralEquality() {
        val first = CodeHead(filename = "zone.kt", language = "kotlin", size = NockerlCodeBlockSize.REGULAR)
        val second = CodeHead(filename = "zone.kt", language = "kotlin", size = NockerlCodeBlockSize.REGULAR)
        val other = CodeHead(filename = "other.kt", language = "kotlin", size = NockerlCodeBlockSize.REGULAR)
        assertEquals(first, second)
        assertEquals(first.hashCode(), second.hashCode())
        assertNotEquals(first, other)
    }

    @Test
    fun draftWrappersUseStructuralEquality() {
        val onChange: (String) -> Unit = {}
        assertEquals(Draft.Value("tomatoes", onChange), Draft.Value("tomatoes", onChange))
        assertNotEquals(Draft.Value("tomatoes", onChange), Draft.Value("basil", onChange))

        val state = TextFieldState()
        assertEquals(Draft.State(state), Draft.State(state))
    }
}
