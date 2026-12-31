package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTouchInput
import com.dizyx.nockerl.design.tokens.ThemeMode
import com.github.takahirom.roborazzi.captureRoboImage
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.ParameterizedRobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** Pictures of the line around an app with a finger on it, and after a tap. At rest, it is in the gallery. */
@OptIn(ExperimentalTestApi::class)
@RunWith(ParameterizedRobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35])
class NavLineScreenshotTest(
    private val mode: ThemeMode,
) {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `pulled at the side`() = picture("pulled-850dp", FOLDABLE, 880) { pull(Offset(50f, 300f), Offset(390f, 276f)) }

    @Test
    fun `pulled from the top`() = picture("pulled", PHONE, 860) { pull(Offset(80f, 30f), Offset(180f, 210f)) }

    @Test
    fun `a project in somebody's hand, off the line`() =
        picture("held-850dp", FOLDABLE, 880) { pull(Offset(44f, 180f), Offset(210f, 204f), holds = true) }

    @Test
    fun `a whole row in somebody's hand`() =
        picture("held-row-850dp", FOLDABLE, 880) {
            tap("Greenhouse")
            pull(Offset(150f, 228f), Offset(150f, 158f), holds = true)
        }

    @Test
    fun `all names above the page`() = picture("names-850dp", FOLDABLE, 880) { tap("Greenhouse") }

    @Test
    fun `all names from the top`() = picture("names", PHONE, 860) { tap("Greenhouse") }

    @Test
    fun `all projects at the side`() = picture("projects-850dp", FOLDABLE, 880) { tap("Add a project") }

    @Test
    fun `all projects from the top`() =
        picture("projects", PHONE, 860) {
            tap("Greenhouse")
            tap("Add a project")
        }

    private fun ComposeUiTest.tap(name: String) {
        onNode(hasContentDescription(name, substring = true) and hasClickAction()).performClick()
        waitForIdle()
    }

    /** The finger stays there. When it [holds] a project, that has come up before it goes on. */
    private fun ComposeUiTest.pull(
        from: Offset,
        to: Offset,
        holds: Boolean = false,
    ) {
        val dp = density.density
        onRoot().performTouchInput { down(from * dp) }
        if (holds) mainClock.advanceTimeBy(500)
        onRoot().performTouchInput {
            for (step in 1..10) moveTo((from + (to - from) * (step / 10f)) * dp)
        }
        waitForIdle()
    }

    private fun picture(
        name: String,
        wide: Int,
        high: Int,
        does: ComposeUiTest.() -> Unit,
    ) {
        val isPhone = wide == PHONE
        RuntimeEnvironment.setQualifiers("w${wide}dp-h${wide * 2 + 100}dp-${if (isPhone) "xxhdpi" else "hdpi"}")
        showInChat(mode, if (isPhone) 3f else 1.5f, content = { Pictured { Greenhouse(wide, high) } }) {
            does()
            onNodeWithTag(PICTURE).captureRoboImage(
                "${GalleryCase.OUTPUT_DIR}/${mode.name.lowercase()}/navline-$name.png",
            )
        }
    }

    @Composable
    private fun Pictured(content: @Composable () -> Unit) = Box(Modifier.testTag(PICTURE)) { content() }

    companion object {
        private const val PHONE = 411
        private const val PICTURE = "picture"

        @JvmStatic
        @ParameterizedRobolectricTestRunner.Parameters(name = "{0}")
        fun cases(): List<ThemeMode> = listOf(ThemeMode.DARK, ThemeMode.LIGHT)
    }
}
