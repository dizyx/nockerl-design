package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.airbnb.android.showkase.annotation.ShowkaseComposable
import com.dizyx.nockerl.design.components.NockerlFacetedBackground
import com.dizyx.nockerl.design.components.NockerlIconButton
import com.dizyx.nockerl.design.components.NockerlListItemRow
import com.dizyx.nockerl.design.components.NockerlNavLine
import com.dizyx.nockerl.design.components.NockerlPane
import com.dizyx.nockerl.design.components.NockerlProjectPage
import com.dizyx.nockerl.design.tokens.LocalNockerlColors

/** In a wide window, the tasks stand beside the chat, and not in the pill. */
@ShowkaseComposable(name = "ProjectPage · 1280dp", group = GROUP, widthDp = TABLET)
@Preview(widthDp = TABLET, heightDp = 800)
@Composable
fun GalleryProjectPageTablet() = GreenhouseInApp(TABLET, 800, tool = "tasks")

/** Here a tap on the tasks brings the same from below. */
@ShowkaseComposable(name = "ProjectPage · 850dp", group = GROUP, widthDp = 850)
@Preview(widthDp = 850, heightDp = 880)
@Composable
fun GalleryProjectPageFoldable() = GreenhouseInApp(850, 880)

@ShowkaseComposable(name = "ProjectPage · 443dp", group = GROUP, widthDp = 443)
@Preview(widthDp = 443, heightDp = 970)
@Composable
fun GalleryProjectPagePhone() = GreenhouseInApp(443, 970)

/** The card alone, with each of its pages, and with something of one that is open itself. */
@ShowkaseComposable(name = "Pane · 1280dp", group = GROUP, widthDp = TABLET)
@Preview(widthDp = TABLET, heightDp = 480)
@Composable
fun GalleryPane() =
    NockerlFacetedBackground(animate = false) {
        Row(Modifier.padding(16.dp), Arrangement.spacedBy(16.dp)) {
            Pane("tasks", Modifier.weight(1f))
            Pane("files", Modifier.weight(1f))
            Pane("tasks", Modifier.weight(1f), back = "Tasks")
        }
    }

@Composable
private fun Pane(
    open: String,
    modifier: Modifier,
    back: String? = null,
) = NockerlPane(
    pages = GreenhouseTools,
    open = open,
    modifier = modifier,
    onDismiss = {},
    back = back,
    onBack = {},
    actions = { if (open == "tasks" && back == null) NewTask() },
) { id, end -> if (back == null) GreenhouseTool(id, end) else OneTask(end) }

/** The project in its app, with the line around it. */
@Composable
internal fun GreenhouseInApp(
    width: Int,
    height: Int,
    tool: String? = null,
    onTool: (String?) -> Unit = {},
) = NockerlNavLine(
    projects = Projects,
    open = "greenhouse",
    onOpen = {},
    modifier = Modifier.size(width.dp, height.dp),
    places = Places,
    groups = Groups,
    onAdd = {},
    animateBackground = false,
    insets = WindowInsets(0),
) {
    NockerlProjectPage(
        name = "Greenhouse",
        sessions = GreenhouseSessions,
        open = "main",
        onOpen = {},
        onAdd = {},
        onHold = {},
        tools = GreenhouseTools,
        tool = tool,
        onTool = onTool,
        toolPage = { id, end -> GreenhouseTool(id, end) },
        actions = { NewTask() },
        insets = WindowInsets(0),
    ) { _, _ -> GreenhouseChat() }
}

@Composable
private fun NewTask() = NockerlIconButton(PlusIcon, "New task", onClick = {}, iconSize = 22.dp)

/** What stands in the pane. */
@Composable
internal fun GreenhouseTool(
    id: String,
    end: Dp,
) = LazyColumn(contentPadding = PaddingValues(bottom = end)) {
    items(if (id == "tasks") Tasks else Files) { (name, says, sign) ->
        InPane(name, says, sign)
        HorizontalDivider(color = LocalNockerlColors.current.divider)
    }
}

@Composable
private fun InPane(
    name: String,
    says: String,
    sign: ImageVector,
) {
    val colors = LocalNockerlColors.current
    NockerlListItemRow(
        leadingMark = { Icon(sign, contentDescription = null, Modifier.size(20.dp), tint = colors.onCardMuted) },
        modifier = Modifier.padding(horizontal = 12.dp, vertical = 12.dp),
    ) {
        Column(Modifier.weight(1f)) {
            Text(name, color = colors.onCard, style = MaterialTheme.typography.bodyLarge)
            Text(says, color = colors.onCardMuted, style = MaterialTheme.typography.bodySmall)
        }
    }
}

@Composable
private fun OneTask(end: Dp) =
    Column(Modifier.fillMaxWidth().padding(start = 12.dp, end = 12.dp, bottom = end), Arrangement.spacedBy(12.dp)) {
        val type = MaterialTheme.typography
        Text("A new sensor for the door", style = type.headlineMedium.copy(fontWeight = FontWeight.ExtraLight))
        Text(
            "The old one says -40 when it rains. A new one costs 12, and it has to be there before the first frost.",
            style = type.bodyLarge.copy(fontWeight = FontWeight.Light),
        )
    }

private val PlusIcon = drawing("M5 12h14M12 5v14", thick = 1.5f)
private val FolderIcon =
    drawing("M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z")

private val Tasks =
    listOf(
        Triple("The heating believes a broken sensor", "3 of 5 steps", TerminalIcon),
        Triple("Water the tomatoes by the weather", "6 of 9 steps", TerminalIcon),
        Triple("A new sensor for the door", "Not begun", ClockIcon),
        Triple("Which beans have room beside the wall in spring", "Not begun", ClockIcon),
    )
private val Files =
    listOf(
        Triple("sensors", "2 files", FolderIcon),
        Triple("heating", "4 files", FolderIcon),
        Triple("README.md", "1 KB", FileIcon),
    )
