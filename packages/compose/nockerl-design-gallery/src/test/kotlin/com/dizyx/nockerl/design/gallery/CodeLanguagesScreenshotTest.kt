package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlCodeBlock
import com.dizyx.nockerl.design.tokens.ThemeMode
import com.github.takahirom.roborazzi.captureRoboImage
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.ParameterizedRobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File

/** A picture of every language that has colors, with the examples that its rules are tested with. */
@OptIn(ExperimentalTestApi::class)
@RunWith(ParameterizedRobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w1100dp-h4000dp-hdpi")
class CodeLanguagesScreenshotTest(
    private val mode: ThemeMode,
) {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `the first example of each language`() {
        val first =
            File("../nockerl-design-components/src/test/resources/code-examples.txt")
                .readText()
                .split(Regex("(?m)^== "))
                .drop(1)
                .map { it.trimEnd().split("\n") }
                .distinctBy { it.first().substringBefore(":") }
        val columns = first.chunked((first.size + 1) / 2)
        showInChat(mode, density = 1.5f, content = {
            Row(
                modifier = Modifier.testTag(PICTURE).padding(20.dp),
                horizontalArrangement = Arrangement.spacedBy(20.dp),
            ) {
                for (column in columns) {
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(20.dp)) {
                        for (example in column) {
                            // Below each line stand its colors.
                            val code = example.drop(1).filterIndexed { i, _ -> i % 2 == 0 }.joinToString("\n")
                            NockerlCodeBlock(code, language = example.first().substringBefore(":"))
                        }
                    }
                }
            }
        }) {
            val name = "${GalleryCase.OUTPUT_DIR}/${mode.name.lowercase()}/codeblock-languages.png"
            onNodeWithTag(PICTURE).captureRoboImage(name)
        }
    }

    companion object {
        private const val PICTURE = "picture"

        @JvmStatic
        @ParameterizedRobolectricTestRunner.Parameters(name = "{0}")
        fun cases(): List<ThemeMode> = listOf(ThemeMode.DARK, ThemeMode.LIGHT)
    }
}
