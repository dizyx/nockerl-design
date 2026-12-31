package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.layout.onPlaced
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors

/**
 * The search in the filter: only a sign and words on the card, without a field around them. Enter takes the first one that
 * fits.
 *
 * @param isAlone it has come in place of the names, and has all of their room.
 */
@Composable
internal fun FindField(
    holds: FilterHolds,
    placeholder: String,
    isAlone: Boolean,
    modifier: Modifier = Modifier,
) {
    val (state, focus) = holds.state to holds.focus
    val colors = LocalNockerlColors.current
    val here = remember { FocusRequester() }
    val words = state.words.orEmpty()
    var text by remember { mutableStateOf(TextFieldValue(words, TextRange(words.length))) }
    // Somebody has typed the first letter beside it. Then it goes on behind that.
    if (text.text != words) text = TextFieldValue(words, TextRange(words.length))
    val style = lightStyle(16.sp, 24.sp).copy(color = colors.onChrome)
    val muted = rememberUpdatedState(colors.onChromeMuted)
    Row(
        modifier.height(FINGER_HIGH).onPlaced { holds.field = it },
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        FilterArt(SearchSign, FILTER_SIGN, muted)
        BasicTextField(
            value = text,
            onValueChange = {
                text = it
                if (it.text != words) state.search(it.text)
            },
            modifier =
                (if (isAlone) Modifier.weight(1f) else Modifier.width(FIND_WIDE.grownWith(16.sp)))
                    .focusRequester(here)
                    .onFocusChanged {
                        focus.hasFind(it.isFocused)
                        if (it.isFocused && !state.isSearching) state.search("")
                    }.semantics { contentDescription = "Find a project" },
            enabled = state.isOpen,
            textStyle = style.withFullLines(),
            keyboardOptions =
                KeyboardOptions(KeyboardCapitalization.None, autoCorrectEnabled = false, imeAction = ImeAction.Done),
            keyboardActions = KeyboardActions(onDone = { state.chooseFound() }),
            singleLine = true,
            cursorBrush = SolidColor(colors.accentPrimary),
            decorationBox = { field ->
                Box(contentAlignment = Alignment.CenterStart) {
                    if (words.isEmpty()) FilterWords(placeholder, style, muted)
                    field()
                }
            },
        )
    }
    LaunchedEffect(focus.goesToFind) { if (focus.goesToFind) here.requestFocus() }
    DisposableEffect(focus) { onDispose { focus.hasFind(false) } }
}

/** A sign alone, for a finger: it brings the search, or takes it away. */
@Composable
internal fun FindButton(
    isSearching: Boolean,
    onClick: () -> Unit,
) = NockerlIconButton(
    icon = if (isSearching) CloseSign else SearchSign,
    contentDescription = if (isSearching) "Back" else "Find a project",
    onClick = onClick,
    tint = LocalNockerlColors.current.onChromeMuted,
    size = FINGER_HIGH,
    iconSize = FILTER_SIGN,
)

/** What one sees of the words beside the name of the last group. */
private val FIND_WIDE = 76.dp
