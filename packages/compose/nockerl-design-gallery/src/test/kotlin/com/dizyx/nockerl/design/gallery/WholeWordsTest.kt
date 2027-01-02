package com.dizyx.nockerl.design.gallery

import android.provider.Settings
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.text.TextMeasurer
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import com.airbnb.android.showkase.models.Showkase
import com.airbnb.android.showkase.models.ShowkaseBrowserComponent
import com.dizyx.nockerl.design.tokens.NockerlTheme
import com.dizyx.nockerl.design.tokens.ThemeMode
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import kotlin.math.abs

/**
 * A word stays whole. Every line of every text of the gallery may end only where a word ends: at a space, at a
 * line break of its own, behind a hyphen or a slash. Where it ends between two letters or digits, the word is
 * broken.
 *
 * A broken word is allowed only where the layout has no other way to show its letters:
 *
 *  - the word is wider than the room that a whole line of its text has, so that it fits nowhere: code, a path, an
 *    address, a made up word longer than a line. The word is measured in the letters of its own text, with the
 *    styles that stand inside it.
 *  - and the text is no label of something that can be tapped. A label is one line: it shows its word whole, or
 *    it ends with three dots. It is never broken, whatever room it has.
 *
 * Every scene of the gallery is drawn in the windows that somebody really looks at, and each text in it is asked
 * where its lines end.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w1400dp-h1900dp-mdpi")
class WholeWordsTest {
    /** An endless animation would keep a scene from ever being ready. */
    @Before
    fun host() {
        declareHostActivity()
        val settings = RuntimeEnvironment.getApplication().contentResolver
        Settings.Global.putFloat(settings, Settings.Global.ANIMATOR_DURATION_SCALE, 0f)
    }

    @Test
    fun `the probe finds a broken word and no whole one`() {
        val broken = find { Box(Modifier.width(40.dp).clickable {}) { Text("Disabled") } }
        assertTrue("$broken", broken.found.any { it.word == "Disabled" })

        // A word that is wider than its line may break, as long as nothing that can be tapped shows it.
        val wide = find { Box(Modifier.width(40.dp)) { Text("Disabled") } }
        assertTrue("$wide", wide.found.none { it.word == "Disabled" })

        val whole =
            find {
                Column {
                    Text("one two", Modifier.width(40.dp))
                    Text("abc-def", Modifier.width(40.dp))
                    Text("abc/def", Modifier.width(40.dp))
                    Text("first\nsecond", Modifier.width(120.dp))
                }
            }
        assertEquals("", whole.found.joinToString("\n"))
        for (end in listOf(
            LineEnd.AT_A_SPACE,
            LineEnd.AT_A_LINE_BREAK,
            LineEnd.BEHIND_A_HYPHEN,
            LineEnd.BEHIND_A_SLASH,
        )) {
            assertTrue("no line ends ${end.what}: ${whole.endings}", end in whole.endings)
        }
    }

    @Test
    fun `every word of every scene stays whole`() {
        val wrong = mutableListOf<String>()
        val all = Showkase.getMetadata().componentList.flatMap { scene -> windowsOf(scene).map { it to scene } }
        for ((window, group) in all.groupBy({ it.first }, { it.second })) {
            runComposeUiTest { read(window, group, wrong) }
        }
        assertTrue("\n" + wrong.joinToString("\n"), wrong.isEmpty())
    }

    /** Draws every scene of [group] in [window], and writes what breaks a word into [wrong]. */
    private fun ComposeUiTest.read(
        window: GalleryWindow,
        group: List<ShowkaseBrowserComponent>,
        wrong: MutableList<String>,
    ) {
        var showing by mutableStateOf<ShowkaseBrowserComponent?>(null)
        setContent {
            NockerlTheme(mode = ThemeMode.DARK) {
                CompositionLocalProvider(LocalDensity provides Density(1f, window.fontScale)) {
                    val scene = showing
                    Box(Modifier.size(window.wide.dp, heightOf(window, scene).dp)) {
                        if (scene != null) key(scene.componentKey) { scene.component() }
                    }
                }
            }
        }
        for (scene in group) {
            showing = scene
            waitForIdle()
            for (one in brokenWords()) wrong += "${scene.componentName} · $window: $one"
        }
    }

    /** A small scene of its own, 400 dp wide and 700 dp high, with one pixel for each dp. */
    private fun find(content: @Composable () -> Unit): ProbeResult {
        var result = ProbeResult(emptyList(), emptyList())
        runComposeUiTest {
            setContent {
                NockerlTheme(mode = ThemeMode.DARK) {
                    CompositionLocalProvider(LocalDensity provides Density(1f, 1f)) {
                        Box(Modifier.size(400.dp, 700.dp)) { content() }
                    }
                }
            }
            waitForIdle()
            result = ProbeResult(brokenWords(), endingsOf())
        }
        return result
    }
}

