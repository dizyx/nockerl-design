package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.Density
import com.airbnb.android.showkase.annotation.ShowkaseComposable
import com.dizyx.nockerl.design.components.NockerlWidget
import com.dizyx.nockerl.design.components.NockerlWidgetSign
import com.dizyx.nockerl.design.components.NockerlWidgetSign.Letters
import com.dizyx.nockerl.design.components.NockerlWidgetState.FAILED
import com.dizyx.nockerl.design.components.NockerlWidgetState.WAITS
import com.dizyx.nockerl.design.components.nockerlWidgetBody
import com.dizyx.nockerl.design.tokens.LocalNockerlColors

/**
 * Gallery entries for **the card of a page**: a [NockerlWidget] with everything that a server can say in it, while it loads,
 * and when it has failed.
 */

/** What the app makes out of a word. */
internal fun widgetSign(word: String): NockerlWidgetSign? =
    when (word) {
        "project:design" -> WidgetSigns.design
        "project:shop" -> Letters("Sh")
        "project:website" -> Letters("We")
        "project:mail" -> Letters("Ma")
        "cpu" -> WidgetSigns.load
        else -> null
    }

/** A made-up picture: a page with a head, and a graph or a text below it. */
@Composable
internal fun WidgetPhoto(src: String) {
    val ink = LocalNockerlColors.current.onCardMuted
    Canvas(Modifier.fillMaxSize()) {
        val one = size.width / 160
        drawRect(ink, alpha = .06f)
        val head = Size((if (src == "a") 44 else 64) * one, 7 * one)
        drawRoundRect(ink, Offset(12 * one, 10 * one), head, CornerRadius(3 * one), alpha = .6f)
        if (src == "a") {
            val peaks = listOf(12 to 60, 34 to 28, 56 to 60, 78 to 34, 100 to 60, 122 to 22, 148 to 60)
            val path = Path()
            for ((x, y) in peaks) if (x == 12) path.moveTo(x * one, y * one) else path.lineTo(x * one, y * one)
            drawPath(path, ink, alpha = .35f)
        } else {
            for ((y, wide) in listOf(28 to 136, 44 to 110, 60 to 124)) {
                drawRect(ink, Offset(12 * one, y * one), Size(wide * one, 10 * one), alpha = .35f)
            }
        }
    }
}

/** What a server has sent. */
internal object WidgetSent {
    private val days =
        listOf(31, 44, 28, 62, 57, 12, 8, 39, 71, 66, 48, 83, 21, 52)
            .mapIndexed { i, many ->
                """{"id": "$i", "label": "Dec ${i + 2}", "value": $many, "said": "${many / 10.0} GB"}"""
            }

