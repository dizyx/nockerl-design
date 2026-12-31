package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.airbnb.android.showkase.annotation.ShowkaseComposable
import com.dizyx.nockerl.design.components.NockerlFileContent
import com.dizyx.nockerl.design.components.NockerlFileName
import com.dizyx.nockerl.design.components.NockerlMessage
import com.dizyx.nockerl.design.components.NockerlMessageFrom.AGENT
import com.dizyx.nockerl.design.components.NockerlPlace
import com.dizyx.nockerl.design.components.NockerlProseDensity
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

/** What the window shows for the name of a picture, and for all others. */
internal fun contentOf(name: NockerlFileName): NockerlFileContent =
    if (name.path.endsWith(".png")) {
        NockerlFileContent.Picture(width = 1600, height = 1000, bytes = 214_000) { TheWall() }
    } else {
        NockerlFileContent.Text(BED_WATCHER)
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
