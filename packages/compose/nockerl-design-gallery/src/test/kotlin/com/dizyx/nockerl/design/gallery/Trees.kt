package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.InputModeManager
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.isFocused
import androidx.compose.ui.test.isRoot
import androidx.compose.ui.test.onFirst
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlPlace
import com.dizyx.nockerl.design.components.NockerlTree
import com.dizyx.nockerl.design.components.NockerlTreeNode
import com.dizyx.nockerl.design.tokens.NockerlColors
import com.dizyx.nockerl.design.tokens.ThemeMode
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import kotlin.math.abs

/** The trees that the tests and the pictures of `NockerlTree` show. All names are about a garden. */
internal object TreeFixtures {
    /** The files of the web's picture: `packages` is open, and `garden` in it is closed. */
    val FILES: List<NockerlTreeNode> =
        listOf(
            NockerlTreeNode(
                id = "packages",
                name = "packages",
                children =
                    listOf(
                        NockerlTreeNode(
                            id = "packages/garden",
                            name = "garden",
                            children = listOf(NockerlTreeNode("packages/garden/bed.ts", "bed.ts")),
                        ),
                        NockerlTreeNode("packages/garden.ts", "garden.ts"),
                    ),
            ),
            NockerlTreeNode(
                id = "notes",
                name = "notes",
                children = listOf(NockerlTreeNode("notes/plan.md", "plan.md")),
            ),
            NockerlTreeNode("README.md", "README.md"),
            NockerlTreeNode("package.json", "package.json"),
        )

    /** What stands open in [FILES]. */
    val OPEN: Set<String> = setOf("packages")

    /** A folder that loads, an empty one, three folders in each other, and a name that is far too long. */
    val MORE: List<NockerlTreeNode> =
        listOf(
            NockerlTreeNode(
                id = "beds",
                name = "beds",
                children = listOf(NockerlTreeNode("beds/north-wall.ts", "north-wall.ts")),
                isLoading = true,
            ),
            NockerlTreeNode(id = "seeds", name = "seeds", children = emptyList()),
            NockerlTreeNode(
                id = "hut",
                name = "hut",
                children =
                    listOf(
                        NockerlTreeNode(
                            id = "hut/store",
                            name = "store",
                            children =
                                listOf(
                                    NockerlTreeNode(
                                        id = "hut/store/shelf",
                                        name = "shelf",
                                        children = listOf(NockerlTreeNode("hut/store/shelf/lid.ts", "lid.ts")),
                                    ),
                                ),
                        ),
                    ),
            ),
            NockerlTreeNode(
                id = "long",
                name = "the-seal-below-the-wheel-and-the-gasket-of-the-pump-house.ts",
            ),
        )

    /** What stands open in [MORE]. */
    val MORE_OPEN: Set<String> = setOf("beds", "seeds", "hut", "hut/store", "hut/store/shelf")
}

/** A tree with the state that an app keeps around it, and the ways in which the tests show it. */
@OptIn(ExperimentalTestApi::class)
internal class TreeHarness {
    var nodes by mutableStateOf(TreeFixtures.FILES)
    var expanded by mutableStateOf(TreeFixtures.OPEN)
    var selected by mutableStateOf<String?>(null)
    var onChosen: ((String, NockerlPlace) -> Unit)? = null
    var mode: InputModeManager? = null
    val asked = mutableListOf<Set<String>>()
    val chose = mutableListOf<String>()

    /** Back to the files of the web's picture. */
    fun reset() {
        nodes = TreeFixtures.FILES
        expanded = TreeFixtures.OPEN
        selected = null
        onChosen = null
        asked.clear()
        chose.clear()
    }

    @Composable
    fun Tree() =
        NockerlTree(
            nodes = nodes,
            expandedIds = expanded,
            onToggleExpand = {
                asked += it
                expanded = it
            },
            contentDescription = "All files",
            selectedId = selected,
            onSelect = { id, place ->
                chose += id
                onChosen?.invoke(id, place)
            },
        )

