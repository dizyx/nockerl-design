package com.dizyx.nockerl.design.components

import androidx.compose.ui.text.AnnotatedString
import org.junit.Assert.assertEquals
import org.junit.Test

/** What a value says, and where the name of a parameter can break. Nothing is drawn here. */
class FactsTest {
    @Test
    fun `a value is a text, and a list has a comma between its texts`() {
        val expected =
            listOf(
                null to null,
                "" to "",
                " a " to " a ",
                0 to "0",
                false to "false",
                1.5 to "1.5",
                listOf("a", "b") to "a, b",
                setOf(1) to "1",
                emptyList<String>() to "",
                listOf(listOf("a", null), "b") to "a, null, b",
            )
        assertEquals(expected, expected.map { (value, _) -> value to textOf(value) })
        assertEquals("a, b", textOf(arrayOf("a", "b")))
    }

    @Test
    fun `a name can break after a sign and before a capital letter, and nowhere else`() {
        val expected =
            mapOf(
                "file_path" to "file_|path",
                "dangerouslyDisableSandbox" to "dangerously|Disable|Sandbox",
                "a.b-c/d" to "a.|b-|c/|d",
                "model" to "model",
                "HTTPStatus" to "HTTPStatus",
                "x2Y" to "x2|Y",
                "_" to "_",
                "" to "",
            )
        val found = expected.mapValues { (name, _) -> AnnotatedString(name).breakingBetweenWords().text }
        assertEquals(expected, found.mapValues { (_, name) -> name.replace('\u200B', '|') })
    }
}