/**
 * One word that a line ends in the middle of, where the text has no reason for it.
 *
 * @property head the letters of the word up to the end of its line.
 * @property tail the letters of the word that stand behind them.
 * @property word the whole word.
 * @property of the first 40 letters of the whole text, in one line.
 */
private class BrokenWord(
    val head: String,
    val tail: String,
    val word: String,
    val of: String,
) {
    override fun toString(): String = "\"$head\" \"$tail\" in \"$of\""
}

/** What the probe saw in a small scene of its own: what breaks a word, and how the lines of its texts end. */
private class ProbeResult(
    val found: List<BrokenWord>,
    val endings: List<LineEnd>,
)

/** How a line of a text ends. All of them end a word, but the last. */
private enum class LineEnd(
    val what: String,
) {
    /** At a space behind the last word of the line. */
    AT_A_SPACE("at a space"),

    /** At a line break that the text has of its own. */
    AT_A_LINE_BREAK("at a line break of its own"),

    /** Behind a hyphen or a slash. */
    BEHIND_A_HYPHEN("behind a hyphen"),

    /** Behind a slash. */
    BEHIND_A_SLASH("behind a slash"),

    /** Beside a sign that is no letter and no digit. */
    BESIDE_A_SIGN("beside a sign"),

    /** At the end of the text. */
    AT_THE_END("at the end of the text"),

    /** Between two letters or digits, where a word is broken. */
    IN_A_WORD("inside a word"),
}

/** A window that somebody really looks at, and how large its letters are. */
private class GalleryWindow(
    val wide: Int,
    val high: Int,
    val fontScale: Float = 1f,
) {
    override fun toString(): String = "$wide x $high" + if (fontScale == 1f) "" else " with letters of $fontScale"
}

/** The windows that almost every scene of the gallery is shown in. */
private val WHOLE_WORD_WINDOWS =
    listOf(
        GalleryWindow(443, 970),
        GalleryWindow(443, 970, fontScale = 1.3f),
        GalleryWindow(852, 883),
        GalleryWindow(1280, 800),
    )

/** The windows of a scene: all of them, or only one when the scene asks for a width of its own. */
private fun windowsOf(scene: ShowkaseBrowserComponent): List<GalleryWindow> {
    val wide = scene.widthDp ?: return WHOLE_WORD_WINDOWS
    return listOf(GalleryWindow(wide, WHOLE_WORD_WINDOWS.minBy { abs(it.wide - wide) }.high))
}

/** How high a scene stands: as high as it asks for, and otherwise as high as its window. */
private fun heightOf(
    window: GalleryWindow,
    scene: ShowkaseBrowserComponent?,
): Int = maxOf(window.high, scene?.heightDp ?: 0)

/** One text on the screen, with what it says and where it stands. */
private class ShownText(
    val layout: TextLayoutResult,
    /** Whether this text is the label of something that can be tapped. */
    val isLabel: Boolean,
) {
    val words: String = layout.layoutInput.text.text
}

/** Every text on the screen. */
@OptIn(ExperimentalTestApi::class)
private fun ComposeUiTest.shownTexts(): List<ShownText> {
    val ask = SemanticsMatcher.keyIsDefined(SemanticsActions.GetTextLayoutResult)
    return onAllNodes(ask, useUnmergedTree = true)
        .fetchSemanticsNodes()
        .filter { it.layoutInfo.isPlaced }
        .mapNotNull { node ->
            val results = mutableListOf<TextLayoutResult>()
            node.config
                .getOrNull(SemanticsActions.GetTextLayoutResult)
                ?.action
                ?.invoke(results)
            val layout = results.firstOrNull() ?: return@mapNotNull null
            // A text without letters breaks no word.
            if (layout.lineCount == 0 ||
                layout.layoutInput.text.text
                    .isBlank()
            ) {
                return@mapNotNull null
            }
            ShownText(layout, node.isInSomethingTappable())
        }
}

/** Every word that a line of a text on the screen ends in the middle of. */
@OptIn(ExperimentalTestApi::class)
private fun ComposeUiTest.brokenWords(): List<BrokenWord> = shownTexts().flatMap { brokenWordsOf(it) }

