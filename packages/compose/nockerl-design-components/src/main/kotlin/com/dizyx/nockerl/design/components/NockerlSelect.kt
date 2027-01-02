package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.LocalIndication
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.disabled
import androidx.compose.ui.semantics.error
import androidx.compose.ui.semantics.hideFromAccessibility
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.progressBarRangeInfo
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlBorder
import com.dizyx.nockerl.design.tokens.NockerlBorderOpacity
import com.dizyx.nockerl.design.tokens.NockerlControlShape
import com.dizyx.nockerl.design.tokens.Space
import com.dizyx.nockerl.design.tokens.nockerlRecessedSurface

/**
 * What a closed [NockerlSelect] says when an option is chosen.
 *
 * @property label the words that count, like the name of the model.
 * @property note where it comes from, in gray behind them: "from the project". When there is too little room, it is cut off
 *   first.
 */
@Immutable
data class NockerlSelectChosen(
    val label: String,
    val note: String? = null,
)

/**
 * A **select:** one out of a few things, from a list that opens at a field. The name of the field stands above it, and stays
 * there.
 *
 * ```
 * NockerlSelect(
 *     label = "Model",
 *     options = models,
 *     selected = model,
 *     onSelect = { model = it },
 *     optionLabel = { it.name },
 *     optionSecondary = { it.about },
 * )
 * ```
 *
 * - **The list is as wide as its names need,** and at least as wide as the field. It gets no wider than 360dp, or than the
 *   field when that is wider. A longer name goes on in a second line, so nothing is cut off.
 * - **It stands below the field,** or above it when it has more room there, and never covers the name or the line of help.
 *   When it has too little room it scrolls, and it begins where the chosen one is.
 * - **The chosen one** has an outline, and a check at its end.
 * - **An option can say more than its name:** a sign before it, a second line, and other words for the closed field, for an
 *   option like "As the project".
 * - **While the options are on their way,** [isLoading] puts a ring in the place of the arrow. When they did not come,
 *   [errorText] says why, and [onRetry] lets somebody try it again.
 * - **With a keyboard,** the arrows, Home, End and the first letters of a name go through the list.
 *
 * @param T what somebody chooses.
 * @param label the name above the field.
 * @param options what there is, in order. Without any, nothing opens.
 * @param selected the chosen one. With `null` the field shows the [placeholder].
 * @param onSelect somebody has chosen this one. The list closes by itself.
 * @param optionLabel the name of an option.
 * @param modifier for the whole select, usually `Modifier.fillMaxWidth()`.
 * @param placeholder what the field says while nothing is chosen, like "Loading the models".
 * @param enabled with `false` it is dimmed, and nobody can open it.
 * @param optionIcon a sign before the name, in the open list only.
 * @param optionSecondary a second line below the name, in the open list only.
 * @param optionWhenChosen what the closed field says when this option is chosen. Without it, that is its name.
 * @param optionEnabled whether an option can be chosen. `false` dims the row, skips it with the keyboard, and marks it disabled for a screen reader.
 * @param helperText a line below the field that helps with choosing.
 * @param errorText what went wrong. It stands in the place of [helperText], in red, and the field gets a red edge.
 * @param isLoading the options are on their way. Nobody can open the list then, and what is chosen stays.
 * @param onRetry a small button "Retry" at the end of the [errorText]. It is only there together with it.
 * @param quiet for a place that already has a ground of its own, such as the lower line of a [NockerlTextArea]. Closed,
 *   it is only the chosen words, their note, and a small arrow, with no ground, edge, visible label, or line below.
 */
