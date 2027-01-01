package com.dizyx.nockerl.design.gallery

import android.os.SystemClock
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.ViewRootForTest
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isFocused
import androidx.compose.ui.test.isRoot
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntRect
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlIconButton
import com.dizyx.nockerl.design.components.NockerlMenu
import com.dizyx.nockerl.design.components.NockerlMenuItem
import com.dizyx.nockerl.design.components.NockerlMenuItemKind

/** A menu at a button, and what the app hears of it. */
@OptIn(ExperimentalTestApi::class)
internal class MenuInApp {
    var isOpen by mutableStateOf(false)
    var items by mutableStateOf(ITEMS)
    var checks by mutableStateOf(setOf("wrap"))
    var current by mutableStateOf<String?>(null)
    var opensAtFinger by mutableStateOf(false)
    val heard = mutableListOf<String>()

    @Composable
    fun Menu(
        modifier: Modifier = Modifier,
        button: @Composable () -> Unit = {
            NockerlIconButton(Icons.Filled.MoreVert, "More", onClick = { isOpen = !isOpen })
        },
    ) = NockerlMenu(
        expanded = isOpen,
        onDismissRequest = {
            heard += "closes"
            isOpen = false
        },
        items = items,
        onActivate = {
            heard += it.id
            if (it.kind ==
                NockerlMenuItemKind.CHECKBOX
            ) {
                checks = if (it.id in checks) checks - it.id else checks + it.id
            }
        },
        modifier = modifier,
        checks = checks,
        radio = "recent",
        current = current,
        atFinger = opensAtFinger,
        content = button,
    )

    /** The menu in the upper left corner of a screen. */
    fun show(then: ComposeUiTest.() -> Unit) =
        showInChat(content = { Box(Modifier.padding(16.dp)) { Menu() } }) { then() }

    companion object {
        val EXPORTS = listOf("Markdown", "JSON", "Text").map { NockerlMenuItem(it.lowercase(), it) }
        val ITEMS =
            listOf(
                NockerlMenuItem("rename", "Rename", shortcut = "⌘R"),
                NockerlMenuItem("wrap", "Wrap lines", kind = NockerlMenuItemKind.CHECKBOX, sectionAbove = "View"),
                NockerlMenuItem("export", "Export as", submenu = EXPORTS),
                NockerlMenuItem("recent", "Recent first", kind = NockerlMenuItemKind.RADIO),
                NockerlMenuItem("delete", "Delete", danger = true, dividerAbove = true),
            )
    }
}

@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.tapMore() {
    onNode(hasContentDescription("More")).performTouchInput { click() }
    waitForIdle()
}

@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.entry(words: String): SemanticsNodeInteraction = onNode(hasText(words))

/** Presses keys, one after the other, wherever the keyboard is in the menu. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.press(
    first: Key,
    second: Key? = null,
    third: Key? = null,
    fourth: Key? = null,
) {
    for (key in listOfNotNull(first, second, third, fourth)) {
        menu().performKeyInput { pressKey(key) }
        waitForIdle()
    }
}

/** Whatever has opened last lies above all others. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.menu(): SemanticsNodeInteraction = onAllNodes(isRoot())[windows() - 1]

/** The window of the menu, for what Compose has no name for. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.menuWindow(): View =
    (menu().fetchSemanticsNode().root as ViewRootForTest).view.parent as View

/** Where Android has been told to put that window, and how large it is. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.menuPlace(): IntRect {
    val said = menuWindow().layoutParams as WindowManager.LayoutParams
    return IntRect(IntOffset(said.x, said.y), menu().fetchSemanticsNode().size)
}

/** The gesture or the button of the phone that goes back, or Escape on a keyboard. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.goBack(key: Int = KeyEvent.KEYCODE_BACK) {
    val window = menuWindow()
    runOnIdle {
        for (action in listOf(KeyEvent.ACTION_DOWN, KeyEvent.ACTION_UP)) {
            window.dispatchKeyEvent(KeyEvent(action, key))
        }
    }
    waitForIdle()
}

/** A finger that touches the app beside the menu. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.touchBesideMenu() {
    // The first touch closes the menu already.
    val window = menuWindow()
    runOnIdle {
        val now = SystemClock.uptimeMillis()
        for (action in listOf(MotionEvent.ACTION_DOWN, MotionEvent.ACTION_UP)) {
            window.dispatchTouchEvent(MotionEvent.obtain(now, now, action, -20f, 40f, 0))
        }
    }
    waitForIdle()
}

@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.openMenuWithKey() {
    onNode(hasContentDescription("More")).requestFocus()
    onNode(hasContentDescription("More")).performKeyInput { pressKey(Key.Enter) }
    waitForIdle()
}

/** The words of what the keyboard is on, in the window that lies above all others. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.reachedInMenu(): String? {
    val top = menu().fetchSemanticsNode().root
    val inIt = onAllNodes(isFocused()).fetchSemanticsNodes().lastOrNull { it.root === top }?.config ?: return null
    return inIt.getOrNull(SemanticsProperties.Text)?.firstOrNull()?.text
        ?: inIt.getOrNull(SemanticsProperties.ContentDescription)?.first()
}

@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.seenInMenu(words: String): Boolean =
    onAllNodes(hasText(words)).fetchSemanticsNodes().any { it.layoutInfo.isPlaced && it.boundsInRoot.height > 0 }

@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.placeInMenu(words: String): Rect = entry(words).fetchSemanticsNode().place
