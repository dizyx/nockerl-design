package com.dizyx.nockerl.design.components

import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject
import org.json.JSONTokener
import kotlin.math.abs
import kotlin.math.roundToInt

/**
 * Reads what a server has sent for a [NockerlWidget], such as `{ "kind": "words", "text": "No answer" }`. Nothing in it is
 * certain: a list can be missing, a number can be a text, a word can be unknown. Whatever is wrong is left out, the rest
 * stays, and this never throws.
 *
 * The words of `kind` are `peaks`, `marks`, `bars`, `rows`, `table`, `log`, `words` and `pictures`, and the names in it are
 * the ones of the properties of each [NockerlWidgetBody]. A state is `done`, `runs`, `waits` or `failed`. The web reads the
 * same text.
 *
 * ```
 * NockerlWidget("Services", body = nockerlWidgetBody(json))
 * ```
 *
 * @return nothing for a text that is no body, and for a kind that a newer server knows. A widget has only its title and its
 *   number then.
 */
fun nockerlWidgetBody(json: String): NockerlWidgetBody? =
    try {
        (JSONTokener(json).nextValue() as? JSONObject)?.let(::bodyOf)
    } catch (_: JSONException) {
        null
    } catch (_: StackOverflowError) {
        // Somebody can send a list in a list in a list, ten thousand times.
        null
    }

/**
 * Reads what stands below each other in a [NockerlWidget] that somebody has made larger: a JSON array of up to four bodies,
 * or one body alone. Each can have a `title` that stands above it. Whatever is wrong is left out, the rest stays, and this
 * never throws.
 *
 * ```
 * NockerlWidget("Servers", body = nockerlWidgetBody(small), largeBody = nockerlWidgetLargeBody(large))
 * ```
 */
fun nockerlWidgetLargeBody(json: String): List<NockerlWidgetLargeBody> =
    try {
        when (val value = JSONTokener(json).nextValue()) {
            is JSONArray ->
                value
                    .all()
                    .asSequence()
                    .mapNotNull(::largeBodyOf)
                    .take(BELOW)
                    .toList()
            is JSONObject -> listOfNotNull(largeBodyOf(value))
            else -> emptyList()
        }
    } catch (_: JSONException) {
        emptyList()
    } catch (_: StackOverflowError) {
        emptyList()
    }

private fun largeBodyOf(one: Any?): NockerlWidgetLargeBody? {
    val json = one as? JSONObject ?: return null
    val body = bodyOf(json) ?: return null
    return NockerlWidgetLargeBody(body, title = json.text("title"))
}

private fun bodyOf(body: JSONObject): NockerlWidgetBody? =
    when (body.text("kind")) {
        "peaks" -> peaksOf(body)
        "marks" -> marksOf(body)
        "bars" -> barsOf(body)
        "rows" -> rowsOf(body)
        "table" -> tableOf(body)
        "log" -> logOf(body)
        "words" -> NockerlWidgetBody.Words(body.word("text"), by = body.text("by"), state = body.state())
        "pictures" -> picturesOf(body)
        else -> null
    }

private fun peaksOf(body: JSONObject) =
    NockerlWidgetBody.Peaks(
        // The last ones are the newest.
        peaks =
            body.list("peaks").takeLast(MOST).each { one, id ->
                val tone = NockerlPeakTone.RUNS.takeIf { one.text("tone") == "runs" }
                NockerlPeak(id, one.word("label"), one.number("value") ?: 0.0, one.text("said"), tone)
            },
        max = body.max(),
    )

private fun marksOf(body: JSONObject) =
    NockerlWidgetBody.Marks(
        marks =
            body.list("marks").takeLast(MOST).filter { it is JSONObject && it.number("at") != null }.each { one, id ->
                NockerlMark(id, at = (one.number("at") ?: 0.0).coerceIn(0.0, 1.0).toFloat(), one.word("label"))
            },
        from = body.word("from"),
        to = body.word("to"),
    )

private fun barsOf(body: JSONObject): NockerlWidgetBody {
    val all = body.list("bars")
    val bars =
        all.take(MOST).each { one, id ->
            val tone =
                when (one.text("tone")) {
                    "runs" -> NockerlBarTone.RUNS
                    "waits" -> NockerlBarTone.WAITS
                    "urgent" -> NockerlBarTone.URGENT
                    else -> null
                }
            NockerlBarRow(id, one.word("label"), one.number("value") ?: 0.0, one.text("said"), tone = tone)
        }
    return NockerlWidgetBody.Bars(bars, body.max(), body.moreThan(all))
}

private fun rowsOf(body: JSONObject): NockerlWidgetBody {
    val all = body.list("rows")
    val rows =
        all.take(MOST).each { one, id ->
            NockerlWidgetRow(
                id = id,
                name = one.word("name"),
                sign = one.sign(),
                says = one.text("says"),
                end = one.text("end"),
                state = one.state(),
                values = (one.opt("values") as? JSONArray)?.all()?.takeLast(MOST)?.map { numberOf(it) ?: 0.0 },
            )
        }
    return NockerlWidgetBody.Rows(rows, lines = if (body.number("lines") == 2.0) 2 else 1, body.moreThan(all))
}