    const val MARKS =
        """{"kind": "marks", "from": "12 AM", "to": "Now", "marks": [
            {"id": "a", "at": 0.22, "label": "5:10 AM, shop"},
            {"id": "b", "at": 0.58, "label": "1:55 PM, mail"},
            {"id": "c", "at": 0.83, "label": "7:54 PM, website"}]}"""
    const val NO_MARK = """{"kind": "marks", "from": "12 AM", "to": "Now"}"""
    const val WEEK =
        """{"kind": "peaks", "peaks": [
            {"id": "thu", "label": "Thu", "value": 14}, {"id": "fri", "label": "Fri", "value": 22},
            {"id": "sat", "label": "Sat", "value": 9}, {"id": "sun", "label": "Sun", "value": 17},
            {"id": "mon", "label": "Mon", "value": 31}, {"id": "tue", "label": "Tue", "value": 26},
            {"id": "wed", "label": "Wed", "value": 23, "tone": "runs"}]}"""
    val DAYS = """{"kind": "peaks", "peaks": $days}"""
    const val WORKS =
        """{"kind": "rows", "lines": 2, "rows": [
            {"id": "a", "sign": "project:design", "name": "Two small graphs", "state": "runs"},
            {"id": "b", "sign": "project:shop", "state": "runs",
             "name": "One look for the cards of all things that are on sale"},
            {"id": "c", "sign": "nobody knows it", "name": "Its sign is a word that nobody knows", "state": "done"}]}"""
    const val WAITING =
        """{"kind": "rows", "rows": [
            {"id": "a", "sign": "project:shop", "name": "Send the letter", "says": "Shop"},
            {"id": "b", "name": "Choose a picture", "says": "Website", "state": "waits"}]}"""
    const val LOG =
        """{"kind": "log", "more": 40, "lines": [
            {"id": "a", "of": "shop", "at": "9:41 PM", "text": "The order of a book went out, and the letter with it."},
            {"id": "b", "of": "mail", "at": "9:38 PM", "state": "failed",
             "text": "Could not reach the server of the letter. Next try in 5 minutes."},
            {"id": "c", "of": "website", "at": "9:36 PM", "text": "Build 214 is live."},
            {"id": "d", "of": "website", "at": "9:31 PM", "text": "Build 214 begins.", "state": "waits"},
            {"id": "e", "of": "a service with a very long name", "at": "9:30 PM",
             "text": "Internationalizationsandwhateverelsestandsinonewordwithoutanyspaceinit"}]}"""
    const val LEFT =
        """{"kind": "bars", "max": 100, "bars": [
            {"id": "a", "label": "Website", "value": 61, "said": "61 %"},
            {"id": "b", "label": "Photos", "value": 88, "said": "88 %"},
            {"id": "c", "label": "Mail", "value": 7, "said": "7 %", "tone": "waits"}]}"""
    const val SERVERS =
        """{"kind": "table", "columns": [{"sign": "cpu", "label": "Load"}, {"sign": "nobody knows it", "label": "Mail"}],
            "rows": [{"id": "a", "name": "website", "values": ["41 %", 18]},
                     {"id": "b", "name": "shop", "values": ["62 %", {"text": "7", "state": "failed"}]}]}"""
    const val LOAD =
        """{"kind": "table", "columns": [{"sign": "cpu", "label": "Load"}, {"label": "Mail"}],
            "rows": [{"id": "a", "name": "website", "values": ["41 %", "118"]},
                     {"id": "b", "name": "shop", "values": ["100 %", "7"]}]}"""
    private val hours =
        listOf("Shop", "Mail", "Website", "Photos", "Search", "Backup").mapIndexed { i, name ->
            val state = if (i == 1) "runs" else "done"
            """{"id": "$name", "name": "$name", "state": "$state", "end": "${i + 2} hours"}"""
        }
    val SERVICES = """{"kind": "rows", "rows": $hours}"""
    const val PICTURES =
        """{"kind": "pictures", "pictures": [
            {"id": "a", "src": "a", "of": "Website", "at": "8:06 PM"},
            {"id": "b", "src": "b", "of": "A shop with a long name", "at": "7:54 PM"},
            {"id": "c", "src": "a", "of": "Shop", "at": "7:41 PM"}]}"""
    const val ERROR =
        """{"kind": "words", "by": "mail, 9:38 PM", "state": "failed",
            "text": "The letter to the reader could not be sent, because its address is not known any more."}"""
    const val NEWER = """{"kind": "something new", "rows": 4}"""
}

/** One of them, at its place on the page. */
@Composable
private fun Sent(
    x: Int,
    y: Int,
    title: String,
    json: String,
    value: String? = null,
    says: String? = null,
    high: Int = 1,
) = NockerlWidget(
    title = title,
    modifier = Modifier.squares(x, y, high = high),
    value = value,
    says = says,
    state = if (title == "Errors") FAILED else null,
    body = nockerlWidgetBody(json),
    sign = ::widgetSign,
    picture = { WidgetPhoto(it) },
)

