package com.dizyx.nockerl.design.gallery

import com.dizyx.nockerl.design.components.NockerlBarRow
import com.dizyx.nockerl.design.components.NockerlBarTone
import com.dizyx.nockerl.design.components.NockerlMark
import com.dizyx.nockerl.design.components.NockerlPeak
import com.dizyx.nockerl.design.components.NockerlPeakTone
import com.dizyx.nockerl.design.components.NockerlWidgetBody
import com.dizyx.nockerl.design.components.NockerlWidgetBody.Log.Line
import com.dizyx.nockerl.design.components.NockerlWidgetBody.Pictures.Picture
import com.dizyx.nockerl.design.components.NockerlWidgetColumn
import com.dizyx.nockerl.design.components.NockerlWidgetLargeBody
import com.dizyx.nockerl.design.components.NockerlWidgetRow
import com.dizyx.nockerl.design.components.NockerlWidgetSign.Word
import com.dizyx.nockerl.design.components.NockerlWidgetState
import com.dizyx.nockerl.design.components.NockerlWidgetState.DONE
import com.dizyx.nockerl.design.components.NockerlWidgetState.FAILED
import com.dizyx.nockerl.design.components.NockerlWidgetState.WAITS
import com.dizyx.nockerl.design.components.NockerlWidgetTableRow
import com.dizyx.nockerl.design.components.NockerlWidgetValue
import com.dizyx.nockerl.design.components.nockerlWidgetBody
import com.dizyx.nockerl.design.components.nockerlWidgetLargeBody
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/** What a server has sent, which can be anything, and what a card draws of it. The web has the same cases. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class WidgetBodyReaderTest {
    private fun rows(
        vararg rows: NockerlWidgetRow,
        lines: Int = 1,
        more: Int = 0,
    ) = NockerlWidgetBody.Rows(rows.toList(), lines, more)

    private fun log(vararg lines: Line) = NockerlWidgetBody.Log(lines.toList())

    private fun table(
        columns: List<NockerlWidgetColumn>,
        vararg rows: NockerlWidgetTableRow,
    ) = NockerlWidgetBody.Table(rows.toList(), columns)

    private fun value(
        text: String?,
        state: NockerlWidgetState? = null,
    ) = NockerlWidgetValue(text, state)

    private fun check(vararg cases: Pair<String, NockerlWidgetBody?>) {
        for ((sent, read) in cases) assertEquals(sent, read, nockerlWidgetBody(sent))
    }

    @Test
    fun `what is no body draws nothing`() =
        check(
            "" to null,
            "null" to null,
            "\"rows\"" to null,
            """[{ "kind": "rows" }]""" to null,
            """{ "rows": [] }""" to null,
            """{ "kind": "map", "places": [1, 2] }""" to null,
            """{ "kind": "rows", "rows": [{ """ to null,
            "[".repeat(100_000) to null,
        )

    @Test
    fun `rows with everything in them, and with everything wrong`() {
        val shop = NockerlWidgetRow("a", "Shop", Word("rocket"), "Live", "4 min", FAILED, listOf(1.0, 2.5))
        check(
            """{ "kind": "rows", "lines": 2, "more": 194, "rows": [{ "id": "a", "sign": "rocket", "name": "Shop",
                "says": "Live", "end": "4 min", "state": "failed", "values": [1, 2.5] }] }""" to
                rows(shop, lines = 2, more = 194),
            """{ "kind": "rows" }""" to rows(),
            """{ "kind": "rows", "rows": { "id": "a" } }""" to rows(),
            """{ "kind": "rows", "rows": [null, 4, "a", ["b"], { "id": "c", "name": "Shop" }] }""" to
                rows(NockerlWidgetRow("c", "Shop")),
            """{ "kind": "rows", "rows": [{ "id": 7, "name": 41.0, "end": 0 }] }""" to
                rows(NockerlWidgetRow("7", "41", end = "0")),
            """{ "kind": "rows", "lines": "2", "more": "4",
                "rows": [{ "id": "a", "name": "A", "values": ["3", " ", null, "many", 5, "3d"] }] }""" to
                rows(NockerlWidgetRow("a", "A", values = listOf(3.0, 0.0, 0.0, 0.0, 5.0, 0.0)), lines = 2, more = 4),
            """{ "kind": "rows", "lines": 7, "more": -3,
                "rows": [{ "id": "a", "name": "A", "state": "tired", "values": "all" }] }""" to
                rows(NockerlWidgetRow("a", "A")),
            """{ "kind": "rows", "rows": [{ "id": "a", "name": { "en": "A" }, "says": ["b"], "end": true }] }""" to
                rows(NockerlWidgetRow("a", "")),
            """{ "kind": "rows",
                "rows": [{ "id": "a", "name": "A", "href": "javascript:alert(1)", "onOpen": "x" }] }""" to
                rows(NockerlWidgetRow("a", "A")),
            """{ "kind": "rows", "rows": [{ "id": "a", "name": "A", "external": true }] }""" to
                rows(NockerlWidgetRow("a", "A")),
            """{ "kind": "rows", "rows": [{ "id": "a", "name": "A",
                "details": [{ "value": "12", "label": "requests" }],
                "action": { "label": "Empty" } }] }""" to
                rows(NockerlWidgetRow("a", "A")),
        )
    }

    @Test
    fun `every thing in a list has an id of its own, whatever the server says`() =
        check(
            """{ "kind": "log",
                "lines": [{ "id": "shop", "of": "a" }, { "id": "shop", "of": "b" }, { "id": "shop" }] }""" to
                log(Line("shop", "a", "", ""), Line("shop\n1", "b", "", ""), Line("shop\n2", "", "", "")),
            """{ "kind": "log", "lines": [{ "of": "a" }, { "id": "", "of": "b" }] }""" to
                log(Line("\n0", "a", "", ""), Line("\n1", "b", "", "")),
        )

    @Test
    fun `graphs with numbers that are none`() {
        val peaks =
            listOf(
                NockerlPeak("mon", "Mon", 14.0, "14"),
                NockerlPeak("tue", "", 0.0),
                NockerlPeak("wed", "Wed", 23.0, "23 GB", NockerlPeakTone.RUNS),
            )
        val marks = listOf(NockerlMark("a", 1f, "7 PM"), NockerlMark("b", 0f, ""), NockerlMark("d", .5f, ""))
        val bars =
            listOf(
                NockerlBarRow("a", "Mail", 7.0, "7 %", tone = NockerlBarTone.WAITS),
                NockerlBarRow("b", "Shop", 0.0),
            )
        check(
            """{ "kind": "peaks", "max": "100", "peaks": [{ "id": "mon", "label": "Mon", "value": "14", "said": 14 },
                { "id": "tue", "value": "x", "tone": "waits" },
                { "id": "wed", "label": "Wed", "value": 23, "said": "23 GB", "tone": "runs" }] }""" to
                NockerlWidgetBody.Peaks(peaks, max = 100.0),
            """{ "kind": "peaks", "max": 0 }""" to NockerlWidgetBody.Peaks(emptyList()),
            """{ "kind": "marks", "from": "12 AM", "marks": [{ "id": "a", "at": 1.4, "label": "7 PM" },
                { "id": "b", "at": -2 }, { "id": "c", "label": "never" }, { "id": "d", "at": "0.5" }] }""" to
                NockerlWidgetBody.Marks(marks, from = "12 AM", to = ""),
            """{ "kind": "bars", "more": 2.6, "bars": [{ "id": "a", "label": "Mail", "value": 7, "said": "7 %",
                "tone": "waits" }, { "id": "b", "label": "Shop", "tone": "green" }] }""" to
                NockerlWidgetBody.Bars(bars, more = 3),
        )
    }

    @Test
    fun `a table with all kinds of values`() {
        val values = arrayOf(value("41 %"), value("18"), value("9", WAITS), value(null, DONE), value("x"), value(null))
        val head = listOf(NockerlWidgetColumn("Load", Word("cpu")), NockerlWidgetColumn("Mail"))
        check(
            """{ "kind": "table", "columns": [{ "sign": "cpu", "label": "Load" }, 4, { "label": "Mail" }],
                "rows": [{ "id": "a", "name": "web", "values": ["41 %", 18, { "text": 9, "state": "waits" },
                { "state": "done" }, { "text": "x", "state": "blue" }, null] }, { "id": "b", "name": "shop" }] }""" to
                table(
                    head,
                    NockerlWidgetTableRow("a", "web", values.toList()),
                    NockerlWidgetTableRow("b", "shop", emptyList()),
                ),
            """{ "kind": "table", "columns": "none", "rows": [] }""" to table(emptyList()),
        )
    }

    @Test
    fun `a sentence, and pictures, of which one has no address`() =
        check(
            """{ "kind": "words", "text": "No answer", "by": "Shop, 7:02 PM", "state": "failed" }""" to
                NockerlWidgetBody.Words("No answer", by = "Shop, 7:02 PM", state = FAILED),
            """{ "kind": "words", "by": null }""" to NockerlWidgetBody.Words(""),
            """{ "kind": "pictures", "pictures": [{ "id": "a", "src": "/a.png", "of": "Shop", "at": "8 PM" },
                { "id": "b", "of": "Shop" }, { "id": "c", "src": 4 }] }""" to
                NockerlWidgetBody.Pictures(listOf(Picture("a", "/a.png", "Shop", "8 PM"))),
        )

    @Test
    fun `of a very long list, a card takes the first ones and counts the others, and of a graph the newest`() {
        val many =
            (0 until 500).joinToString(
                prefix = "[",
                postfix = "]",
            ) { """{ "id": "$it", "at": 0.5, "src": "a" }""" }

        fun read(
            kind: String,
            list: String = kind,
            more: Int = 0,
        ) = nockerlWidgetBody("""{ "kind": "$kind", "$list": $many, "more": $more }""")

        fun <T> sizeOf(
            all: List<T>,
            more: Int?,
            id: T.() -> String,
        ) = listOf(all.size, all.first().id(), all.last().id(), more)
        val rows = read("rows", more = 30) as NockerlWidgetBody.Rows
        assertEquals(listOf(400, "0", "399", 130), sizeOf(rows.rows, rows.more) { id })
        val log = read("log", "lines") as NockerlWidgetBody.Log
        assertEquals(listOf(400, "0", "399", 100), sizeOf(log.lines, log.more) { id })
        val bars = read("bars") as NockerlWidgetBody.Bars
        assertEquals(listOf(400, "0", "399", 100), sizeOf(bars.bars, bars.more) { id })
        val pictures = read("pictures", more = 1) as NockerlWidgetBody.Pictures
        assertEquals(listOf(400, "0", "399", 101), sizeOf(pictures.pictures, pictures.more) { id })
        val peaks = read("peaks") as NockerlWidgetBody.Peaks
        assertEquals(listOf(400, "100", "499", null), sizeOf(peaks.peaks, null) { id })
        val marks = read("marks") as NockerlWidgetBody.Marks
        assertEquals(listOf(400, "100", "499", null), sizeOf(marks.marks, null) { id })
    }

    @Test
    fun `a very long text ends, and the address of a picture never does`() {
        val long = "a".repeat(9000)
        check(
            """{ "kind": "words", "text": "$long" }""" to NockerlWidgetBody.Words("a".repeat(2000)),
            """{ "kind": "pictures", "pictures": [{ "id": "a", "src": "$long" }] }""" to
                NockerlWidgetBody.Pictures(listOf(Picture("a", long, "", ""))),
        )
    }

    @Test
    fun `a large card reads up to four bodies with optional titles and never throws`() {
        val many =
            listOf(
                NockerlWidgetLargeBody(NockerlWidgetBody.Words("One"), title = "First"),
                NockerlWidgetLargeBody(rows(NockerlWidgetRow("a", "Shop"))),
                NockerlWidgetLargeBody(NockerlWidgetBody.Words("Three"), title = "7"),
                NockerlWidgetLargeBody(NockerlWidgetBody.Words("Four")),
            )
        assertEquals(
            many,
            nockerlWidgetLargeBody(
                """[
                    { "kind": "words", "title": "First", "text": "One" },
                    null,
                    { "kind": "unknown" },
                    { "kind": "rows", "title": { "en": "Ignored" }, "rows": [{ "id": "a", "name": "Shop" }] },
                    { "kind": "words", "title": 7, "text": "Three" },
                    { "kind": "words", "title": "", "text": "Four" },
                    { "kind": "words", "title": "Fifth", "text": "Dropped" }
                ]""",
            ),
        )
        assertEquals(
            listOf(NockerlWidgetLargeBody(NockerlWidgetBody.Words("Alone"), title = "One")),
            nockerlWidgetLargeBody("""{ "kind": "words", "title": "One", "text": "Alone" }"""),
        )
        for (bad in listOf(
            "",
            "null",
            "[]",
            "42",
            "\"words\"",
            "[null, 4, \"x\"]",
            "{ \"kind\": \"map\" }",
            "{",
            "[".repeat(100_000),
        )) {
            assertEquals(bad.take(20), emptyList<NockerlWidgetLargeBody>(), nockerlWidgetLargeBody(bad))
        }
    }
}
