package com.dizyx.nockerl.design.gallery

import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CleaningServices
import androidx.compose.material.icons.filled.CloseFullscreen
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.tooling.preview.Preview
import com.airbnb.android.showkase.annotation.ShowkaseComposable
import com.dizyx.nockerl.design.components.NockerlMessage
import com.dizyx.nockerl.design.components.NockerlMessageFrom.AGENT
import com.dizyx.nockerl.design.components.NockerlMessageFrom.USER
import com.dizyx.nockerl.design.components.NockerlMessageStatus
import com.dizyx.nockerl.design.components.NockerlSystemLine

/** Lines from the system between messages: with a sign, without one, and one that is too long for a phone. */
@ShowkaseComposable(name = "SystemLine · Between messages", group = GROUP)
@Preview
@Composable
fun GallerySystemLine() = LinesBetweenMessages()

@ShowkaseComposable(name = "SystemLine · Between messages 850dp", group = GROUP, widthDp = FOLDABLE)
@Preview(widthDp = FOLDABLE)
@Composable
fun GallerySystemLineFoldable() = LinesBetweenMessages()

@ShowkaseComposable(name = "SystemLine · Between messages 1280dp", group = GROUP, widthDp = TABLET)
@Preview(widthDp = TABLET)
@Composable
fun GallerySystemLineTablet() = LinesBetweenMessages()

@Composable
private fun LinesBetweenMessages() {
    ChatStage {
        NockerlMessage(from = AGENT) { Text("All 48 tests pass again.") }
        NockerlSystemLine(text = "Context compacted", icon = Icons.Filled.CloseFullscreen)
        NockerlMessage(from = USER, status = NockerlMessageStatus.SENT) { Text("Then commit it.") }
        NockerlSystemLine(text = "Context cleared", icon = Icons.Filled.CleaningServices)
        NockerlSystemLine(text = "Session resumed")
        NockerlSystemLine(
            text = "Context compacted, because the conversation had become too long for the model",
            icon = Icons.Filled.CloseFullscreen,
        )
    }
}
