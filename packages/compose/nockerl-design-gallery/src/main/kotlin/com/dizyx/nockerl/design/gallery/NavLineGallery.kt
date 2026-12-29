package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.wrapContentHeight
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.airbnb.android.showkase.annotation.ShowkaseComposable
import com.dizyx.nockerl.design.components.NockerlBanner
import com.dizyx.nockerl.design.components.NockerlChatInput
import com.dizyx.nockerl.design.components.NockerlMessage
import com.dizyx.nockerl.design.components.NockerlMessageFrom.AGENT
import com.dizyx.nockerl.design.components.NockerlMessageFrom.USER
import com.dizyx.nockerl.design.components.NockerlMessageStatus.SENT
import com.dizyx.nockerl.design.components.NockerlMessageStatus.WORKING
import com.dizyx.nockerl.design.components.NockerlNavGroup
import com.dizyx.nockerl.design.components.NockerlNavLine
import com.dizyx.nockerl.design.components.NockerlNavMark.ASKS
import com.dizyx.nockerl.design.components.NockerlNavMark.FAILED
import com.dizyx.nockerl.design.components.NockerlNavMark.NEW
import com.dizyx.nockerl.design.components.NockerlNavStop
import com.dizyx.nockerl.design.components.NockerlToolCard
import com.dizyx.nockerl.design.components.NockerlToolFamily.SHELL_FS
import com.dizyx.nockerl.design.components.NockerlToolStatus.DONE
import com.dizyx.nockerl.design.components.NockerlToolStatus.RUNNING
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlSize

/** The frame of an app, on a tablet, on a foldable that is open, and on a phone. The rings stand still in a picture. */
@ShowkaseComposable(name = "NavLine · 1280dp", group = GROUP, widthDp = TABLET)
@Preview(widthDp = TABLET, heightDp = 800)
@Composable
fun GalleryNavLineTablet() = Greenhouse(TABLET, 800)

@ShowkaseComposable(name = "NavLine · 800dp", group = GROUP, widthDp = 800)
@Preview(widthDp = 800, heightDp = TABLET)
@Composable
fun GalleryNavLineTabletUpright() = Greenhouse(800, TABLET)

@ShowkaseComposable(name = "NavLine · 850dp", group = GROUP, widthDp = FOLDABLE)
@Preview(widthDp = FOLDABLE, heightDp = 880)
@Composable
fun GalleryNavLineFoldable() = Greenhouse(FOLDABLE, 880)

/** Across the top, where a line at the side would take too much from the page. */
@ShowkaseComposable(name = "NavLine · 411dp", group = GROUP)
@Preview(heightDp = 860)
@Composable
fun GalleryNavLinePhone() = Greenhouse(411, 860)

/** A project with only one session, as most of them are: its own sign stands for that one, too. */
@ShowkaseComposable(name = "NavLine · One session", group = GROUP)
@Preview(heightDp = 360)
@Composable
fun GalleryNavLineOneSession() =
    NockerlNavLine(
        open = Project.id,
        onOpen = {},
        project = Project,
        modifier = Modifier.size(411.dp, 360.dp),
        others = Others,
        places = Places,
        animateBackground = false,
        insets = WindowInsets(0),
    ) { Chat(Project.name) { Messages(few = true) } }

/** The names stand beside the page here, because there is room for both. */
@ShowkaseComposable(name = "NavLine · Names 1280dp", group = GROUP, widthDp = TABLET)
@Preview(widthDp = TABLET, heightDp = 800)
@Composable
fun GalleryNavLineNames() = Greenhouse(TABLET, 800, defaultOut = true)

/** Two peaks are two pages: a chat, and beside it what it is about. */
@ShowkaseComposable(name = "NavLine · Two pages 1280dp", group = GROUP, widthDp = TABLET)
@Preview(widthDp = TABLET, heightDp = 800)
@Composable
fun GalleryNavLineTwoPages() = Greenhouse(TABLET, 800, beside = "inbox")

@Composable
internal fun Greenhouse(
    width: Int,
    height: Int,
    defaultOut: Boolean = false,
    beside: String? = null,
) = NockerlNavLine(
    open = "main",
    onOpen = {},
    project = Project,
    modifier = Modifier.size(width.dp, height.dp),
    sessions = Sessions,
    others = Others,
    places = Places,
    groups = Groups,
    onNew = {},
    beside = beside,
    defaultOut = defaultOut,
    animateBackground = false,
    insets = WindowInsets(0),
) { id ->
    if (id == "inbox") return@NockerlNavLine Inbox()
    // Beside the chat there is room for its name.
    if (width == TABLET && beside == null) Title("Main", Project.name)
    Chat("Main") { Messages() }
}