/** How the lines of every text on the screen end. */
@OptIn(ExperimentalTestApi::class)
private fun ComposeUiTest.endingsOf(): List<LineEnd> =
    shownTexts().flatMap { shown ->
        (0 until shown.layout.lineCount).map { line ->
            lineEndOf(shown.layout.layoutInput.text, shown.layout.getLineEnd(line, visibleEnd = true))
        }
    }

/**
 * How a line of [words] ends that reaches to [end], where it lies between the letters of the text.
 *
 * A line ends a word at a space, at a line break that the text has of its own, and behind a hyphen or a slash.
 * Where it ends between two letters or digits, the word is broken.
 */
private fun lineEndOf(
    words: AnnotatedString,
    end: Int,
): LineEnd =
    when {
        end >= words.length -> LineEnd.AT_THE_END
        words[end - 1] == '\n' || words[end - 1] == '\r' || words[end] == '\n' -> LineEnd.AT_A_LINE_BREAK
        words[end] == ' ' -> LineEnd.AT_A_SPACE
        words[end - 1] == '-' -> LineEnd.BEHIND_A_HYPHEN
        words[end - 1] == '/' -> LineEnd.BEHIND_A_SLASH
        !words[end - 1].isLetterOrDigit() || !words[end].isLetterOrDigit() -> LineEnd.BESIDE_A_SIGN
        else -> LineEnd.IN_A_WORD
    }

/** Whether this node or something above it can be tapped. Then the text it shows is the label of a control. */
private fun SemanticsNode.isInSomethingTappable(): Boolean {
    var at: SemanticsNode? = this
    while (at != null) {
        if (at.config.contains(SemanticsActions.OnClick)) return true
        at = at.parent
    }
    return false
}

/**
 * Every word that this text breaks in the middle, where the layout has no reason for it.
 *
 * A line may end at a space, at a line break of its own, behind a hyphen or a slash. Where it ends between two
 * letters or digits, the word is broken, and that is allowed only when the word is wider than the room of a whole
 * line and the text is no label of something that can be tapped.
 */
private fun brokenWordsOf(shown: ShownText): List<BrokenWord> {
    val layout = shown.layout
    if (layout.lineCount < 2) return emptyList()
    val words = layout.layoutInput.text
    val found = mutableListOf<BrokenWord>()
    for (line in 0 until layout.lineCount - 1) {
        val end = layout.getLineEnd(line, visibleEnd = true)
        if (end <= 0 || end >= words.length) continue
        if (lineEndOf(words, end) != LineEnd.IN_A_WORD) continue
        val (start, stop) = wordAround(words, end)
        // A label never breaks its word. Any other text may break one that fits in no line.
        if (!shown.isLabel && !fitsInALine(layout, words, start, stop)) continue
        found +=
            BrokenWord(
                head = words.substring(start, end),
                tail = words.substring(end, stop),
                word = words.substring(start, stop),
                of = shown.words.replace('\n', ' ').take(40),
            )
    }
    return found
}

/** Where the word that [end] stands in begins and ends: the letters up to the space before and behind it. */
private fun wordAround(
    words: AnnotatedString,
    end: Int,
): Pair<Int, Int> {
    var start = end
    while (start > 0 && !words[start - 1].isWhitespace()) start--
    var stop = end
    while (stop < words.length && !words[stop].isWhitespace()) stop++
    return start to stop
}

/**
 * Whether the word at [start] until [stop] fits in the room that a whole line of this text has.
 *
 * It is measured in the letters of the text itself, with the styles inside it, on one line and in no box, so that
 * it is as wide as it would be at the start of a line.
 */
private fun fitsInALine(
    layout: TextLayoutResult,
    words: AnnotatedString,
    start: Int,
    stop: Int,
): Boolean {
    val measurer =
        TextMeasurer(
            layout.layoutInput.fontFamilyResolver,
            layout.layoutInput.density,
            layout.layoutInput.layoutDirection,
        )
    val word = words.subSequence(start, stop)
    return measurer.measure(word, layout.layoutInput.style, softWrap = false, maxLines = 1).size.width <= layout.room
}

/** The room that a whole line of this text has, in pixels. */
private val TextLayoutResult.room: Int
    get() =
        if (layoutInput.constraints.hasBoundedWidth) {
            layoutInput.constraints.maxWidth
        } else {
            size.width
        }
