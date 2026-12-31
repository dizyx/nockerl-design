package com.dizyx.nockerl.design.components

import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors

/**
 * What stands in a message of the inbox. A long one shows its first twelve lines, and a button below them shows the rest.
 * While the app still loads it, there are three gray lines.
 *
 * @param about the name of the message, for whoever hears "Show all".
 */
@Composable
internal fun InboxWords(
    about: String,
    words: (@Composable () -> Unit)?,
    modifier: Modifier = Modifier,
) = Becomes(what = words == null, modifier = modifier) {
    val style =
        MaterialTheme.typography.bodyLarge
            .copy(fontSize = 16.sp, lineHeight = 24.sp, fontWeight = FontWeight.Light)
            .withFullLines()
    if (words == null) {
        GrayLines(said = "Loading the message")
    } else {
        CompositionLocalProvider(
            LocalTextStyle provides style,
            LocalContentColor provides LocalNockerlColors.current.onCard,
        ) { MessageNote(line = style.lineInDp(), about = about, most = 12, isWarm = false, content = words) }
    }
}
