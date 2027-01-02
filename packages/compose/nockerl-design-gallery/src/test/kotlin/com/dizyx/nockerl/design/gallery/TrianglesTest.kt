package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlFacetedBackground
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.LocalNockerlOnTriangles
import com.dizyx.nockerl.design.tokens.NockerlCard
import com.dizyx.nockerl.design.tokens.NockerlTheme
import com.dizyx.nockerl.design.tokens.ThemeMode
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** What stands right on the triangles is solid there, and nowhere else. And its words can be read on each ground. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-xxhdpi")
class TrianglesTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `nothing of the ground can be seen behind the words of a label, a button or a field`() {
        for (mode in MODES) {
            val (red, blue) = listOf(Color.Red, Color.Blue).map { grounds(mode, it, isOnTriangles = true) }
            val seen = red.filter { (words, ground) -> ground != blue[words] }.keys
            assertEquals("$mode", RIGHT_ON_THE_GROUND, seen)
        }
    }

    @Test
    fun `on a flat page the ground is seen through them as ever, apart from what has always been solid`() {
        for (mode in MODES) {
            val (red, blue) = listOf(Color.Red, Color.Blue).map { grounds(mode, it, isOnTriangles = false) }
            val seen = red.filter { (words, ground) -> ground != blue[words] }.keys
            assertTrue("$mode: $seen", seen.containsAll(listOf("24", "2 new", "1 failed", "New document", "Import")))
        }
    }

    @Test
    fun `in a card that lies on the triangles every part looks as in any other card`() {
        for (mode in MODES) {
            val (there, elsewhere) =
                listOf(true, false).map { isOnTriangles ->
                    var card = emptyList<Int>()
                    shown(mode, isOnTriangles, { NockerlCard(Modifier.fillMaxWidth()) { InColumn() } }) { picture ->
                        val words = words().map { it.place }
                        val (left, right) = words.minOf { it.left } to words.maxOf { it.right }
                        card =
                            picture.colors(words.first().copy(left = left, right = right, bottom = words.last().bottom))
                    }
                    card
                }
            assertTrue("$mode", there.size > 100_000 && there == elsewhere)
        }
    }

    @Test
    fun `all words can be read on the triangles, on a card and on a flat page`() {
        val tooWeak = mutableSetOf<String>()
        for (mode in MODES) {
            for (ground in listOf("triangles", "card", "flat page")) {
                val content = @Composable { if (ground == "card") NockerlCard { InColumn() } else InColumn() }
                shown(mode, isOnTriangles = ground == "triangles", content) { picture ->
                    // What is turned off does not have to reach a contrast.
                    for (one in words().filter { it.says !in TURNED_OFF }) {
                        val contrast = picture.contrastIn(one.itsWords())
                        if (contrast < 4.5f) tooWeak += "$mode, $ground, ${one.says}: %.1f".format(contrast)
                    }
                }
            }
        }
        assertEquals(KNOWN, tooWeak)
    }

    @Composable
    private fun InColumn() =
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) { PartsOnTriangles() }

    private fun shown(
        mode: ThemeMode,
        isOnTriangles: Boolean,
        content: @Composable () -> Unit,
        then: ComposeUiTest.(Bitmap) -> Unit,
    ) = runComposeUiTest {
        setContent {
            NockerlTheme(mode = mode) {
                if (isOnTriangles) {
                    NockerlFacetedBackground(Modifier.fillMaxSize(), animate = false) { content() }
                } else {
                    Column(Modifier.fillMaxSize().background(LocalNockerlColors.current.canvas)) { content() }
                }
            }
        }
        waitForIdle()
        then(screenshot())
    }

    /** What stands behind each of the words, and between their letters, when the page has the color [ground]. */
    private fun grounds(
        mode: ThemeMode,
        ground: Color,
        isOnTriangles: Boolean,
    ): Map<String, List<Int>> {
        val found = mutableMapOf<String, List<Int>>()
        runComposeUiTest {
            setContent {
                NockerlTheme(mode = mode) {
                    Column(Modifier.fillMaxSize().background(ground)) {
                        CompositionLocalProvider(LocalNockerlOnTriangles provides isOnTriangles) { InColumn() }
                    }
                }
            }
            waitForIdle()
            val picture = screenshot()
            for (one in words()) found[one.says] = picture.colors(one.itsWords())
        }
        return found
    }

    private fun ComposeUiTest.words(): List<SemanticsNode> =
        onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsActions.GetTextLayoutResult), useUnmergedTree = true)
            .fetchSemanticsNodes()
            .filter { it.says.isNotEmpty() }

    /** Where the words are. A field begins with its name, and the words in it are 16 further to the right and 24 below that. */
    private fun SemanticsNode.itsWords(): Rect {
        val isField = config.contains(SemanticsProperties.EditableText)
        return if (isField) letters.translate(16f * DENSITY, 24f * DENSITY) else letters
    }

    private val SemanticsNode.says: String get() = lines.layoutInput.text.text

    private companion object {
        const val DENSITY = 3
        val MODES = listOf(ThemeMode.DARK, ThemeMode.LIGHT)

        /** These have no ground. The name of a field lies on its edge, so the upper half of it stands on the page. */
        val RIGHT_ON_THE_GROUND = setOf("Close", "Another document has this name", "Name", "Turned off", "Project")

        val TURNED_OFF = setOf("Nobody can write here", "Turned off", "Not yet", "Not now", "Nor this")

        /** As on the web: the red words of a field with a mistake, right on the ground. It has nearly the same gray everywhere. */
        val KNOWN =
            setOf(
                "LIGHT, triangles, Name: 3.5",
                "LIGHT, triangles, Another document has this name: 3.5",
                "LIGHT, flat page, New document: 4.5",
            )
    }
}