private fun tableOf(body: JSONObject): NockerlWidgetBody {
    val all = body.list("rows")
    val rows =
        all.take(MOST).each { one, id ->
            val values = one.list("values").take(WIDE).map(::valueOf)
            NockerlWidgetTableRow(id, one.word("name"), values, says = one.text("says"))
        }
    val columns =
        body.list("columns").take(WIDE).filterIsInstance<JSONObject>().map {
            NockerlWidgetColumn(it.word("label"), it.sign())
        }
    return NockerlWidgetBody.Table(rows, columns, body.moreThan(all))
}

/** A text, or one with the sign and the color of its state. */
private fun valueOf(value: Any): NockerlWidgetValue =
    when (value) {
        is JSONObject -> NockerlWidgetValue(value.text("text"), value.state())
        else -> NockerlWidgetValue(textIn(value))
    }

private fun logOf(body: JSONObject): NockerlWidgetBody {
    val all = body.list("lines")
    val lines =
        all.take(MOST).each { one, id ->
            NockerlWidgetBody.Log.Line(id, one.word("of"), one.word("at"), one.word("text"), one.state())
        }
    return NockerlWidgetBody.Log(lines, body.moreThan(all))
}

private fun picturesOf(body: JSONObject): NockerlWidgetBody {
    val all = body.list("pictures")
    val pictures =
        all.take(MOST).filter { it is JSONObject && it.address().isNotEmpty() }.each { one, id ->
            NockerlWidgetBody.Pictures.Picture(id, one.address(), one.word("of"), one.word("at"))
        }
    return NockerlWidgetBody.Pictures(pictures, body.moreThan(all))
}

/** Half an address is none, so it is the only text that is never cut. */
private fun JSONObject.address(): String = opt("src") as? String ?: ""

/**
 * Everything in a list that is an object. Each gets an `id` of its own, whatever the server says: two things about the same
 * project can have the same one. [sentId] gives back what it has said.
 */
private fun <T> List<Any>.each(what: (one: JSONObject, id: String) -> T): List<T> {
    val seen = HashMap<String, Int>()
    return filterIsInstance<JSONObject>().map { one ->
        val id = one.word("id")
        val before = seen[id] ?: 0
        seen[id] = before + 1
        what(one, if (id.isEmpty() || before > 0) "$id$AGAIN$before" else id)
    }
}

/** The `id` that the server has sent for one of them. Without one, nobody knows where it leads. */
internal fun sentId(id: String): String? = id.substringBefore(AGAIN).ifEmpty { null }

private fun JSONArray.all(): List<Any> = List(length()) { opt(it) ?: JSONObject.NULL }

private fun JSONObject.list(name: String): List<Any> = (opt(name) as? JSONArray)?.all().orEmpty()

/** How many there are besides the ones that a card takes: the ones that the server has not sent, and the ones over [MOST]. */
private fun JSONObject.moreThan(all: List<Any>): Int =
    (number("more") ?: 0.0).coerceIn(0.0, HUGE).roundToInt() + maxOf(0, all.size - MOST)

private fun JSONObject.text(name: String): String? = textIn(opt(name))

private fun JSONObject.word(name: String): String = text(name).orEmpty()

private fun JSONObject.number(name: String): Double? = numberOf(opt(name))

/** The largest value of a graph. Nothing can be measured with one that is not above 0. */
private fun JSONObject.max(): Double? = number("max")?.takeIf { it > 0 }

private fun JSONObject.sign(): NockerlWidgetSign? = text("sign")?.let(NockerlWidgetSign::Word)

private fun JSONObject.state(): NockerlWidgetState? = NockerlWidgetState.entries.find { it.said == text("state") }

/** A text, also when a number was sent in its place. An empty one is none. */
private fun textIn(one: Any?): String? =
    when (one) {
        is String -> one.take(LONG).ifEmpty { null }
        is Number -> one.toDouble().takeIf(Double::isFinite)?.let { if (it.isWhole()) "${it.toLong()}" else "$one" }
        else -> null
    }

/** 14.0 is 14, as on the web. */
private fun Double.isWhole() = this % 1 == 0.0 && abs(this) < EXACT

/** A number, also when it was sent as a text. */
private fun numberOf(one: Any?): Double? =
    when (one) {
        is Number -> one.toDouble().takeIf(Double::isFinite)
        is String ->
            one
                .trim()
                .takeIf(A_NUMBER::matches)
                ?.toDouble()
                ?.takeIf(Double::isFinite)
        else -> null
    }

private val A_NUMBER = Regex("""[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?""")

/** So many things of a list are read. No card has room for more, and a server can send any number. */
private const val MOST = 400

/** So many columns has a table at most. */
private const val WIDE = 8

/** So many bodies stand below each other in a large card at most. */
private const val BELOW = 4

/** So long is a text at most. */
private const val LONG = 2000

/** Stands between the `id` of a thing and what makes it different from another one with the same `id`. */
private const val AGAIN = '\n'

/** More than this is no number of things in a list. */
private const val HUGE = 1e9

/** Below this, a number of this kind knows every whole one exactly. */
private const val EXACT = 1e15
