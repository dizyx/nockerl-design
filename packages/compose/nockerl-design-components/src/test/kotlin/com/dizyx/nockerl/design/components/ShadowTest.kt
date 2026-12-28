package com.dizyx.nockerl.design.components

import org.junit.Assert.assertEquals
import org.junit.Test
import java.io.File

/** Shadows have a hard edge, on every platform. */
class ShadowTest {
    @Test
    fun `only the recording HUD has a soft shadow, like the one of Nockerl Voice on the Mac`() {
        val soft = Regex("""\.(nockerlShadow|shadow)\(|shadowElevation\s*=""")
        val files = File("src/main/kotlin").walk().filter { it.isFile && soft.containsMatchIn(it.readText()) }
        assertEquals(listOf("NockerlRecordingHud.kt"), files.map { it.name }.toList())
    }
}
