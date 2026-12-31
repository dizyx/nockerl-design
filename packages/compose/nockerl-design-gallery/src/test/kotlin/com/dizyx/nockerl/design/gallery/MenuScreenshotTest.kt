package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.click
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlInbox
import com.dizyx.nockerl.design.components.NockerlMenuItem
import com.dizyx.nockerl.design.components.NockerlMenuItemKind
import com.dizyx.nockerl.design.components.NockerlMessage
import com.dizyx.nockerl.design.components.NockerlMessageFrom
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.ThemeMode
import com.github.takahirom.roborazzi.captureRoboImage
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.ParameterizedRobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** Pictures of a menu that is open. */
@OptIn(ExperimentalTestApi::class)
@RunWith(ParameterizedRobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h640dp-xxhdpi")
class MenuScreenshotTest(
    private val mode: ThemeMode,
) {
    private val app = MenuInApp()

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `everything that an entry can have, with a list that is open`() {
        app.items =
            listOf(
                NockerlMenuItem("rename", "Rename", SearchIcon, shortcut = "⌘R"),
                NockerlMenuItem("project", "Open the project", TerminalIcon),
                NockerlMenuItem("off", "Turned off", ClockIcon, enabled = false),
                NockerlMenuItem("wrap", "Wrap lines", kind = NockerlMenuItemKind.CHECKBOX, sectionAbove = "View"),
                NockerlMenuItem("numbers", "Line numbers", kind = NockerlMenuItemKind.CHECKBOX),
                NockerlMenuItem("export", "Export as", GlobeIcon, submenu = MenuInApp.EXPORTS, dividerAbove = true),
                NockerlMenuItem("delete", "Delete", TerminalIcon, danger = true, dividerAbove = true),
            )
        show {
            tapMore()
            entry("Export as").performTouchInput { click() }
            waitForIdle()
            save("menu")
        }
    }

    @Test
    fun `without signs and checks`() {
        app.items = listOf("Copy", "Edit", "Delete").map { NockerlMenuItem(it, it, danger = it == "Delete") }
        show {
            tapMore()
            save("menu-plain")
        }
    }

    @Test
    fun `the three dots of an inbox`() =
        showInChat(mode, density = 3f, content = {
            NockerlInbox(HutInbox.messages, onShow = {}, onReadAll = {}, onArchiveRead = {})
        }) {
            tapMore()
            save("inbox-menu")
        }

    private fun show(then: ComposeUiTest.() -> Unit) =
        showInChat(mode, density = 3f, content = {
            Row(Modifier.fillMaxWidth().padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
                Text("Main", Modifier.padding(start = 12.dp), color = LocalNockerlColors.current.onCanvas)
                Spacer(Modifier.weight(1f))
                app.Menu()
            }
            NockerlMessage(NockerlMessageFrom.AGENT, Modifier.padding(horizontal = 12.dp)) {
                Text("The tests pass, and the page is as wide as before. Shall I send it?")
            }
        }) { then() }

    /** All that one sees: the menu lies above the app, in a window of its own. */
    private fun ComposeUiTest.save(name: String) =
        menu().captureRoboImage("${GalleryCase.OUTPUT_DIR}/${mode.name.lowercase()}/$name.png")

    companion object {
        @JvmStatic
        @ParameterizedRobolectricTestRunner.Parameters(name = "{0}")
        fun modes(): List<ThemeMode> = listOf(ThemeMode.DARK, ThemeMode.LIGHT)
    }
}
