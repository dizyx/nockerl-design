package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.click
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.ThemeMode
import com.github.takahirom.roborazzi.captureRoboImage
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.ParameterizedRobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** Pictures of the open list of a select. It lies above the app, in a window of its own. */
@OptIn(ExperimentalTestApi::class)
@RunWith(ParameterizedRobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h320dp-xxhdpi")
class SelectScreenshotTest(
    private val mode: ThemeMode,
) {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `with signs and second lines`() = save("select-open", SampleModels)

    @Test
    fun `at a narrow field it is as wide as its names, and a longer one goes on in a second line`() =
        save(
            "select-open-names",
            listOf(
                "Large 2.1",
                "Large 2.1 for pictures and long texts",
                "coder-small with a memory for one million words, only at night",
            ).map { SampleModel(it) },
            Modifier.width(200.dp),
        )

    private fun save(
        name: String,
        models: List<SampleModel>,
        wide: Modifier = Modifier,
    ) = showInChat(mode, density = 3f, content = {
        SampleModelSelect(models, models[0], Modifier.padding(16.dp).then(wide))
    }) {
        onNode(SemanticsMatcher.expectValue(SemanticsProperties.Role, Role.DropdownList)).performTouchInput { click() }
        waitForIdle()
        menu().captureRoboImage("${GalleryCase.OUTPUT_DIR}/${mode.name.lowercase()}/$name.png")
    }

    companion object {
        @JvmStatic
        @ParameterizedRobolectricTestRunner.Parameters(name = "{0}")
        fun modes(): List<ThemeMode> = listOf(ThemeMode.DARK, ThemeMode.LIGHT)
    }
}