@ShowkaseComposable(name = "Widget cards", group = GROUP, widthDp = FOUR_CARDS, heightDp = 880)
@Preview(widthDp = FOUR_CARDS, heightDp = 880)
@Composable
fun GalleryWidgetCards() =
    WidgetCards {
        Sent(0, 0, "Errors", WidgetSent.MARKS, "3", "today")
        Sent(1, 0, "Working now", WidgetSent.WORKS, "4", "sessions", high = 2)
        Sent(2, 0, "Log", WidgetSent.LOG, high = 2)
        NockerlWidget(
            title = "Waits for you",
            modifier = Modifier.squares(3, 0),
            value = "2",
            state = WAITS,
            body = nockerlWidgetBody(WidgetSent.WAITING),
            sign = ::widgetSign,
            onOpen = {},
        )
        Sent(0, 1, "Errors", WidgetSent.NO_MARK, "0", "today")
        Sent(3, 1, "Finished tasks", WidgetSent.WEEK, "142", "this week")
        NockerlWidget(
            title = "Traffic",
            modifier = Modifier.squares(0, 2),
            value = "12 GB",
            says = "in two weeks, and that is more than ever",
            about = "The last two weeks",
            body = nockerlWidgetBody(WidgetSent.DAYS),
        )
        Sent(1, 2, "What is left", WidgetSent.LEFT)
        NockerlWidget(
            title = "Servers",
            modifier = Modifier.squares(2, 2),
            about = "Asked every minute",
            body = nockerlWidgetBody(WidgetSent.SERVERS),
            sign = ::widgetSign,
        )
        Sent(3, 2, "New pictures", WidgetSent.PICTURES, high = 2)
        Sent(0, 3, "The newest error", WidgetSent.ERROR)
        Sent(1, 3, "A title that is longer than its card", WidgetSent.NEWER, "1,204,000,000", "visitors")
    }

@ShowkaseComposable(name = "Widget cards · Quiet", group = GROUP, widthDp = FOUR_CARDS, heightDp = 880)
@Preview(widthDp = FOUR_CARDS, heightDp = 880)
@Composable
fun GalleryWidgetCardsQuiet() {
    val week = nockerlWidgetBody(WidgetSent.WEEK)
    WidgetCards {
        NockerlWidget("Errors", Modifier.squares(0, 0), isLoading = true)
        NockerlWidget("Working now", Modifier.squares(1, 0, high = 2), isLoading = true)
        NockerlWidget("Messages", Modifier.squares(2, 0), hasFailed = true, onRetry = {})
        NockerlWidget("Log", Modifier.squares(3, 0, high = 2), hasFailed = true, onRetry = {})
        NockerlWidget("Loads, and has a number", Modifier.squares(0, 1), "23", "today", isLoading = true, body = week)
        NockerlWidget(
            title = "It is an old one",
            modifier = Modifier.squares(2, 1),
            value = "3",
            says = "today",
            about = "It stands there no longer",
            state = FAILED,
            body = nockerlWidgetBody(WidgetSent.MARKS),
            hasFailed = true,
            asOf = "6:40 PM",
        )
        NockerlWidget("Nobody knows how old", Modifier.squares(0, 2), "23", hasFailed = true, body = week)
        NockerlWidget("It tries again", Modifier.squares(1, 2), hasFailed = true, isLoading = true, onRetry = {})
        NockerlWidget("Nobody can try again", Modifier.squares(2, 2), hasFailed = true)
        NockerlWidget("Nothing in it", Modifier.squares(3, 2))
        NockerlWidget("Only a number", Modifier.squares(0, 3), "68 %", about = "The last 30 days", onOpen = {})
    }
}

@ShowkaseComposable(name = "Widget cards · Large font", group = GROUP, widthDp = FOUR_CARDS, heightDp = 450)
@Preview(widthDp = FOUR_CARDS, heightDp = 450)
@Composable
fun GalleryWidgetCardsLargeFont() =
    CompositionLocalProvider(LocalDensity provides Density(LocalDensity.current.density, fontScale = 1.5f)) {
        WidgetCards {
            Sent(0, 0, "Errors", WidgetSent.MARKS, "3", "today")
            Sent(1, 0, "Working now", WidgetSent.WORKS, "4", "sessions", high = 2)
            Sent(2, 0, "Log", WidgetSent.LOG, high = 2)
            Sent(3, 0, "Servers", WidgetSent.SERVERS)
            Sent(0, 1, "The newest error", WidgetSent.ERROR)
            Sent(3, 1, "New pictures", WidgetSent.PICTURES)
        }
    }
