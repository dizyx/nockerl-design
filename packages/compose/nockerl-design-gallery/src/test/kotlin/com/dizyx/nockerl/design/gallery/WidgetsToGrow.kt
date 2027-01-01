package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.isHeading
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlWidget
import com.dizyx.nockerl.design.components.NockerlWidgetBody
import com.dizyx.nockerl.design.components.NockerlWidgetGrid
import com.dizyx.nockerl.design.components.NockerlWidgetGridItem
import com.dizyx.nockerl.design.components.NockerlWidgetLargeBody
import com.dizyx.nockerl.design.components.NockerlWidgetRow
import com.dizyx.nockerl.design.components.NockerlWidgetState.FAILED
import com.dizyx.nockerl.design.components.nockerlWidgetBody
import com.dizyx.nockerl.design.components.nockerlWidgetLargeBody
import org.junit.Assert.assertTrue
import kotlin.math.abs
import kotlin.math.max

// What the tests of a widget that grows share: the bodies that go into the cards, three cards, the page
// around them, and the few things that both test files look for.

/** A card with one row. */
internal val smallRows = nockerlWidgetBody("""{"kind":"rows","rows":[{"id":"shop","name":"Shop"}]}""")

/** The same card large: the row says what happened, and a second section stands below it. */
internal val largeRows =
    nockerlWidgetLargeBody(
        """[
            {"kind":"rows","rows":[{"id":"shop","name":"Shop","says":"Since noon"}]},
            {"kind":"words","title":"What it means","text":"Nobody could buy anything."}
        ]""",
    )

/** A table with more numbers than a small card has room for. */
internal val serversSmall =
    nockerlWidgetBody(
        """{"kind":"table","columns":[{"sign":"cpu","label":"Load"},{"label":"Traffic"}],
            "rows":[{"id":"web","name":"website","values":["41 %","18 GB"]},
                    {"id":"shop","name":"shop","values":["12 %","6 GB"]},
                    {"id":"mail","name":"mail","values":["3 %","1 GB"]}]}""",
    )

/** The same table large, with its memory column and a backup list below it. */
internal val serversLarge =
    nockerlWidgetLargeBody(
        """[
            {"kind":"table","columns":[{"sign":"cpu","label":"Load"},{"label":"Memory"},{"label":"Traffic"}],
             "rows":[{"id":"web","name":"website","says":"8 cores, 16 GB","values":["41 %","63 %","18 GB"]},
                     {"id":"shop","name":"shop","says":"4 cores, 8 GB","values":["12 %","44 %","6 GB"]},
                     {"id":"mail","name":"mail","says":"2 cores, 4 GB","values":["3 %","29 %","1 GB"]}]},
            {"kind":"table","title":"Backups",
             "rows":[{"id":"b1","name":"Website","values":["5:12 AM","2.7 GB"]},
                     {"id":"b2","name":"Shop","values":["5:14 AM","17 GB"]},
                     {"id":"b3","name":"Mail","values":["5:15 AM","40 MB"]}]}
        ]""",
    )

/** The marks graph on its own. */
internal val errorsSmall = nockerlWidgetBody(WidgetSent.MARKS)

/** The same graph large, with what each of its marks was. */
internal val errorsLarge =
    nockerlWidgetLargeBody(
        """[
            ${WidgetSent.MARKS},
            {"kind":"rows","rows":[
                {"id":"c","sign":"project:shop","name":"The answer took longer than 30 seconds","says":"Website","end":"7:54 PM"},
                {"id":"b","name":"A page has not been found","says":"Mail","end":"1:55 PM"},
                {"id":"a","name":"The connection was lost","says":"Shop","end":"5:10 AM"}
            ]}
        ]""",
    )

/** Eighteen rows, more than a large card has room for, so its list has to scroll. */
internal val manyKeys =
    NockerlWidgetBody.Rows(
        List(18) { i -> NockerlWidgetRow("k$i", "Key ${i + 1}", end = "${2 + i} min") },
    )

/** A failed card with its graph, one of the ones that a tap makes large. */
@Composable
internal fun ErrorsCard(modifier: Modifier) {
    NockerlWidget(
        "Errors",
        modifier,
        "3",
        "today",
        state = FAILED,
        body = errorsSmall,
        largeBody = errorsLarge,
        sign = ::widgetSign,
    )
}

