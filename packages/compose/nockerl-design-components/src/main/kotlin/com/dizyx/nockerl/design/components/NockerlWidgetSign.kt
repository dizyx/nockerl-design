package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/**
 * What stands in front of a row of a widget, or above a column. Each kind has a size of its own, the same one in every card.
 * It is gray, or it has the color of the state of its row.
 */
@Immutable
sealed interface NockerlWidgetSign {
    /** Two or three letters. */
    data class Letters(
        val letters: String,
    ) : NockerlWidgetSign

    /** An icon. */
    data class Icon(
        val icon: ImageVector,
    ) : NockerlWidgetSign

    /** Something with colors of its own, such as a [NockerlProductMark]. It gets a square of 22. */
    data class Picture(
        val content: @Composable () -> Unit,
    ) : NockerlWidgetSign

    /**
     * A word that a server has sent, such as "rocket". The `sign` of the [NockerlWidget] around it makes one of the others
     * out of it. A word that nobody knows is not there, and leaves no room.
     */
    data class Word(
        val word: String,
    ) : NockerlWidgetSign
}

/** Makes a sign out of a word. The [NockerlWidget] around has it from the app. */
internal val LocalWidgetSigns = compositionLocalOf<(word: String) -> NockerlWidgetSign?> { { null } }

/** What there is to draw. A word is what the app makes out of it, or nothing. */
@Composable
internal fun NockerlWidgetSign?.known(): NockerlWidgetSign? =
    if (this is NockerlWidgetSign.Word) {
        LocalWidgetSigns.current(word)?.takeUnless { it is NockerlWidgetSign.Word }
    } else {
        this
    }

/**
 * Draws one that is [known].
 *
 * @param icon how large an icon is.
 */
@Composable
internal fun WidgetSign(
    sign: NockerlWidgetSign,
    ink: Color,
    icon: Dp = 18.dp,
) = when (sign) {
    is NockerlWidgetSign.Letters ->
        Text(sign.letters, color = ink, softWrap = false, maxLines = 1, style = cardWords())

    is NockerlWidgetSign.Icon ->
        Icon(sign.icon, contentDescription = null, Modifier.size(icon.grownWith(LETTERS)), tint = ink)

    is NockerlWidgetSign.Picture ->
        Box(Modifier.size(PICTURE.grownWith(LETTERS)), contentAlignment = Alignment.Center) {
            CompositionLocalProvider(LocalContentColor provides ink, content = sign.content)
        }

    is NockerlWidgetSign.Word -> Unit
}

private val PICTURE = 22.dp
private val LETTERS = 14.sp