@Composable
fun <T> NockerlSelect(
    label: String,
    options: List<T>,
    selected: T?,
    onSelect: (T) -> Unit,
    optionLabel: (T) -> String,
    modifier: Modifier = Modifier,
    placeholder: String = "Select…",
    enabled: Boolean = true,
    optionIcon: (T) -> ImageVector? = { null },
    optionSecondary: (T) -> String? = { null },
    optionWhenChosen: (T) -> NockerlSelectChosen? = { null },
    optionEnabled: (T) -> Boolean = { true },
    helperText: String? = null,
    errorText: String? = null,
    isLoading: Boolean = false,
    onRetry: (() -> Unit)? = null,
    quiet: Boolean = false,
) {
    val canOpen = enabled && !isLoading && options.isNotEmpty()
    var hasOpened by remember { mutableStateOf(false) }
    val isOpen = hasOpened && canOpen
    // A list that had to close does not come back by itself.
    LaunchedEffect(canOpen) { if (!canOpen) hasOpened = false }
    var wide by remember { mutableIntStateOf(0) }
    val placing = rememberMenuPlacing(isOfField = !quiet)
    val field = remember { FocusRequester() }
    val look =
        SelectLook(
            chosen = selected?.let { optionWhenChosen(it) ?: NockerlSelectChosen(optionLabel(it)) },
            placeholder = placeholder,
            errorText = errorText,
            enabled = enabled,
            canOpen = canOpen,
            isOpen = isOpen,
            isLoading = isLoading,
        )
    OpensAtButton(
        expanded = isOpen,
        placing = placing,
        modifier = modifier.onSizeChanged { wide = it.width },
        button = {
            if (quiet) {
                SelectQuietField(
                    label = label,
                    look = look,
                    placing = placing,
                    modifier = Modifier.focusRequester(field),
                    onOpen = { hasOpened = canOpen },
                )
            } else {
                Column(verticalArrangement = Arrangement.spacedBy(Space.space1)) {
                    Text(
                        text = label,
                        // The field says it, too.
                        modifier = Modifier.semantics { hideFromAccessibility() },
                        style = MaterialTheme.typography.labelSmall,
                        color = LocalNockerlColors.current.onCardMuted,
                    )
                    SelectField(label, look, Modifier.focusRequester(field), onOpen = { hasOpened = canOpen })
                    SelectHelp(label, helperText, errorText, onRetry) {
                        // The button goes away in a moment, and whoever came with the keyboard stays here.
                        field.requestFocus()
                    }
                }
            }
        },
    ) { shown ->
        SelectWindow(
            rows = options.map { SelectRow(optionLabel(it), optionIcon(it), optionSecondary(it), optionEnabled(it)) },
            chosen = options.indexOf(selected),
            isOpen = isOpen,
            field = if (quiet) 0 else wide,
            placing = placing,
            shown = shown,
            onLeave = { hasOpened = false },
            onChoose = {
                hasOpened = false
                options.getOrNull(it)?.let(onSelect)
            },
        )
    }
}

/** What the closed field shows. */
internal class SelectLook(
    val chosen: NockerlSelectChosen?,
    val placeholder: String,
    val errorText: String?,
    val enabled: Boolean,
    val canOpen: Boolean,
    val isOpen: Boolean,
    val isLoading: Boolean,
) {
    /** What a screen reader says: the name of the field, and then what stands in it. */
    fun said(label: String): String = listOfNotNull(label, chosen?.label ?: placeholder, chosen?.note).joinToString()
}

@Composable
private fun SelectField(
    label: String,
    look: SelectLook,
    modifier: Modifier,
    onOpen: () -> Unit,
) {
    val colors = LocalNockerlColors.current
    Row(
        modifier =
            modifier
                .fillMaxWidth()
                .defaultMinSize(minHeight = SELECT_MIN_HEIGHT)
                .nockerlRecessedSurface(shape = NockerlControlShape)
                .background(fieldGround(faint = !look.enabled))
                .border(
                    // An open field is a chosen one, and not one that floats. So its edge is thin and soft.
                    width = if (look.isOpen) NockerlBorder.widthSelection else 1.dp,
                    color =
                        when {
                            look.isOpen -> colors.accentPrimary.copy(alpha = NockerlBorderOpacity.selection)
                            look.errorText != null -> colors.statusError
                            else -> colors.cardHairline
                        },
                    shape = NockerlControlShape,
                ).clip(NockerlControlShape)
                .semantics {
                    contentDescription = look.said(label)
                    look.errorText?.let { error(it) }
                    if (look.isLoading) progressBarRangeInfo = ProgressBarRangeInfo.Indeterminate
                    if (!look.canOpen) disabled()
                }.clickable(
                    interactionSource = null,
                    // A touch that does nothing shows nothing. The keyboard can still be here, also while it loads.
                    indication = if (look.canOpen) LocalIndication.current else null,
                    enabled = look.enabled,
                    role = Role.DropdownList,
                    onClick = onOpen,
                ).padding(horizontal = 12.dp, vertical = 10.dp),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        SelectWords(look)
        SelectArrow(look)
    }
}

