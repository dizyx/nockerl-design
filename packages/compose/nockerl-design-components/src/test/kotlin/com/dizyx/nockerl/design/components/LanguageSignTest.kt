package com.dizyx.nockerl.design.components

import androidx.compose.ui.graphics.vector.VectorPath
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Test

/** Which sign a code box gets, from the name of its language or the ending of its file. The web has the same table. */
class LanguageSignTest {
    @Test
    fun `the language says which one, in any spelling, and without it the ending of the file does`() {
        val table =
            listOf(
                Triple("TypeScript", "", "typescript"),
                Triple(" ts ", "", "typescript"),
                Triple("tsx", "", "react"),
                Triple("sh", "", "bash"),
                Triple("C#", "", "dotnet"),
                Triple("c++", "", "cpp"),
                Triple(null, "src/lib/backoff.ts", "typescript"),
                Triple(null, "C:\\app\\Main.KT", "kotlin"),
                Triple(null, "docker/Dockerfile", "docker"),
                Triple(null, ".github/workflows/ci.yml", "yaml"),
                Triple(null, "android/gradlew", "bash"),
                Triple(null, "bun.lock", "json"),
                Triple(null, "App.entitlements", "xml"),
                Triple("  ", "README.md", "markdown"),
                // What somebody says counts more than the ending.
                Triple("kotlin", "build.gradle.kts", "kotlin"),
            )
        for ((language, file, name) in table) {
            assertEquals(
                "$language in $file",
                name,
                languageSign(language, file)?.name,
            )
        }
    }

    @Test
    fun `a language that has no sign gets none`() {
        val table =
            listOf(
                "php" to "",
                "text" to "notes.md",
                null to "",
                null to "Makefile",
                null to "a.unknown",
                null to "folder.ts/notes",
            )
        for ((language, file) in table) assertNull("$language in $file", languageSign(language, file))
    }

    @Test
    fun `every sign can be drawn, and is drawn once`() {
        assertEquals(33, LanguagePaths.size)
        for (language in LanguagePaths.keys) {
            val sign = languageSign(language)!!
            assertTrue(language, (sign.root.single() as VectorPath).pathData.size > 2)
            assertSame(language, sign, languageSign(language))
        }
    }
}