    /** The tree at 370 wide, as it stands below the changed files of a card. */
    fun show(
        width: Dp = 370.dp,
        fontScale: Float = 1f,
        mode: ThemeMode = ThemeMode.DARK,
        isMirrored: Boolean = false,
        beside: @Composable () -> Unit = {},
        then: ComposeUiTest.(NockerlColors) -> Unit,
    ) = showInChat(
        mode = mode,
        fontScale = fontScale,
        content = {
            val direction = if (isMirrored) LayoutDirection.Rtl else LayoutDirection.Ltr
            CompositionLocalProvider(LocalLayoutDirection provides direction) {
                Box(Modifier.width(width)) {
                    Tree()
                    beside()
                }
            }
        },
    ) { colors -> then(colors) }

    /** The tree between two buttons, so that Tab can come to it and go on from it. */
    fun showKeys(
        isMirrored: Boolean = false,
        then: ComposeUiTest.(NockerlColors) -> Unit,
    ) = showInChat(content = {
        mode = LocalInputModeManager.current
        val direction = if (isMirrored) LayoutDirection.Rtl else LayoutDirection.Ltr
        Column {
            Box(Modifier.size(40.dp).testTag("before").clickable {})
            CompositionLocalProvider(LocalLayoutDirection provides direction) {
                Box(Modifier.width(370.dp)) { Tree() }
            }
            Box(Modifier.size(40.dp).testTag("after").clickable {})
        }
    }) { colors -> then(colors) }
}

/** Where a row of a tree stands, by the words in it. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.rowPlace(name: String): Rect = onNodeWithText(name).fetchSemanticsNode().place

/** The same, only its top, which is what most of the tests look at. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.rowTop(name: String): Float = rowPlace(name).top

/** How many pixels of [area] are not [bg]. */
internal fun Bitmap.inked(
    area: Rect,
    bg: Color,
): Int =
    colors(area).count { pixel ->
        val seen = Color(pixel)
        maxOf(abs(seen.red - bg.red), abs(seen.green - bg.green), abs(seen.blue - bg.blue)) > 0.06f
    }

/** Where the ink in [area] stands, or `null` when there is none. */
internal fun Bitmap.inkBox(
    area: Rect,
    bg: Color,
): Rect? {
    val (left, top) = area.left.toInt() to area.top.toInt()
    val (wide, high) = area.width.toInt() to area.height.toInt()
    var first = Int.MAX_VALUE
    var second = Int.MAX_VALUE
    var third = -1
    var fourth = -1
    for (y in 0 until high) {
        for (x in 0 until wide) {
            val seen = Color(getPixel(left + x, top + y))
            val far = maxOf(abs(seen.red - bg.red), abs(seen.green - bg.green), abs(seen.blue - bg.blue))
            if (far > 0.06f) {
                first = minOf(first, x)
                second = minOf(second, y)
                third = maxOf(third, x)
                fourth = maxOf(fourth, y)
            }
        }
    }
    if (third < 0) return null
    val one = (left + first).toFloat()
    val two = (top + second).toFloat()
    return Rect(one, two, (left + third + 1).toFloat(), (top + fourth + 1).toFloat())
}

/** Both colors are within [close] of each other, on every side. A line can lie between two pixels. */
internal fun assertColorNear(
    what: String,
    expected: Color,
    seen: Color,
    close: Float = 0.04f,
) {
    val far = maxOf(abs(expected.red - seen.red), abs(expected.green - seen.green), abs(expected.blue - seen.blue))
    assertTrue("$what: $expected, but $seen", far <= close)
}

/** The words of the row that has the keyboard, or the name of something else that has it. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.focusedRow(): String {
    val config = onNode(isFocused()).fetchSemanticsNode().config
    val said =
        config.getOrNull(SemanticsProperties.Text)?.joinToString()
            ?: config.getOrNull(SemanticsProperties.TestTag)
            ?: ""
    assertTrue("something without a name has the keyboard", said.isNotEmpty())
    return said
}

/** Presses one key, on whatever has the keyboard. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.pressInTree(key: Key) {
    onAllNodes(isRoot()).onFirst().performKeyInput { pressKey(key) }
    waitForIdle()
}

/** Goes with the keyboard to a row of the tree: in by Tab, home, and then down to it. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.goToRow(name: String) {
    onNodeWithTag("before").requestFocus()
    pressInTree(Key.Tab)
    pressInTree(Key.MoveHome)
    repeat(12) { if (focusedRow() != name) pressInTree(Key.DirectionDown) }
    assertEquals(name, focusedRow())
}
