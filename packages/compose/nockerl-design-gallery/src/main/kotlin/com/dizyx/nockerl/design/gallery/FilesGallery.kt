package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.airbnb.android.showkase.annotation.ShowkaseComposable
import com.dizyx.nockerl.design.components.NockerlFileContent
import com.dizyx.nockerl.design.components.NockerlFileName
import com.dizyx.nockerl.design.components.NockerlMessage
import com.dizyx.nockerl.design.components.NockerlMessageFrom.AGENT
import com.dizyx.nockerl.design.components.NockerlPlace
import com.dizyx.nockerl.design.components.NockerlProseBlock.BOX
import com.dizyx.nockerl.design.components.NockerlProseBlock.CHAPTER
import com.dizyx.nockerl.design.components.NockerlProseBlock.HEADING
import com.dizyx.nockerl.design.components.NockerlProseBlock.LIST
import com.dizyx.nockerl.design.components.NockerlProseBlock.TEXT
import com.dizyx.nockerl.design.components.NockerlProseBlock.TITLE
import com.dizyx.nockerl.design.components.NockerlProseDensity
import com.dizyx.nockerl.design.components.NockerlProsePoint
import com.dizyx.nockerl.design.components.NockerlProseTable
import com.dizyx.nockerl.design.components.NockerlProseText
import com.dizyx.nockerl.design.components.NockerlToolCard
import com.dizyx.nockerl.design.components.NockerlToolStatus.DONE
import com.dizyx.nockerl.design.components.appendNockerlFileLink
import com.dizyx.nockerl.design.components.nockerlFileName
import com.dizyx.nockerl.design.components.nockerlProseStyle

/** The names of files in a reply, also where a line breaks, and in a card. */
@ShowkaseComposable(name = "Files · Names in a message", group = GROUP)
@Preview
@Composable
fun GalleryFileNames() =
    ChatStage {
        NockerlMessage(from = AGENT) {
            NamesOfFiles { _, _ -> }
            NockerlToolCard("Search", GlobeIcon, line = "bed at the wall", status = DONE, defaultExpanded = true) {
                NamesOfFiles { _, _ -> }
            }
        }
    }

/** Two paragraphs with the names of files. The window for a file grows out of them in other pictures. */
@Composable
internal fun NamesOfFiles(onOpen: (NockerlFileName, NockerlPlace) -> Unit) {
    val prose = nockerlProseStyle(NockerlProseDensity.COMPACT)

    fun AnnotatedString.Builder.file(words: String) {
        val name = nockerlFileName(words) ?: return
        appendNockerlFileLink(name) { from -> onOpen(name, from) }
    }
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        val why =
            buildAnnotatedString {
                append("The bed is watched in ")
                file("server/src/beds/BedWatcher.kt:13-16")
                append(", and ")
                withStyle(prose.code) { append("valve.open()") }
                append(" comes before the soil is wet, see ")
                file("notes/soil.md")
                append(".")
            }
        val also =
            buildAnnotatedString {
                file("garden.toml")
                append(" has the times, and the new picture is in ")
                file("pictures/north-wall/2026-06-21-the-bed-below-the-window.png")
                append(".")
            }
        NockerlProseText(why, style = prose.text)
        NockerlProseText(also, style = prose.text)
    }
}

/** What the window shows for the name of a picture, of a page, and for all others. */
internal fun contentOf(
    name: NockerlFileName,
    onOpen: (NockerlFileName, NockerlPlace) -> Unit = { _, _ -> },
): NockerlFileContent =
    when (name.path.substringAfterLast('.')) {
        "png" -> NockerlFileContent.Picture(width = 1600, height = 1000, bytes = 214_000) { TheWall() }
        "md" -> NockerlFileContent.Text(THE_PUMP) { ThePump(onOpen) }
        else -> NockerlFileContent.Text(BED_WATCHER)
    }