/** What is chosen, or the words that stand there meanwhile. */
@Composable
private fun RowScope.SelectWords(look: SelectLook) {
    val colors = LocalNockerlColors.current
    val style = MaterialTheme.typography.bodyMedium
    val gray = if (look.enabled) colors.onCardMuted else colors.onCardMuted.copy(alpha = DISABLED_ALPHA)
    val ink = if (look.enabled && look.chosen != null) colors.onCard else gray
    // The name takes as much room as it needs, and what is left is for the note.
    Row(modifier = Modifier.weight(1f), horizontalArrangement = Arrangement.spacedBy(NOTE_GAP)) {
        Text(text = look.chosen?.label ?: look.placeholder, style = style, color = ink)
        look.chosen?.note?.let {
            Text(
                text = it,
                modifier = Modifier.weight(1f),
                style = style,
                color = gray,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

/** An arrow that turns when the list opens. While the options are on their way, a ring stands in its place. */
@Composable
private fun SelectArrow(look: SelectLook) {
    val turn by animateFloatAsState(targetValue = if (look.isOpen) 180f else 0f, label = "nockerlSelectChevron")
    if (look.isLoading) {
        Box(modifier = Modifier.size(ARROW), contentAlignment = Alignment.Center) {
            // The field itself says that it takes a moment.
            NockerlSpinner(Modifier.clearAndSetSemantics {}, size = NockerlSpinnerSize.SM, track = true)
        }
    } else {
        Icon(
            imageVector = Icons.Filled.KeyboardArrowDown,
            contentDescription = null,
            modifier = Modifier.size(ARROW).rotate(turn),
            tint = LocalNockerlColors.current.onCardMuted,
        )
    }
}

/**
 * The line below the field: what helps with choosing, or what went wrong.
 *
 * @param beforeRetry somebody has pressed "Retry", and the app doesn't know it yet.
 */
@Composable
private fun SelectHelp(
    label: String,
    helperText: String?,
    errorText: String?,
    onRetry: (() -> Unit)?,
    beforeRetry: () -> Unit,
) {
    val colors = LocalNockerlColors.current
    val style = SmallStyle
    if (errorText == null) {
        if (helperText != null) Text(text = helperText, style = style, color = colors.onCardMuted)
        return
    }
    val line = style.lineInDp()
    // The first line stands beside the word of the button, also when there are more lines.
    val above = if (onRetry != null) (smallButtonHigh() - line) / 2 else 0.dp
    Row(horizontalArrangement = Arrangement.spacedBy(Space.space2)) {
        Row(
            modifier =
                Modifier
                    .weight(1f)
                    .padding(top = above)
                    .semantics(mergeDescendants = true) { liveRegion = LiveRegionMode.Polite },
            horizontalArrangement = Arrangement.spacedBy(Space.space1),
        ) {
            Box(modifier = Modifier.height(line), contentAlignment = Alignment.Center) {
                Icon(
                    CrossSign,
                    contentDescription = null,
                    Modifier.size(12.dp.grownWith(style.fontSize)),
                    tint = colors.statusError,
                )
            }
            Text(text = errorText, style = style, color = colors.onCardError)
        }
        if (onRetry != null) {
            SmallButton("Retry", said = "Retry, $label") {
                beforeRetry()
                onRetry()
            }
        }
    }
}

/** The field is so high at least. */
private val SELECT_MIN_HEIGHT = 44.dp

/** The room for the arrow, or for the ring. */
private val ARROW = 24.dp

/** Between what is chosen and where it comes from. */
private val NOTE_GAP = 10.dp
