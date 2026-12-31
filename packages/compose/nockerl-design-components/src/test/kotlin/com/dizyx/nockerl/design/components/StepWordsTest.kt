package com.dizyx.nockerl.design.components

import com.dizyx.nockerl.design.components.NockerlSubagentStepStatus.DONE
import com.dizyx.nockerl.design.components.NockerlSubagentStepStatus.FAILED
import com.dizyx.nockerl.design.components.NockerlSubagentStepStatus.WRITING
import org.junit.Assert.assertEquals
import org.junit.Test

/** What a step of a subagent says, to the eye and to a screen reader. Nothing is drawn here. */
class StepWordsTest {
    @Test
    fun `a step is one sentence for a screen reader, with all of its words`() {
        val expected =
            mapOf(
                StepWords("bash", "bun test", null).said(null, DONE) to "bash, bun test, Done",
                StepWords("bash", "cd site\nls", null).said(null, FAILED) to "bash, cd site\nls, Failed",
                StepWords("bash", null, null).said(null, WRITING) to "bash, Writing",
                StepWords(null, null, " First.\n").said("Thought", null) to "Thought: First.",
                StepWords("thinking", null, null).said("Thought", null) to "thinking",
                StepWords(null, null, "Two files.").said("Says", null) to "Says: Two files.",
                StepWords("running grep", null, "Reading").said(null, null) to "running grep, Reading",
                StepWords(null, " ", null).said(null, null) to "",
            )
        for ((said, words) in expected) assertEquals(words, said)
    }

    @Test
    fun `it has more to show when a text goes on in the next line`() {
        assertEquals(false, StepWords("bash", "bun test\n", "one line").goesOn)
        assertEquals(true, StepWords("bash", "cd site\nls", null).goesOn)
        assertEquals(true, StepWords(null, null, "one\n\ntwo").goesOn)
    }
}