/** The page that a parser makes out of [THE_PUMP]. */
@Composable
private fun ThePump(onOpen: (NockerlFileName, NockerlPlace) -> Unit) {
    val prose = nockerlProseStyle(NockerlProseDensity.PAGE)
    val about =
        buildAnnotatedString {
            append("It has run for six years, and ")
            withStyle(prose.strong) { append("nobody has cleaned it") }
            append(". Here is how that is done, and what it needs. The parts stand in ")
            val parts = NockerlFileName("notes/parts.md")
            appendNockerlFileLink(parts) { from -> onOpen(parts, from) }
            append(".")
        }
    val lid =
        buildAnnotatedString {
            append("Take the lid off. One of its screws is short, so it is best to put them down ")
            withStyle(prose.emphasis) { append("in the order in which they came out") }
            append(".")
        }
    Blocks(
        prose,
        TITLE to { Heading("The pump in the garden", 1, prose) },
        TEXT to { NockerlProseText(about, style = prose.text) },
        CHAPTER to { Heading("What it needs", 2, prose) },
        BOX to {
            NockerlProseTable(
                head = listOf("Part", "How many", "From"),
                rows =
                    listOf(
                        listOf("Seal", "1", "the shop in the village"),
                        listOf("Screw", "4", "the box below the bench"),
                    ),
                align = listOf(TextAlign.Start, TextAlign.End),
                style = prose,
            )
        },
        CHAPTER to { Heading("How it is done", 2, prose) },
        LIST to {
            Points(prose, TEXT) {
                NockerlProsePoint("1.", style = prose) { Text("Close the tap, and wait until nothing comes any more.") }
                NockerlProsePoint("2.", style = prose) { NockerlProseText(lid, style = prose.text) }
            }
        },
        HEADING to { Heading("If it does not turn after that", 3, prose) },
        TEXT to { Text(RING, style = prose.text) },
    )
}

/** The picture of a bed: three plants below a window. */
@Composable
private fun TheWall() =
    Canvas(Modifier.aspectRatio(1.6f)) {
        drawRect(Color(0xFF9A8F7E))
        val part = size.width / 16
        drawRect(Color(0xFF5B7F95), Offset(5 * part, part), Size(6 * part, 4 * part))
        drawRect(Color(0xFF4A3B2C), Offset(0f, 8 * part), Size(size.width, 2 * part))
        for (at in listOf(3, 8, 13)) drawCircle(Color(0xFF5E7D4A), radius = part, Offset(at * part, 7.4f * part))
    }

private const val RING = "Then the wheel sits too low. There is a ring below it, and it comes in two thicknesses."

private val THE_PUMP =
    """
    # The pump in the garden

    It has run for six years, and **nobody has cleaned it**. Here is how that is done, and what it needs. The parts stand in `notes/parts.md`.

    ## What it needs

    | Part  | How many | From                    |
    | ----- | -------: | ----------------------- |
    | Seal  |        1 | the shop in the village |
    | Screw |        4 | the box below the bench |

    ## How it is done

    1. Close the tap, and wait until nothing comes any more.
    2. Take the lid off. One of its screws is short, so it is best to put them down *in the order in which they came out*.

    ### If it does not turn after that

    $RING
    """.trimIndent()

private val BED_WATCHER =
    """
    package com.garden.beds

    import kotlinx.coroutines.flow.Flow
    import kotlinx.coroutines.flow.distinctUntilChanged

    /** Opens the valve of a bed as soon as its soil is too dry. */
    class BedWatcher(
        private val valve: Valve,
        private val soil: Flow<Int>,
        private val dry: Int = 35,
    ) {
        suspend fun watch() {
            soil.distinctUntilChanged().collect { wet ->
                // One that is open already gives enough.
                if (wet < dry && !valve.isOpen) valve.open(minutes = 12)
            }
        }
    }

    /** Lets water into a bed. */
    interface Valve {
        val isOpen: Boolean

        suspend fun open(minutes: Int)
    }

    /** Tells how wet the soil is, in percent, every ten seconds. */
    class SoilSensor(private val pin: Int) {
        private val readings = MutableStateFlow(0)

        val soil: Flow<Int> = readings

        fun read(volts: Double) {
            readings.value = (100 * volts / FULL).toInt().coerceIn(0, 100)
        }

        private companion object {
            const val FULL = 3.3
        }
    }

    /** All beds of the garden, from the north wall to the pond. */
    val beds = listOf("north wall", "herbs", "roses", "pond")
    """.trimIndent()
