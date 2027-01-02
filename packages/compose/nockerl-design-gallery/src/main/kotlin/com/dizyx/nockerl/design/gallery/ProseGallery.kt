package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.painter.Painter
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.LinkAnnotation
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.withLink
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import com.airbnb.android.showkase.annotation.ShowkaseComposable
import com.dizyx.nockerl.design.components.NockerlCodeBlock
import com.dizyx.nockerl.design.components.NockerlMessage
import com.dizyx.nockerl.design.components.NockerlMessageFrom.AGENT
import com.dizyx.nockerl.design.components.NockerlMessageFrom.USER
import com.dizyx.nockerl.design.components.NockerlProseBlock
import com.dizyx.nockerl.design.components.NockerlProseBlock.BOX
import com.dizyx.nockerl.design.components.NockerlProseBlock.CHAPTER
import com.dizyx.nockerl.design.components.NockerlProseBlock.HEADING
import com.dizyx.nockerl.design.components.NockerlProseBlock.LIST
import com.dizyx.nockerl.design.components.NockerlProseBlock.TEXT
import com.dizyx.nockerl.design.components.NockerlProseBlock.TITLE
import com.dizyx.nockerl.design.components.NockerlProseDensity
import com.dizyx.nockerl.design.components.NockerlProseHeading
import com.dizyx.nockerl.design.components.NockerlProsePicture
import com.dizyx.nockerl.design.components.NockerlProsePoint
import com.dizyx.nockerl.design.components.NockerlProseQuote
import com.dizyx.nockerl.design.components.NockerlProseStyle
import com.dizyx.nockerl.design.components.NockerlProseTable
import com.dizyx.nockerl.design.components.NockerlProseTask
import com.dizyx.nockerl.design.components.NockerlProseText
import com.dizyx.nockerl.design.components.NockerlToolCard
import com.dizyx.nockerl.design.components.NockerlToolStatus.DONE
import com.dizyx.nockerl.design.components.nockerlProseStyle

/**
 * Gallery entries for **formatted text**. We bring no parser, so the text is written out by hand here,
 * with the values and the parts that a library would get. It is the same text as on the web.
 */

/** Everything that a parser makes, in a reply. */
@ShowkaseComposable(name = "Prose · In a message", group = GROUP, heightDp = TALL)
@Preview
@Composable
fun GalleryProse() = ChatStage { NockerlMessage(from = AGENT) { Everything(NockerlProseDensity.COMPACT) } }

@ShowkaseComposable(name = "Prose · In a message 850dp", group = GROUP, widthDp = FOLDABLE)
@Preview(widthDp = FOLDABLE)
@Composable
fun GalleryProseFoldable() = ChatStage { NockerlMessage(from = AGENT) { Everything(NockerlProseDensity.COMPACT) } }

@ShowkaseComposable(name = "Prose · In a message 1280dp", group = GROUP, widthDp = TABLET)
@Preview(widthDp = TABLET)
@Composable
fun GalleryProseTablet() = ChatStage { NockerlMessage(from = AGENT) { Everything(NockerlProseDensity.COMPACT) } }

/** The same text in the card of a tool. Its letters are smaller there, and its links look like the one in a row. */
@ShowkaseComposable(name = "Prose · In a card", group = GROUP, heightDp = TALL)
@Preview
@Composable
fun GalleryProseInCard() {
    ChatStage {
        NockerlMessage(from = AGENT) {
            NockerlToolCard("Fetch", GlobeIcon, line = LINK, status = DONE, defaultExpanded = true) {
                Everything(NockerlProseDensity.COMPACT)
            }
        }
    }
}

/** Every heading that a reply can have, with a link, stressed words and code in it. */
@ShowkaseComposable(name = "Prose · Headings", group = GROUP, heightDp = TALL)
@Preview
@Composable
fun GalleryProseHeadings() {
    ChatStage {
        NockerlMessage(from = AGENT) {
            val prose = nockerlProseStyle(NockerlProseDensity.COMPACT)

            fun words(text: String): Pair<NockerlProseBlock, @Composable () -> Unit> =
                TEXT to { Text(text, style = prose.text) }

            fun mixed(
                start: String,
                link: String,
                file: String,
            ) = buildAnnotatedString {
                append(start)
                withLink(LinkAnnotation.Url(LINK, prose.link)) { append(link) }
                append(", ")
                withStyle(prose.strong) { append("stressed") }
                append(" and ")
                withStyle(prose.code) { append(file) }
            }
            Blocks(
                prose,
                words("The login works again."),
                TITLE to { Heading("The whole report", 1, prose) },
                CHAPTER to { Heading("What was wrong", 2, prose) },
                words("The app asked for a new token too early."),
                HEADING to { Heading("In the app", 3, prose) },
                words("The wait between two tries grew without a limit."),
                HEADING to { Heading("Only on the phone", 4, prose) },
                words("It never woke up."),
                CHAPTER to { NockerlProseHeading(mixed("", "The notes", "login.md"), 2, style = prose) },
                HEADING to { NockerlProseHeading(mixed("1. ", "A pull request", "reconnect.ts"), 3, style = prose) },
                words("A long heading breaks, and its lines stand close together:"),
                CHAPTER to { Heading("What is still left to do before the next release goes out", 2, prose) },
                HEADING to { Heading("Small", 5, prose) },
                words("Words."),
                HEADING to { Heading("Smaller", 6, prose) },
                words("The end."),
            )
        }
    }
}