/** A table card, one of the ones that a tap makes large. */
@Composable
internal fun ServersCard(modifier: Modifier) {
    NockerlWidget(
        "Servers",
        modifier,
        body = serversSmall,
        largeBody = serversLarge,
        sign = ::widgetSign,
    )
}

/** A card whose list is longer than the card, one of the ones that a tap makes large. */
@Composable
internal fun KeysCard(modifier: Modifier) {
    NockerlWidget(
        "Keys",
        modifier,
        "18",
        body = manyKeys,
        largeBody = listOf(NockerlWidgetLargeBody(manyKeys)),
    )
}

/**
 * The page that the tests put their cards on: one column [wide] dp wide that scrolls, with the grid in it.
 * [high] is the room the page has, and without it the page is as high as the cards that it holds. [large] are
 * the ids that are large already, and [onLarge] hears of every change, the way an app would. [card] draws the
 * card of an id, and gets the tag that finds it again.
 */
@Composable
internal fun GrowingPage(
    widgets: List<NockerlWidgetGridItem>,
    wide: Int = 412,
    high: Int? = null,
    large: Collection<String>? = null,
    scroll: ScrollState? = null,
    onLarge: ((List<String>) -> Unit)? = null,
    card: @Composable (id: String, modifier: Modifier) -> Unit,
) {
    val room = if (high == null) Modifier.width(wide.dp) else Modifier.width(wide.dp).height(high.dp)
    Column(room.verticalScroll(scroll ?: rememberScrollState())) {
        NockerlWidgetGrid(widgets = widgets, large = large, onLarge = onLarge) { id, _ ->
            card(id, Modifier.testTag(id))
        }
    }
}

/** The head of the card with this title or tag. What a screen reader hears of it says how it is doing. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.headOf(title: String) =
    onNode(isHeading() and hasContentDescription(title, substring = true))

/** Fails when a side of the card moves more than [maxStep] px from one picture to the next, which reads as a jump. */
internal fun assertNoFrameJump(
    frames: List<Rect>,
    maxStep: Float,
) {
    for (i in 1 until frames.size) {
        val prev = frames[i - 1]
        val cur = frames[i]
        for ((side, delta) in listOf(
            "left" to abs(cur.left - prev.left),
            "top" to abs(cur.top - prev.top),
            "right" to abs(cur.right - prev.right),
            "bottom" to abs(cur.bottom - prev.bottom),
        )) {
            assertTrue("frame $i $side jumped by $delta ($prev -> $cur)", delta <= maxStep)
        }
    }
}

/** A color as a picture keeps it: one number from 0 to 255 for each of red, green and blue. */
internal class Rgb(
    val red: Int,
    val green: Int,
    val blue: Int,
) {
    constructor(color: Color) : this((color.red * 255).toInt(), (color.green * 255).toInt(), (color.blue * 255).toInt())

    constructor(point: Int) : this((point shr 16) and 0xFF, (point shr 8) and 0xFF, point and 0xFF)
}

/** How far a point stands from the ground on the channel that differs most, going either way. */
internal fun Rgb.farFrom(ground: Rgb): Int =
    max(abs(red - ground.red), max(abs(green - ground.green), abs(blue - ground.blue)))

/** How much brighter a point is than the ground on its brightest channel. A darker channel counts for nothing. */
internal fun Rgb.brighterThan(ground: Rgb): Int = max(red - ground.red, max(green - ground.green, blue - ground.blue))

/**
 * The strongest difference to [ground] that [of] finds among the points of [box] in this picture. [of] gets
 * one point and the ground as [Rgb] and says how far that point stands. A value that comes out below zero
 * counts as zero. [box] is cut at the edges of the picture.
 */
internal fun Bitmap.strongestIn(
    box: Rect,
    ground: Color,
    of: (dot: Rgb, ground: Rgb) -> Int,
): Int {
    val onGround = Rgb(ground)
    var best = 0
    for (y in box.top.toInt().coerceAtLeast(0) until box.bottom.toInt().coerceAtMost(height)) {
        for (x in box.left.toInt().coerceAtLeast(0) until box.right.toInt().coerceAtMost(width)) {
            val d = of(Rgb(getPixel(x, y)), onGround)
            if (d > best) best = d
        }
    }
    return best
}
