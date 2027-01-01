package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.test.AndroidComposeUiTest
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.isRoot
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performFirstLinkClick
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlFacetedBackground
import com.dizyx.nockerl.design.components.NockerlFile
import com.dizyx.nockerl.design.components.NockerlFileChange
import com.dizyx.nockerl.design.components.NockerlFileContent
import com.dizyx.nockerl.design.components.NockerlFileName
import com.dizyx.nockerl.design.components.NockerlFileViewer
import com.dizyx.nockerl.design.components.NockerlMessage
import com.dizyx.nockerl.design.components.NockerlMessageFrom.AGENT
import com.dizyx.nockerl.design.components.NockerlPlace
import com.dizyx.nockerl.design.tokens.NockerlTheme
import com.dizyx.nockerl.design.tokens.ThemeMode
import com.github.takahirom.roborazzi.captureRoboImage
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.ParameterizedRobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** Pictures of the window for a file. The names that open it are in [ComponentGalleryScreenshotTest]. */
@OptIn(ExperimentalTestApi::class)
@RunWith(ParameterizedRobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-xxhdpi")
class FilesScreenshotTest(
    private val mode: ThemeMode,
) {
    private var open by mutableStateOf<Pair<NockerlFileName, NockerlPlace>?>(null)
    private var shown: (NockerlFileName) -> NockerlFileContent? = { contentOf(it) }
    private var changeOf: (NockerlFileName) -> NockerlFileChange? = { null }

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `on its way out of the name`() =
        show {
            mainClock.autoAdvance = false
            tapOnFirstName()
            repeat(7) { frame() }
            save("file-window-grows")
        }

    @Test
    fun `code, with the lines that somebody means`() =
        show {
            tapOnFirstName()
            waitForIdle()
            save("file-window")
        }

    @Test
    fun `one that still loads`() {
        shown = { null }
        show {
            mainClock.autoAdvance = false
            tapOnFirstName()
            repeat(80) { frame() }
            save("file-window-loads")
        }
    }

    @Test
    fun `one that can't be opened`() {
        shown = { NockerlFileContent.Failed("The server of the garden gave no answer.", onRetry = {}) }
        show {
            tapOnFirstName()
            waitForIdle()
            save("file-window-failed")
        }
    }

    @Test
    @Config(qualifiers = "w852dp-h883dp-hdpi")
    fun `a picture on a foldable`() =
        show {
            onNodeWithText("garden.toml", substring = true).performFirstLinkClick()
            open = open?.copy(first = NockerlFileName("pictures/2026-06-21-north-wall.png"))
            waitForIdle()
            save("file-window-852dp")
        }

    @Test
    fun `a page to read`() =
        show {
            openPage()
            save("file-window-page")
        }

    @Test
    @Config(qualifiers = "w852dp-h883dp-hdpi")
    fun `a page to read on a foldable`() =
        show {
            openPage()
            save("file-window-page-852dp")
        }

    @Test
    @Config(qualifiers = "w1280dp-h800dp-hdpi")
    fun `code on a tablet`() =
        show {
            tapOnFirstName()
            waitForIdle()
            save("file-window-1280dp")
        }

    @Test
    fun `a file that has changed`() = showChanged("file-window-change")

    @Test
    @Config(qualifiers = "w852dp-h883dp-hdpi")
    fun `a file that has changed on a foldable`() = showChanged("file-window-change-852dp")

    @Test
    fun `a page that has changed`() = showChangedPage("file-window-change-page")

    @Test
    @Config(qualifiers = "w852dp-h883dp-hdpi")
    fun `a page that has changed on a foldable`() = showChangedPage("file-window-change-page-852dp")

    @Test
    fun `a new file`() = showNewFile("file-window-change-new")

    @Test
    @Config(qualifiers = "w852dp-h883dp-hdpi")
    fun `a new file on a foldable`() = showNewFile("file-window-change-new-852dp")

    @Test
    fun `a change that can't be shown`() = showUncomparable("file-window-change-nothing")

    @Test
    @Config(qualifiers = "w852dp-h883dp-hdpi")
    fun `a change that can't be shown on a foldable`() = showUncomparable("file-window-change-nothing-852dp")

    private fun showChanged(slug: String) {
        shown = { null }
        changeOf = { NockerlFileChange(GardenChanges.beforeCode, GardenChanges.afterCode) }
        show {
            tapOnFirstName()
            open = open?.copy(first = NockerlFileName("packages/garden/src/pump/wheel.ts"))
            waitForIdle()
            save(slug)
        }
    }

    private fun showChangedPage(slug: String) {
        changeOf = {
            NockerlFileChange(
                "# The pump\n\nIt has run for five years.\n",
                "# The pump\n\nIt has run for six years, and nobody has cleaned it.\n",
            )
        }
        show {
            openPage()
            save(slug)
        }
    }

    private fun showNewFile(slug: String) {
        shown = { null }
        changeOf = { NockerlFileChange(after = GardenChanges.afterCode) }
        show {
            tapOnFirstName()
            open = open?.copy(first = NockerlFileName("src/pump/seal.ts"))
            waitForIdle()
            save(slug)
        }
    }

    private fun showUncomparable(slug: String) {
        shown = { null }
        changeOf = { NockerlFileChange(why = "This file is larger than 1 MB.") }
        show {
            tapOnFirstName()
            open = open?.copy(first = NockerlFileName("data/all.json"))
            waitForIdle()
            save(slug)
        }
    }

    private fun show(then: ComposeUiTest.() -> Unit) =
        runComposeUiTest {
            // The bar of a plain activity is no part of the app.
            runOnUiThread { (this as AndroidComposeUiTest<*>).activity?.actionBar?.hide() }
            setContent {
                NockerlTheme(mode = mode) {
                    NockerlFacetedBackground(Modifier.fillMaxSize()) { Reply() }
                    NockerlFileViewer(
                        file = open?.let { (name) -> NockerlFile(name, shown(name), changeOf(name)) },
                        onDismiss = { open = null },
                        from = open?.second,
                    )
                }
            }
            waitForIdle()
            then()
        }

    @Composable
    private fun Reply() =
        NockerlMessage(from = AGENT, modifier = Modifier.padding(horizontal = 12.dp, vertical = 96.dp)) {
            NamesOfFiles { name, from -> open = name to from }
        }

    private fun ComposeUiTest.openPage() {
        tapOnFirstName()
        open = open?.copy(first = NockerlFileName("notes/pump.md"))
        waitForIdle()
    }

    private fun ComposeUiTest.tapOnFirstName() =
        onNodeWithText("The bed is watched", substring = true).performFirstLinkClick()

    /** All that one sees: the window lies above the app, in a window of its own. */
    private fun ComposeUiTest.save(name: String) =
        onAllNodes(isRoot())[windows() - 1]
            .captureRoboImage("${GalleryCase.OUTPUT_DIR}/${mode.name.lowercase()}/$name.png")

    companion object {
        @JvmStatic
        @ParameterizedRobolectricTestRunner.Parameters(name = "{0}")
        fun modes(): List<ThemeMode> = listOf(ThemeMode.DARK, ThemeMode.LIGHT)
    }
}