/** The same text on a page, with larger letters and more space. */
@ShowkaseComposable(name = "Prose · On a page", group = GROUP, heightDp = TALL)
@Preview
@Composable
fun GalleryProsePage() = GalleryGroupFullWidth { Everything(NockerlProseDensity.COMFORTABLE) }

/** A whole page that somebody sits down to read. */
@ShowkaseComposable(name = "Prose · A page to read", group = GROUP, heightDp = 1700)
@Preview
@Composable
fun GalleryProseToRead() = GalleryGroupFullWidth { Everything(NockerlProseDensity.PAGE) }

/** With more room, its tables have larger letters, too. */
@ShowkaseComposable(name = "Prose · A page to read 760dp", group = GROUP, widthDp = 760, heightDp = 1500)
@Preview(widthDp = 760)
@Composable
fun GalleryProseToReadWide() = GalleryGroupFullWidth { Everything(NockerlProseDensity.PAGE) }

/** A picture of a phone in a reply: at most 70 % of the window high, in the middle. */
@ShowkaseComposable(name = "Prose · Picture in a reply", group = GROUP)
@Preview
@Composable
fun GalleryProsePicture() {
    ChatStage {
        NockerlMessage(from = AGENT) {
            val prose = nockerlProseStyle(NockerlProseDensity.COMPACT)
            Blocks(
                prose,
                TEXT to
                    { Text("Here it is. The beds stand at the top, and the weather below them.", style = prose.text) },
                TEXT to { NockerlProsePicture(SamplePhonePainter, "The garden screen", style = prose) },
                TEXT to {
                    Text(
                        "The water for tomorrow is planned already. Shall I send the list to everybody?",
                        style = prose.text,
                    )
                },
            )
        }
    }
}

/** A message of the user, boxes inside of a list and of a quote, and a table that is too wide for a phone. */
@ShowkaseComposable(name = "Prose · Boxes and other kinds", group = GROUP, heightDp = TALL)
@Preview
@Composable
fun GalleryProseKinds() {
    ChatStage {
        NockerlMessage(from = USER) {
            val prose = nockerlProseStyle(NockerlProseDensity.COMPACT)
            Blocks(
                prose,
                TEXT to {
                    val words = prose.withEverything("Do ", "this", " with ", "bun test", ", see ")
                    NockerlProseText(words, style = prose.text)
                },
                LIST to {
                    Points(prose, TEXT) {
                        NockerlProsePoint("•", style = prose) { Text("one") }
                        NockerlProseTask(done = true, style = prose) { Text("two") }
                    }
                },
                BOX to { NockerlProseQuote { Text("As it is written there.", style = prose.text) } },
            )
        }
        NockerlMessage(from = AGENT) {
            val prose = nockerlProseStyle(NockerlProseDensity.COMPACT)
            Blocks(prose, LIST to { BoxesInAList(prose) }, BOX to { BoxesInAQuote(prose) }, BOX to { WideTable(prose) })
        }
    }
}

/** With a font twice as large, a table with three columns scrolls, and the marks of a list have more room. */
@ShowkaseComposable(name = "Prose · Large font", group = GROUP, heightDp = TALL)
@Preview
@Composable
fun GalleryProseLargeFont() {
    val density = LocalDensity.current
    CompositionLocalProvider(LocalDensity provides Density(density.density, fontScale = 2f)) {
        ChatStage {
            NockerlMessage(from = AGENT) {
                val prose = nockerlProseStyle(NockerlProseDensity.COMPACT)
                Blocks(
                    prose,
                    TITLE to { Heading("What is left", 1, prose) },
                    LIST to {
                        Points(prose, TEXT, TEXT) {
                            NockerlProsePoint("9.", style = prose) { Text("The ninth") }
                            NockerlProsePoint("10.", style = prose) { Text("The tenth, in two rows") }
                            NockerlProseTask(done = true, style = prose) { Text("Done") }
                        }
                    },
                    BOX to { Files(prose) },
                    BOX to { NockerlProseQuote { Text("A quote.", style = prose.text) } },
                )
            }
        }
    }
}

