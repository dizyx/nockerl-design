package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.State
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.hideFromAccessibility
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors

/**
 * A search in the head of something. A magnifier at its end goes to its beginning and gets cyan, a field takes the place of
 * everything else, and an x ends it again. The inbox and the head of a page have the same one. Where all of that stands is
 * up to the head.
 *
 * @property words what somebody looks for. Without them, nobody searches.
 * @property label what a screen reader calls the magnifier and the field.
 * @property onSearch hears each letter, and `null` when it is over. Without it, there is no magnifier.
 */
@Stable
internal class HeadSearch(
    val words: String?,
    val label: String,
    val onSearch: ((String?) -> Unit)?,
    private val at: State<Float>,
    private val keys: SearchKeys,
) {
    val isOn: Boolean get() = words != null

    /** 0 is a head as it always is, and 1 is one with the field. */
    val part: Float get() = at.value

    /** Whether one sees anything of the field, and anything of the rest. */
    val hasField: Boolean get() = isOn || keys.isField
    val hasRest: Boolean get() = keys.isRest

    /** For whatever stands where the field comes. */
    fun Modifier.leaves(): Modifier = graphicsLayer { alpha = 1f - rises(part, 0f, 0.5f) }

    /** For the field, and for an x that comes along with it. */
    fun Modifier.comes(): Modifier = graphicsLayer { alpha = rises(part, 0.3f, 1f) }

    /** For the head itself. */
    fun Modifier.holdsSearch(): Modifier = onFocusChanged { if (isOn) keys.isInside = it.hasFocus }

    /** The cyan comes along with its way to the beginning. */
    @Composable
    fun Magnifier(
        ink: Color,
        modifier: Modifier = Modifier,
    ) {
        val cyan = if (keys.isField) rises(part, 0f, 1f) else 0f
        // In front of the field it is only a sign, and the field has the same name.
        val said =
            if (isOn) {
                Modifier.clearAndSetSemantics {
                    contentDescription = label
                    hideFromAccessibility()
                }
            } else {
                Modifier
            }
        SearchButton(
            sign = SearchSign,
            label = label,
            size = MAGNIFIER,
            modifier = modifier.focusRequester(keys.magnifier).then(said),
            ink = lerp(ink, LocalNockerlColors.current.accentPrimary, cyan),
        ) { if (!isOn) onSearch?.invoke("") }
    }

    @Composable
    fun Field(
        ink: Color,
        modifier: Modifier = Modifier,
    ) {
        val search = words.orEmpty()
        val keyboard = LocalSoftwareKeyboardController.current
        var text by remember { mutableStateOf(TextFieldValue(search, TextRange(search.length))) }
        // The app has another one, for example the one from before the screen was made anew. Then it goes on behind that.
        if (text.text != search) text = TextFieldValue(search, TextRange(search.length))
        val style = MaterialTheme.typography.headlineSmall
        BasicTextField(
            value = text,
            onValueChange = {
                text = it
                if (it.text != search) onSearch?.invoke(it.text)
            },
            modifier =
                modifier
                    .comes()
                    .fillMaxWidth()
                    .focusRequester(keys.field)
                    .semantics { contentDescription = label },
            enabled = isOn,
            textStyle = style.copy(ink, fontSize = 24.sp, lineHeight = 28.sp, fontWeight = FontWeight.ExtraLight),
            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
            // What he looks for is there already with each letter, so this only takes the keyboard out of the way.
            keyboardActions = KeyboardActions(onSearch = { keyboard?.hide() }),
            singleLine = true,
            cursorBrush = SolidColor(LocalNockerlColors.current.accentPrimary),
            decorationBox = {
                // A finger hits more than the letters.
                Box(Modifier.heightIn(min = HEAD_BUTTON), Alignment.CenterStart) { it() }
            },
        )
    }

    /** Ends the search. An app that has an x in its head anyway says what that does otherwise. */
    @Composable
    fun Cross(
        ink: Color,
        modifier: Modifier = Modifier,
        closes: String = "",
        onClose: (() -> Unit)? = null,
    ) = SearchButton(
        sign = ThinCrossSign,
        label = if (isOn || onClose == null) "Close the search" else closes,
        size = HEAD_CROSS,
        modifier = if (onClose == null) modifier.comes() else modifier,
        ink = ink,
    ) { if (isOn) onSearch?.invoke(null) else onClose?.invoke() }
}

/** Escape ends a search from anywhere in here. */
internal fun Modifier.endsSearch(
    words: String?,
    onSearch: ((String?) -> Unit)?,
): Modifier =
    onKeyEvent {
        val ends = words != null && it.key == Key.Escape
        if (ends && it.type == KeyEventType.KeyDown) onSearch?.invoke(null)
        ends
    }

/** Where the keyboard goes, and what has been there. */
@Stable
internal class SearchKeys(
    at: State<Float>,
) {
    val isField by derivedStateOf { at.value > 0f }
    val isRest by derivedStateOf { at.value < 0.5f }
    val field = FocusRequester()
    val magnifier = FocusRequester()

    /** Whether the keyboard was in the head at the end of the search. */
    var isInside = false
}

@Composable
internal fun rememberHeadSearch(
    words: String?,
    label: String,
    onSearch: ((String?) -> Unit)?,
): HeadSearch {
    val isOn = words != null
    val at = animateFloatAsState(if (isOn) 1f else 0f, SEARCH_GOES, label = "nockerlHeadSearch")
    val keys = remember(at) { SearchKeys(at) }
    LaunchedEffect(isOn) {
        if (isOn) {
            keys.field.requestFocus()
        } else if (keys.isInside) {
            // Whoever has gone somewhere else meanwhile stays there. And where nobody can search any more, there is none.
            keys.isInside = false
            if (onSearch != null) keys.magnifier.requestFocus()
        }
    }
    GoesBack(isOn) { onSearch?.invoke(null) }
    return HeadSearch(words, label, onSearch, at, keys)
}

@Composable
internal fun SearchButton(
    sign: ImageVector,
    label: String,
    size: Dp,
    modifier: Modifier = Modifier,
    ink: Color = LocalNockerlColors.current.onCardMuted,
    onClick: () -> Unit,
) = NockerlIconButton(
    icon = sign,
    contentDescription = label,
    onClick = onClick,
    modifier = modifier,
    tint = ink,
    size = HEAD_BUTTON,
    iconSize = size,
)

/** A finger has this much on every button there. */
internal val HEAD_BUTTON = 48.dp

/** How large the magnifier is, and an x. */
internal val MAGNIFIER = 21.dp
private val HEAD_CROSS = 22.dp
private val SEARCH_GOES = spring<Float>(dampingRatio = 0.9f, stiffness = 380f, visibilityThreshold = 0.001f)
