package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import com.airbnb.android.showkase.annotation.ShowkaseComposable
import com.dizyx.nockerl.design.components.NockerlCodeBlock
import com.dizyx.nockerl.design.components.NockerlMessage
import com.dizyx.nockerl.design.components.NockerlMessageFrom.AGENT
import com.dizyx.nockerl.design.components.NockerlMessageFrom.OTHER
import com.dizyx.nockerl.design.components.NockerlMessageFrom.USER
import com.dizyx.nockerl.design.components.NockerlMessagePosition.FIRST
import com.dizyx.nockerl.design.components.NockerlMessagePosition.LAST
import com.dizyx.nockerl.design.components.NockerlMessagePosition.MIDDLE
import com.dizyx.nockerl.design.components.NockerlMessageSender
import com.dizyx.nockerl.design.components.NockerlMessageStatus.SENT
import com.dizyx.nockerl.design.components.NockerlProseDensity
import com.dizyx.nockerl.design.components.NockerlProsePoint
import com.dizyx.nockerl.design.components.NockerlProseTable
import com.dizyx.nockerl.design.components.NockerlProseText
import com.dizyx.nockerl.design.components.NockerlSystemLine
import com.dizyx.nockerl.design.components.NockerlWaits
import com.dizyx.nockerl.design.components.nockerlProseStyle
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlPanelShape

/**
 * Gallery entries for a **message from somewhere else**, such as another chat or a script. It stands in the middle of
 * the chat, in a warm color, and three lines of it can be seen.
 */

/** All four who can speak in a chat: the user, the agent, another chat, and a timer. */
@ShowkaseComposable(name = "Message · From somewhere else", group = GROUP, heightDp = 1500)
@Preview(heightDp = 1500)
@Composable
fun GalleryMessageOthers() = Others()

@ShowkaseComposable(
    name = "Message · From somewhere else 850dp",
    group = GROUP,
    widthDp = FOLDABLE,
    heightDp = 1500,
)
@Preview(widthDp = FOLDABLE, heightDp = 1500)
@Composable
fun GalleryMessageOthersFoldable() = Others()

/** Everything is twice as large. The tag grows with its letters, and lies on the edge as before. */
@ShowkaseComposable(name = "Message · From somewhere else, large font", group = GROUP)
@Preview
@Composable
fun GalleryMessageOthersLargeFont() {
    val density = LocalDensity.current
    CompositionLocalProvider(LocalDensity provides Density(density.density, fontScale = 2f)) {
        ChatStage {
            NockerlMessage(from = USER) { Text("Tell me.") }
            NockerlMessage(from = OTHER, sender = Releases, meta = listOf("10:31 AM")) { NockerlProseText(plain(LONG)) }
        }
    }
}

@Composable
private fun Others() {
    ChatStage {
        NockerlMessage(from = USER, status = SENT, meta = listOf("10:25 AM")) {
            Text("Tell me when the new version is out. $LONG")
        }
        NockerlMessage(from = AGENT, onCopy = {}, meta = listOf("10:26 AM", "Large 2.1", "4s")) {
            Text("I look at it every ten minutes.")
        }
        NockerlMessage(from = OTHER, sender = Releases, onCopy = {}, meta = listOf("10:31 AM")) {
            NockerlProseText(plain("Version 2.4 is out."))
            NockerlProseText(plain(LONG))
        }
        NockerlMessage(from = OTHER, sender = Releases, position = FIRST) { Text("Version 2.5 comes on Friday.") }
        // Any other text fades out at the end of the third line.
        NockerlMessage(from = OTHER, sender = Releases, position = MIDDLE) { Text(LONG) }
        NockerlMessage(from = OTHER, sender = Releases, position = LAST, meta = listOf("10:33 AM")) {
            Text("And 2.6 a week later.")
        }
        NockerlMessage(
            from = OTHER,
            sender = NockerlMessageSender("A script", icon = { Sign(TerminalIcon) }),
            waits = NockerlWaits.WHEN_DONE,
            onWaitsChange = {},
        ) { WhatIsLeft() }
        NockerlMessage(from = OTHER, sender = NockerlMessageSender("Orders", of = "Bookshop", onOpen = {})) {
            NockerlProseTable(listOf("Book", "Sold"), Sold)
        }
        NockerlMessage(from = OTHER, sender = NockerlMessageSender("Tests", onOpen = {}), selected = true) {
            NockerlCodeBlock(OUTPUT, filename = "Output", maxLines = 12)
        }
        NockerlMessage(
            from = OTHER,
            sender =
                NockerlMessageSender(
                    name = "Everything about the shelves and the boxes",
                    of = "Bookshop in the old town",
                    icon = { Sign(BookIcon) },
                    onOpen = {},
                ),
            media = {
                val photo = LocalNockerlColors.current.accentTertiary
                Box(Modifier.size(160.dp, 90.dp).background(photo, NockerlPanelShape))
            },
        ) { Text("With a photo") }
        NockerlSystemLine("Timer", icon = ClockIcon, line = "Look whether the version is out", time = "10:41 AM")
    }
}

/** A list with bold words, as a parser of the app makes it. */
@Composable
private fun WhatIsLeft() {
    val style = nockerlProseStyle(NockerlProseDensity.COMPACT)
    Column(verticalArrangement = Arrangement.spacedBy(style.betweenItems)) {
        NockerlProseText(plain("Three things are left:"), style = style.text)
        NockerlProsePoint("•", style = style) {
            NockerlProseText(plain("the prices of the used books"), style = style.text)
        }
        NockerlProsePoint("•", style = style) {
            val words =
                buildAnnotatedString {
                    append("the pictures for the ")
                    withStyle(style.strong) { append("first") }
                    append(" page, which are still the ones of last winter, and nobody has said which ones come next")
                }
            NockerlProseText(words, style = style.text)
        }
        NockerlProsePoint("•", style = style) { NockerlProseText(plain("the opening hours"), style = style.text) }
        NockerlProsePoint("•", style = style) { NockerlProseText(plain("the page about the shop"), style = style.text) }
    }
}

@Composable
private fun Sign(sign: ImageVector) =
    Icon(sign, contentDescription = null, Modifier.size(16.dp), tint = LocalNockerlColors.current.onOtherCard)

private fun plain(words: String) = buildAnnotatedString { append(words) }

private val BookIcon =
    drawing(
        "M12 7v14M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13" +
            "a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z",
    )

private val Releases = NockerlMessageSender("Releases", of = "Bookshop", icon = { Sign(BookIcon) }, onOpen = {})

private val Sold =
    listOf("The Long Winter", "A Walk in the Hills", "Bread at Home", "Small Gardens")
        .mapIndexed { i, title -> listOf(title, "${40 - 7 * i}") }

private const val LONG =
    "The reconnect loop has no limit, so it hammers the gateway when the network is down. I cap the wait at 30 " +
        "seconds and add a little randomness, so that not every client comes back at the same moment."

private val OUTPUT = (1..14).joinToString("\n") { "line $it" }