@Composable
private fun Everything(density: NockerlProseDensity) {
    val prose = nockerlProseStyle(density)
    Blocks(
        prose,
        TITLE to { Heading("The title", 1, prose) },
        TEXT to { NockerlProseText(prose.paragraph(), style = prose.text) },
        CHAPTER to { Heading("A second heading", 2, prose) },
        HEADING to { Heading("and a third one right below it", 3, prose) },
        LIST to { Dots(prose) },
        LIST to { Numbers(prose) },
        HEADING to { Heading("What is left", 4, prose) },
        LIST to { Tasks(prose) },
        BOX to {
            NockerlProseQuote {
                NockerlProseText(prose.withEverything("A quote with ", "", "", "", ""), style = prose.text)
                Text("And its second paragraph.", style = prose.text)
            }
        },
        BOX to { NockerlCodeBlock(KOTLIN, language = "Kotlin") },
        BOX to { Files(prose) },
        HEADING to { Heading("A small heading", 5, prose) },
        TEXT to { Text("Text below it.", style = prose.text) },
        TEXT to { HorizontalDivider(color = prose.line) },
        TEXT to { Text("The end.", style = prose.text) },
    )
}

@Composable
internal fun Heading(
    words: String,
    level: Int,
    prose: NockerlProseStyle,
) = NockerlProseHeading(AnnotatedString(words), level, style = prose)

@Composable
private fun Dots(prose: NockerlProseStyle) {
    Points(prose, TEXT, TEXT, TEXT) {
        NockerlProsePoint("•", style = prose) { Text("One point") }
        NockerlProsePoint("•", style = prose) {
            // In a chat, a list is closer to the words above it than another paragraph is.
            Column(verticalArrangement = Arrangement.spacedBy(prose.spaceAboveInside(LIST, after = TEXT))) {
                Text("A list in a list")
                NockerlProsePoint("•", style = prose) {
                    Text("with a point that needs more than one row, because it has a lot to say about very little")
                }
            }
        }
        NockerlProsePoint("•", style = prose) {
            Text("A point with two paragraphs.")
            Text("This is the second one.")
        }
    }
}

@Composable
private fun Numbers(prose: NockerlProseStyle) {
    Points(prose, TEXT) {
        NockerlProsePoint("9.", style = prose) { Text("The ninth") }
        NockerlProsePoint("10.", style = prose) {
            Text("The tenth, which needs more than one row, too, so that you see where the second one begins")
        }
    }
}

@Composable
private fun Tasks(prose: NockerlProseStyle) {
    Points(prose, TEXT) {
        NockerlProseTask(done = true, style = prose) {
            NockerlProseText(
                buildAnnotatedString {
                    append("Done, with ")
                    withStyle(prose.code) { append("code") }
                    append(" in it")
                },
            )
        }
        NockerlProseTask(done = false, style = prose) { Text("Still to do") }
    }
}

@Composable
private fun Files(prose: NockerlProseStyle) {
    val why =
        buildAnnotatedString {
            append("The ")
            withStyle(prose.strong) { append("cap") }
            append(", and ")
            withLink(LinkAnnotation.Url(LINK, prose.link)) { append("why") }
        }
    NockerlProseTable(
        head = listOf("File", "Lines", "What"),
        rows =
            listOf(
                listOf(prose.file("backoff.ts"), "12", why),
                listOf(prose.file("reconnect.ts"), "214", "Uses it"),
            ),
        align = listOf(TextAlign.Start, TextAlign.End),
        style = prose,
    )
}

@Composable
private fun WideTable(prose: NockerlProseStyle) {
    NockerlProseTable(
        head = listOf("Client", "Before", "Now", "Randomness", "What a user sees"),
        rows =
            listOf(
                listOf("Phone", "64 seconds", "30 seconds", "up to 250 ms", "\"Connecting\" for half a minute at most"),
                listOf("Tablet", "64 seconds", "30 seconds", "up to 250 ms", "the same"),
            ),
        style = prose,
    )
}

