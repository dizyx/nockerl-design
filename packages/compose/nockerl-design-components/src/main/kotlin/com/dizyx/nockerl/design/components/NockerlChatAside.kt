package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.text
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlMotionDuration
import com.dizyx.nockerl.design.tokens.NockerlMotionEasing

/**
 * **A few quiet words at the end of the empty field** of a [NockerlChatInput]: something that is good to know before
 * somebody writes, like "No ZDR" in a chat where the provider may keep what it gets. They go with the first letter and
 * come back when the field is empty again.
 */
@Immutable
data class NockerlChatAside(
    /** Two or three words. They always stand there whole, and the placeholder ends in front of them. */
    val words: String,
    /** A sign in front of them. */
    val icon: ImageVector? = null,
    /** What a screen reader says for them when it comes to the field. Without it, it reads the [words]. */
    val label: String? = null,
)

/**
 * The words over the end of the field. They are no button, so a tap on them goes to the field.
 *
 * @param isSeen whether the field is empty.
 */
@Composable
internal fun AsideOverField(
    aside: NockerlChatAside,
    isSeen: Boolean,
    enabled: Boolean,
) {
    val quick = tween<Float>(NockerlMotionDuration.fastMs, easing = NockerlMotionEasing.standard)
    val seen by animateFloatAsState(if (isSeen) 1f else 0f, quick, label = "aside")
    AsideWords(
        aside = aside,
        modifier =
            Modifier
                // The placeholder says them.
                .clearAndSetSemantics {}
                .padding(end = BEFORE_END)
                .graphicsLayer { alpha = if (enabled) seen else seen * DISABLED_ALPHA },
    )
}

/**
 * The placeholder of a field with an [aside], and the room for that. It has one line, and a screen reader hears both with
 * the field.
 *
 * The words themselves cannot stand in here: a placeholder is gone at once with the first letter, and they go slowly.
 */
@Composable
internal fun PlaceholderBeside(
    aside: NockerlChatAside,
    placeholder: String,
) {
    val said = AnnotatedString("$placeholder, ${aside.label ?: aside.words}")
    Row(
        modifier = Modifier.clearAndSetSemantics { text = said },
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            text = placeholder,
            modifier = Modifier.weight(1f),
            color = LocalNockerlColors.current.onChromeMuted,
            overflow = TextOverflow.Ellipsis,
            maxLines = 1,
        )
        Spacer(Modifier.width(BEFORE_WORDS + BEFORE_END - FIELD_SIDE))
        AsideWords(aside, Modifier.alpha(0f))
    }
}

@Composable
private fun AsideWords(
    aside: NockerlChatAside,
    modifier: Modifier,
) {
    val gray = LocalNockerlColors.current.onChromeMuted
    Row(
        modifier = modifier,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (aside.icon != null) Icon(aside.icon, contentDescription = null, Modifier.size(14.dp.grown()), tint = gray)
        Text(
            text = aside.words,
            color = gray,
            maxLines = 1,
            softWrap = false,
            style = MaterialTheme.typography.labelMedium,
        )
    }
}

/** How far before the end of the field the words end. With the 4 behind that, it is 12 to the round button. */
private val BEFORE_END = 8.dp

/** Between the end of the placeholder and the words. */
private val BEFORE_WORDS = 12.dp

/** So much a field of Material keeps free at its side. */
private val FIELD_SIDE = 16.dp