@Composable
private fun Inbox() =
    Column(Modifier.padding(24.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        val colors = LocalNockerlColors.current
        Text("Inbox", color = colors.onCard, style = MaterialTheme.typography.headlineLarge)
        for ((title, text) in Letters) NockerlBanner(text, title = title)
    }

@Composable
private fun Title(
    name: String,
    project: String,
) {
    val colors = LocalNockerlColors.current
    Column(Modifier.padding(start = 32.dp, top = 24.dp)) {
        Text(
            text = name,
            color = colors.onCanvas,
            style = MaterialTheme.typography.displayLarge.copy(fontWeight = FontWeight.ExtraLight),
        )
        Text(project, color = colors.onCanvasMuted, style = MaterialTheme.typography.bodyMedium)
    }
}

/** A chat that somebody has scrolled to its end, and the message box above it. */
@Composable
private fun Chat(
    name: String,
    messages: @Composable ColumnScope.() -> Unit,
) = Box(Modifier.fillMaxSize().clipToBounds(), contentAlignment = Alignment.BottomCenter) {
    Column(
        modifier =
            Modifier
                .padding(horizontal = 12.dp)
                .widthIn(max = NockerlSize.chatBubbleMax)
                .wrapContentHeight(Alignment.Bottom, unbounded = true)
                .padding(bottom = 96.dp),
        content = messages,
    )
    NockerlChatInput(
        value = "",
        onValueChange = {},
        onSend = {},
        onMic = {},
        modifier = Modifier.padding(horizontal = 12.dp, vertical = 16.dp),
        placeholder = "Message $name",
        onAttach = {},
        onStop = {},
    )
}

@Composable
private fun Messages(few: Boolean = false) {
    if (!few) {
        NockerlMessage(USER, status = SENT, meta = listOf("2:58 PM")) { Text("What is left for the winter?") }
        NockerlMessage(AGENT, onCopy = {}, meta = listOf("2:59 PM", "Large 2.1", "12s")) {
            Text(
                "Two things. The lamps at the back still follow the sun of last summer, and nobody has tried what " +
                    "happens when the power fails at night.",
            )
            Text(
                "I would begin with the lamps. The times for them stand in one file, and the weather is there already.",
            )
        }
        NockerlMessage(USER, status = SENT, meta = listOf("3:02 PM")) { Text("Good. Give the lamps to Builder 1.") }
        NockerlMessage(AGENT, onCopy = {}, meta = listOf("3:02 PM", "Large 2.1", "3s")) {
            Text("Builder 1 has them. It runs all tests first.")
        }
        NockerlMessage(USER, status = SENT, meta = listOf("3:12 PM")) {
            Text("The heating came on at noon yesterday. Can you look?")
        }
        NockerlMessage(AGENT, onCopy = {}, meta = listOf("3:13 PM", "Large 2.1", "41s")) {
            Text("I look at the log of yesterday first.")
            NockerlToolCard("Read", FileIcon, line = "heating.ts", family = SHELL_FS, status = DONE, time = "0.3s")
            NockerlToolCard("Bash", TerminalIcon, line = LOG, family = SHELL_FS, status = DONE, time = "4.2s")
            Text(
                "The sensor at the door said -40 for two minutes, and the heating believed it. One wrong value is " +
                    "enough today. Shall it wait for three in a row?",
            )
        }
    }
    NockerlMessage(USER, status = SENT, meta = listOf("3:17 PM")) { Text("Yes. And write a test for it.") }
    NockerlMessage(AGENT, status = WORKING) {
        Text(
            "It waits for three in a row now, and throws away everything below -30. The test gives it the log of " +
                "yesterday,",
        )
        NockerlToolCard(
            "Bash",
            TerminalIcon,
            line = "bun test heating",
            family = SHELL_FS,
            status = RUNNING,
            time = "6s",
        )
    }
}

private val Letters =
    listOf(
        "Builder 2 wants to push to main" to "Greenhouse, 2 minutes ago",
        "Which city?" to "Weather, 18 minutes ago",
        "The leak is at the lower valve" to "Pond, 1:20 PM",
    )

private const val LOG = "bun run log --day yesterday"

private val Project = NockerlNavStop("greenhouse", "Greenhouse")

private val Sessions =
    listOf(
        NockerlNavStop("main", "Main", works = true, time = "now"),
        NockerlNavStop("pm", "PM", time = "9:40 AM"),
        NockerlNavStop("b1", "Builder 1", works = true, says = "Runs all tests", time = "6m"),
        NockerlNavStop("b2", "Builder 2", mark = ASKS, says = "Wants to push to main", time = "2m"),
        NockerlNavStop("review", "Review", mark = NEW, says = "Two things to look at", time = "2:48 PM"),
        NockerlNavStop("night", "Night", time = "6:12 AM"),
    )

private val Others =
    listOf(
        NockerlNavStop("watering", "Watering", works = true, time = "12m"),
        NockerlNavStop("weather", "Weather", works = true, mark = ASKS, says = "Which city?", time = "18m"),
        NockerlNavStop("pond", "Pond", mark = FAILED, says = "No connection", time = "1:20 PM"),
    )

private val Groups =
    listOf(
        NockerlNavGroup(
            "Garden",
            listOf(Project) + Others + stops("Seeds", "Compost", "Bees", "Tools", "Shop", "Path"),
        ),
        NockerlNavGroup("House", stops("Kitchen", "Roof", "Heating", "Windows")),
        NockerlNavGroup("Boat", stops("Sails", "Engine")),
    )

private fun stops(vararg names: String) = names.map { NockerlNavStop(it.lowercase(), it) }

private val Places =
    listOf(
        NockerlNavStop(
            id = "inbox",
            name = "Inbox",
            icon =
                thin(
                    "M22 12h-6l-2 3h-4l-2-3H2M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89" +
                        "A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z",
                ),
            count = 3,
        ),
        NockerlNavStop("tasks", "Tasks", icon = thin("m3 17 2 2 4-4M3 7l2 2 4-4M13 6h8M13 12h8M13 18h8")),
        NockerlNavStop(
            id = "files",
            name = "Files",
            icon =
                thin(
                    "M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4" +
                        "a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z",
                ),
        ),
        NockerlNavStop(
            id = "cluster",
            name = "Cluster",
            icon =
                thin(
                    "M17 16h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1Z" +
                        "M3 16h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1Z" +
                        "M10 2h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1Z" +
                        "M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3M12 12V8",
                ),
        ),
        NockerlNavStop(
            id = "settings",
            name = "Settings",
            icon =
                thin("M14 17H5M19 7h-9M20 17a3 3 0 1 1-6 0a3 3 0 1 1 6 0ZM10 7a3 3 0 1 1-6 0a3 3 0 1 1 6 0Z"),
        ),
    )

private fun thin(path: String): ImageVector = drawing(path, thick = 1.5f)