/** Each box is 8dp away from the words above it, and from the next point. */
@Composable
private fun BoxesInAList(prose: NockerlProseStyle) {
    Points(prose, BOX, TEXT, BOX, BOX) {
        NockerlProsePoint("1.", style = prose) {
            Text("Install the packages:")
            Install()
        }
        NockerlProsePoint("2.", style = prose) {
            Text("Start it:")
            Install()
            Text("Then open the page.")
        }
        NockerlProsePoint("3.", style = prose) {
            Text("These are the files:")
            NockerlProseTable(emptyList(), listOf(listOf(prose.file("backoff.ts"), "12 lines")), style = prose)
        }
        NockerlProsePoint("4.", style = prose) {
            Text("And a quote:")
            NockerlProseQuote { Text("It is enough.", style = prose.text) }
        }
    }
}

@Composable
private fun BoxesInAQuote(prose: NockerlProseStyle) {
    NockerlProseQuote {
        Text("Somebody wrote:", style = prose.text)
        Install()
        NockerlProseTable(emptyList(), listOf(listOf(prose.file("backoff.ts"), "12 lines")), style = prose)
    }
}

@Composable
private fun Install() = NockerlCodeBlock("bun install --frozen-lockfile", language = "bash")

/** Puts the blocks of a text below each other, with the space that our style gives for each. */
@Composable
internal fun Blocks(
    prose: NockerlProseStyle,
    vararg blocks: Pair<NockerlProseBlock, @Composable () -> Unit>,
) {
    Column {
        for ((index, block) in blocks.withIndex()) {
            val space = if (index == 0) 0.dp else prose.spaceAbove(block.first, after = blocks[index - 1].first)
            Box(modifier = Modifier.padding(top = space)) { block.second() }
        }
    }
}

/** A list. [endings] says what each point but the last one ends with. */
@Composable
internal fun Points(
    prose: NockerlProseStyle,
    vararg endings: NockerlProseBlock,
    content: @Composable () -> Unit,
) {
    val space = endings.maxOfOrNull { prose.spaceToNextItem(it) } ?: prose.betweenItems
    Column(verticalArrangement = Arrangement.spacedBy(space)) { content() }
}

private fun NockerlProseStyle.paragraph(): AnnotatedString =
    buildAnnotatedString {
        append("A paragraph with ")
        withStyle(strong) { append("strong") }
        append(", ")
        withStyle(emphasis) { append("slanted") }
        append(" and ")
        withStyle(deleted) { append("deleted") }
        append(" words, ")
        withLink(LinkAnnotation.Url(LINK, link)) { append("a link") }
        append(" and ")
        withStyle(code) { append("code in a line") }
        append(". A long one breaks: ")
        withStyle(code) {
            append("packages/compose/nockerl-design-components/src/main/kotlin/com/dizyx/nockerl/NockerlMessage.kt")
        }
    }

private fun NockerlProseStyle.withEverything(
    before: String,
    bold: String,
    between: String,
    command: String,
    after: String,
): AnnotatedString =
    buildAnnotatedString {
        append(before)
        withStyle(strong) { append(bold) }
        append(between)
        withStyle(code) { append(command) }
        append(after)
        withLink(LinkAnnotation.Url(LINK, link)) { append("the guide") }
        append(".")
    }

private fun NockerlProseStyle.file(name: String): AnnotatedString =
    buildAnnotatedString { withStyle(code) { append(name) } }

private const val LINK = "https://design.nockerl.ai"

/** Higher than a phone, so that the whole text is in the picture. */
private const val TALL = 1600

/** A made-up phone screen of 1163 by 2546 points, for the gallery and tests. */
internal val SamplePhonePainter: Painter =
    object : Painter() {
        override val intrinsicSize = Size(1163f, 2546f)

        override fun DrawScope.onDraw() {
            drawRect(Color(0xFF181B20))
            val pad = size.width * 0.06f
            val cardW = size.width - 2 * pad
            drawRoundRect(
                color = Color(0x660CC0DF),
                topLeft = Offset(pad, size.height * 0.05f),
                size = Size(cardW * 0.45f, size.height * 0.03f),
                cornerRadius = CornerRadius(6f),
            )
            drawRoundRect(
                color = Color(0xFF272C35),
                topLeft = Offset(pad, size.height * 0.11f),
                size = Size(cardW, size.height * 0.37f),
                cornerRadius = CornerRadius(12f),
            )
            drawRoundRect(
                color = Color(0xFF272C35),
                topLeft = Offset(pad, size.height * 0.51f),
                size = Size(cardW, size.height * 0.44f),
                cornerRadius = CornerRadius(12f),
            )
        }
    }
