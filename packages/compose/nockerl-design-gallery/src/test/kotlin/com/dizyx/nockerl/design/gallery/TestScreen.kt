package com.dizyx.nockerl.design.gallery

import android.content.ComponentName
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import androidx.activity.ComponentActivity
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.ui.Modifier
import androidx.compose.ui.MotionDurationScale
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.ViewRootForTest
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.isRoot
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.toSize
import androidx.core.graphics.Insets
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlColors
import com.dizyx.nockerl.design.tokens.NockerlTheme
import com.dizyx.nockerl.design.tokens.ThemeMode
import com.github.takahirom.roborazzi.ExperimentalRoborazziApi
import com.github.takahirom.roborazzi.RoborazziOptions
import com.github.takahirom.roborazzi.RoborazziTaskType
import com.github.takahirom.roborazzi.captureRoboImage
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import java.io.File

/** `runComposeUiTest` shows its content in a plain activity, which this module's manifest does not declare. */
internal fun declareHostActivity() {
    val app = RuntimeEnvironment.getApplication()
    shadowOf(app.packageManager).addActivityIfNotPresent(ComponentName(app, ComponentActivity::class.java))
}

/**
 * What is on the screen right now. It never becomes a golden. Compose's own `captureToImage`
 * waits for a redraw that Robolectric does not report, so this goes through Roborazzi.
 */
@OptIn(ExperimentalTestApi::class, ExperimentalRoborazziApi::class)
internal fun ComposeUiTest.screenshot(): Bitmap {
    val file = File.createTempFile("screenshot", ".png")
    onRoot().captureRoboImage(file.path, roborazziOptions = RoborazziOptions(taskType = RoborazziTaskType.Record))
    return BitmapFactory.decodeFile(file.path).also { file.delete() }
}

/** Shows [content] on the ground of a chat, with [density] pixels for each dp. */
@OptIn(ExperimentalTestApi::class)
internal fun showInChat(
    mode: ThemeMode = ThemeMode.DARK,
    density: Float = 1f,
    fontScale: Float = 1f,
    content: @Composable () -> Unit,
    then: ComposeUiTest.(NockerlColors) -> Unit,
) = runComposeUiTest {
    lateinit var colors: NockerlColors
    setContent {
        NockerlTheme(mode = mode) {
            colors = LocalNockerlColors.current
            CompositionLocalProvider(LocalDensity provides Density(density, fontScale)) {
                Column(modifier = Modifier.fillMaxSize().background(colors.chatBg)) { content() }
            }
        }
    }
    waitForIdle()
    then(colors)
}

/** Where it is and how large, also when a part of it is outside of the screen. */
internal val SemanticsNode.place: Rect get() = Rect(positionInRoot, size.toSize())

/** How the text of a node is laid out: its lines, and whether all of it is there. */
internal val SemanticsNode.lines: TextLayoutResult
    get() {
        val results = mutableListOf<TextLayoutResult>()
        val ask = config.getOrNull(SemanticsActions.GetTextLayoutResult)
        ask?.action?.invoke(results)
        return results.single()
    }

/** Where the letters of a text are, without the empty space beside them. */
internal val SemanticsNode.letters: Rect
    get() = lines.run { getPathForRange(0, layoutInput.text.length).getBounds() }.translate(positionInRoot)

/** The texts that don't have enough room for their words. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.cutOff(): List<String> {
    val texts = onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsActions.GetTextLayoutResult), useUnmergedTree = true)
    val shown = texts.fetchSemanticsNodes().filter { it.layoutInfo.isPlaced }
    val tooLarge =
        shown.map { it.lines }.filter { lines ->
            lines.didOverflowHeight || (0 until lines.lineCount).maxOf { lines.getLineRight(it) } > lines.size.width
        }
    return tooLarge.map { it.layoutInput.text.text }
}

/** The system setting for animations, the way Compose passes it on. It is 0 when somebody turned them off. */
internal class AnimationScale(
    now: Float,
) : MotionDurationScale {
    override var scaleFactor by mutableFloatStateOf(now)

    fun change(to: Float) = Snapshot.withMutableSnapshot { scaleFactor = to }
}

internal fun Bitmap.colors(area: Rect = Rect(0f, 0f, width.toFloat(), height.toFloat())): List<Int> {
    val (left, top) = area.left.toInt() to area.top.toInt()
    val (wide, high) = area.width.toInt() to area.height.toInt()
    return IntArray(wide * high).also { getPixels(it, 0, wide, left, top, wide, high) }.asList()
}

/** Between the ground in [area] and its ink. */
internal fun Bitmap.contrastIn(area: Rect): Float = groundAndInk(area).let { (ground, ink) -> contrast(ground, ink) }

/** The color that fills most of [area], and the one that stands out most from it. */
internal fun Bitmap.groundAndInk(area: Rect): Pair<Color, Color> {
    val seen = colors(area).groupingBy { it }.eachCount()
    val ground = Color(seen.maxBy { it.value }.key)
    return ground to seen.keys.map { Color(it) }.maxBy { contrast(it, ground) }
}

internal fun contrast(
    one: Color,
    other: Color,
): Float {
    val (dark, light) = listOf(one.luminance(), other.luminance()).sorted()
    return (light + 0.05f) / (dark + 0.05f)
}

/** The keyboard of the phone, so many pixels high. An app hears of it in the same way while it comes and goes. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.keyboard(high: Int) {
    val app = (onAllNodes(isRoot())[0].fetchSemanticsNode().root as ViewRootForTest).view
    val insets = WindowInsetsCompat.Builder().setInsets(WindowInsetsCompat.Type.ime(), Insets.of(0, 0, 0, high)).build()
    runOnIdle { ViewCompat.dispatchApplyWindowInsets(app, insets) }
    waitForIdle()
}
