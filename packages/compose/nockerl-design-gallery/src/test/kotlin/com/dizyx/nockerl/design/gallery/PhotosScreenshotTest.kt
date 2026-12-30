package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.isRoot
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.swipe
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlMessage
import com.dizyx.nockerl.design.components.NockerlMessageFrom
import com.dizyx.nockerl.design.components.NockerlMessageStatus
import com.dizyx.nockerl.design.components.NockerlPhotos
import com.dizyx.nockerl.design.tokens.ThemeMode
import com.github.takahirom.roborazzi.captureRoboImage
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.ParameterizedRobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** Pictures of photos that somebody has moved or opened. All others are in [ComponentGalleryScreenshotTest]. */
@OptIn(ExperimentalTestApi::class)
@RunWith(ParameterizedRobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35])
class PhotosScreenshotTest(
    private val mode: ThemeMode,
) {
    @Before
    fun host() = declareHostActivity()

    @Test
    @Config(qualifiers = "w411dp-h820dp-xxhdpi")
    fun `a strip in the middle of its way, with edges at both ends`() =
        show(density = 3f) {
            moveOn(by = 230f)
            onNodeWithTag(PICTURE).save("photos-that-have-moved")
        }

    @Test
    @Config(qualifiers = "w411dp-h820dp-xxhdpi")
    fun `one as large as the screen of a phone`() =
        show(density = 3f) {
            // Before that, the number at the end of the strip lies above it.
            moveOn(by = 120f)
            open("Photo 3")
            save("photo-large")
        }

    @Test
    @Config(qualifiers = "w1280dp-h800dp-hdpi")
    fun `one as large as the screen of a tablet`() =
        show(density = 1.5f) {
            open("Photo 5")
            save("photo-large-1280dp")
        }

    private fun show(
        density: Float,
        then: ComposeUiTest.() -> Unit,
    ) = showInChat(mode, density, content = {
        Box(Modifier.testTag(PICTURE).padding(12.dp)) {
            val photos =
                photosOf(PhoneScreen, WindowScreen, PhoneScreen, PhoneScreen, WindowScreen, PhoneScreen, PhoneScreen)
            NockerlMessage(
                from = NockerlMessageFrom.USER,
                status = NockerlMessageStatus.SENT,
                meta = listOf("3:20 PM"),
                media = { NockerlPhotos(photos, Modifier.testTag(STRIP)) },
            ) { Text("Seven screens, look at the third one first.") }
        }
    }) { then() }

    private fun ComposeUiTest.moveOn(by: Float) =
        onNodeWithTag(STRIP).performTouchInput { swipe(center, center - Offset(by.dp.toPx(), 0f), 600) }

    private fun ComposeUiTest.open(photo: String) {
        onNode(hasContentDescription(photo, substring = true)).performClick()
        waitForIdle()
    }

    /** All that one sees: the photo lies above the app, in a window of its own. */
    private fun ComposeUiTest.save(name: String) = onAllNodes(isRoot())[1].save(name)

    private fun SemanticsNodeInteraction.save(name: String) =
        captureRoboImage("${GalleryCase.OUTPUT_DIR}/${mode.name.lowercase()}/$name.png")

    companion object {
        private const val PICTURE = "picture"
        private const val STRIP = "strip"

        @JvmStatic
        @ParameterizedRobolectricTestRunner.Parameters(name = "{0}")
        fun modes(): List<ThemeMode> = listOf(ThemeMode.DARK, ThemeMode.LIGHT)
    }
}
