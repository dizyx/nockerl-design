package com.dizyx.nockerl.design.components

import androidx.activity.compose.BackHandler
import androidx.activity.compose.LocalOnBackPressedDispatcherOwner
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.selection.LocalTextSelectionColors
import androidx.compose.foundation.text.selection.TextSelectionColors
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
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
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasurePolicy
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.layout.boundsInRoot
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInRoot
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.paneTitle
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.Space

/**
 * The frame inside a [NockerlSessionChipsBar] when it opens: the large session name, an optional first [choice]
 * (below the head on narrow panels and in the head from 600dp on), an optional [trailing] label, a round start button,
 * and a scrollable page area that moves smoothly between named pages.
 *
 * @param title the name of the session, shown large in the head.
 * @param modifier outer modifier.
 * @param onTitleChange called when the name changes. Without it, the name cannot be edited.
 * @param isNew when `true`, the name is an input from the start with no auto-focus, and the first tap selects all of it.
 * @param choice the first choice, like the harness of a new session. Stands below the head, and in it from 600dp on.
 * @param trailing short content at the end of the head, like the harness of an existing session.
 * @param onStart shows the round filled start button and runs when it is pressed, or on Done in a new session name.
 * @param startEnabled whether the start button is enabled. When `false`, a hairline replaces its fill and the arrow is muted.
 * @param startLabel accessible name for the start button. Defaults to "Start" followed by the session name.
 * @param page identifies the current page. When this changes, the frame transitions smoothly to the new content.
 * @param content what stands on the current page.
 */
@Composable
fun NockerlSessionPanel(
    title: String,
    modifier: Modifier = Modifier,
    onTitleChange: ((String) -> Unit)? = null,
    isNew: Boolean = false,
    choice: (@Composable () -> Unit)? = null,
    trailing: (@Composable () -> Unit)? = null,
    onStart: (() -> Unit)? = null,
    startEnabled: Boolean = true,
    startLabel: String? = null,
    page: String? = null,
    content: @Composable ColumnScope.() -> Unit,
) {
    val colors = LocalNockerlColors.current
    val focusManager = LocalFocusManager.current
    val scrollState = rememberScrollState()
    val forkRegistry = LocalForkFlightRegistry.current

    if (forkRegistry != null) {
        DisposableEffect(forkRegistry) {
            onDispose { forkRegistry.updateBodyCoords(null) }
        }
    }

    var editing by remember { mutableStateOf(false) }
    var draft by remember { mutableStateOf(TextFieldValue(title, TextRange(0, title.length))) }
    var cancelled by remember { mutableStateOf(false) }
    var fieldBounds by remember { mutableStateOf<Rect?>(null) }
    var rootOffset by remember { mutableStateOf(Offset.Zero) }

    if (isNew && editing) editing = false

    val latestTitle by rememberUpdatedState(title)
    val latestOnTitleChange by rememberUpdatedState(onTitleChange)

    val beginEdit = {
        if (latestOnTitleChange != null) {
            cancelled = false
            val now = latestTitle
            draft = TextFieldValue(now, TextRange(0, now.length))
            editing = true
        }
    }

    val commitEdit = {
        if (cancelled) {
            cancelled = false
        } else if (editing) {
            editing = false
            val trimmed = draft.text.trim()
            if (trimmed.isNotEmpty() && trimmed != latestTitle) {
                latestOnTitleChange?.invoke(trimmed)
            }
        }
    }

    val cancelEdit = {
        cancelled = true
        editing = false
        val now = latestTitle
        draft = TextFieldValue(now, TextRange(now.length))
    }

    val resolvedStartLabel = startLabel ?: title.trim().takeIf { it.isNotEmpty() }?.let { "Start $it" } ?: "Start"

    // A tap anywhere outside the rename field keeps the edit without stealing the tap from what was touched.
    val outsideTapCommits =
        if (editing) {
            Modifier.pointerInput(editing) {
                awaitPointerEventScope {
                    while (true) {
                        val event = awaitPointerEvent(PointerEventPass.Initial)
                        val down = event.changes.firstOrNull { it.pressed && !it.previousPressed }
                        if (down != null) {
                            val inRoot = rootOffset + down.position
                            val inside = fieldBounds?.contains(inRoot) == true
                            if (!inside) {
                                commitEdit()
                                focusManager.clearFocus()
                            }
                        }
                    }
                }
            }
        } else {
            Modifier
        }

    CompositionLocalProvider(LocalContentColor provides colors.onChrome) {
        Layout(
            content = {
                SessionPanelHead(
                    titleSlot = {
                        Box(
                            modifier =
                                Modifier
                                    .defaultMinSize(minHeight = Space.space12)
                                    .padding(start = Space.space1),
                            contentAlignment = Alignment.CenterStart,
                        ) {
                            when {
                                isNew && onTitleChange != null ->
                                    NewSessionNameField(
                                        title = title,
                                        onTitleChange = onTitleChange,
                                        onDone = { if (onStart != null && startEnabled) onStart() },
                                    )
                                editing && onTitleChange != null ->
                                    RenameSessionField(
                                        draft = draft,
                                        onDraftChange = { draft = it },
                                        onCommit = commitEdit,
                                        onCancel = cancelEdit,
                                        onBounds = { fieldBounds = it },
                                    )
                                else ->
                                    SessionTitleDisplay(
                                        title = title,
                                        canEdit = onTitleChange != null,
                                        onEdit = beginEdit,
                                    )
                            }
                        }
                    },
                    choiceSlot = choice,
                    trailingSlot = trailing,
                    startSlot =
                        onStart?.let { start ->
                            {
                                SessionStartButton(
                                    label = resolvedStartLabel,
                                    enabled = startEnabled,
                                    onClick = start,
                                )
                            }
                        },
                )
                Box(
                    modifier =
                        Modifier
                            .fillMaxWidth()
                            .then(
                                if (forkRegistry != null) {
                                    Modifier.onGloballyPositioned { forkRegistry.updateBodyCoords(it) }
                                } else {
                                    Modifier
                                },
                            ).verticalScroll(scrollState),
                ) {
                    SessionPanelPages(page = page, scrollState = scrollState, content = content)
                }
            },
            modifier =
                modifier
                    .fillMaxWidth()
                    .onGloballyPositioned { rootOffset = it.positionInRoot() }
                    .then(outsideTapCommits)
                    .semantics {
                        paneTitle = title.ifBlank { "Session" }
                        isTraversalGroup = true
                    },
            measurePolicy = SessionPanelFrameLayout,
        )
    }

    // Registered after content() and only while editing, so Back always cancels rename before app page or panel close.
    if (editing && LocalOnBackPressedDispatcherOwner.current != null) {
        BackHandler(enabled = true) { cancelEdit() }
    }
}

@Composable
private fun NewSessionNameField(
    title: String,
    onTitleChange: (String) -> Unit,
    onDone: () -> Unit,
) {
    val colors = LocalNockerlColors.current
    val style =
        MaterialTheme.typography.headlineLarge
            .copy(color = colors.onChrome)
            .withFullLines()
    var tfv by remember { mutableStateOf(TextFieldValue(title, TextRange(title.length))) }
    // The name belongs to the app. When it hands it back a picture later, the cursor stays where somebody types.
    if (tfv.text != title) tfv = tfv.copy(text = title)

    var selectedOnFirstTap by remember { mutableStateOf(false) }
    var holdSelectAll by remember { mutableStateOf(false) }
    LaunchedEffect(holdSelectAll) {
        if (holdSelectAll) {
            kotlinx.coroutines.yield()
            holdSelectAll = false
        }
    }

    val selectionColors =
        remember(colors.accentPrimary, colors.accentPrimarySoft) {
            TextSelectionColors(handleColor = colors.accentPrimary, backgroundColor = colors.accentPrimarySoft)
        }
    CompositionLocalProvider(LocalTextSelectionColors provides selectionColors) {
        BasicTextField(
            value = tfv,
            onValueChange = { next ->
                val resolved =
                    if (holdSelectAll && next.text == tfv.text) {
                        holdSelectAll = false
                        next.copy(selection = TextRange(0, next.text.length))
                    } else {
                        holdSelectAll = false
                        next
                    }
                tfv = resolved
                if (resolved.text != title) onTitleChange(resolved.text)
            },
            modifier =
                Modifier
                    .fillMaxWidth()
                    .onFocusChanged { state ->
                        if (state.isFocused && !selectedOnFirstTap) {
                            selectedOnFirstTap = true
                            holdSelectAll = true
                            tfv = tfv.copy(selection = TextRange(0, tfv.text.length))
                        }
                    }.onPreviewKeyEvent { event ->
                        val isEnter = event.key == Key.Enter || event.key == Key.NumPadEnter
                        if (isEnter && event.type == KeyEventType.KeyDown && event.nativeKeyEvent.repeatCount == 0) {
                            onDone()
                            true
                        } else {
                            false
                        }
                    }.semantics { contentDescription = "Session name" },
            textStyle = style,
            singleLine = true,
            cursorBrush = SolidColor(colors.accentPrimary),
            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
            keyboardActions = KeyboardActions(onDone = { onDone() }),
        )
    }
}

@Composable
private fun RenameSessionField(
    draft: TextFieldValue,
    onDraftChange: (TextFieldValue) -> Unit,
    onCommit: () -> Unit,
    onCancel: () -> Unit,
    onBounds: (Rect) -> Unit,
) {
    val colors = LocalNockerlColors.current
    val style =
        MaterialTheme.typography.headlineLarge
            .copy(color = colors.onChrome)
            .withFullLines()
    val focusRequester = remember { FocusRequester() }
    var hadFocus by remember { mutableStateOf(false) }
    val selectionColors =
        remember(colors.accentPrimary, colors.accentPrimarySoft) {
            TextSelectionColors(handleColor = colors.accentPrimary, backgroundColor = colors.accentPrimarySoft)
        }
    CompositionLocalProvider(LocalTextSelectionColors provides selectionColors) {
        BasicTextField(
            value = draft,
            onValueChange = onDraftChange,
            modifier =
                Modifier
                    .fillMaxWidth()
                    .focusRequester(focusRequester)
                    .onGloballyPositioned { onBounds(it.boundsInRoot()) }
                    .onFocusChanged { state ->
                        if (hadFocus && !state.isFocused) onCommit()
                        hadFocus = state.isFocused
                    }.onPreviewKeyEvent { event ->
                        when {
                            event.key == Key.Escape -> {
                                if (event.type == KeyEventType.KeyDown) onCancel()
                                true
                            }
                            (event.key == Key.Enter || event.key == Key.NumPadEnter) -> {
                                if (event.type == KeyEventType.KeyDown && event.nativeKeyEvent.repeatCount == 0) {
                                    onCommit()
                                }
                                true
                            }
                            else -> false
                        }
                    }.semantics { contentDescription = "Session name" },
            textStyle = style,
            singleLine = true,
            cursorBrush = SolidColor(colors.accentPrimary),
            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
            keyboardActions = KeyboardActions(onDone = { onCommit() }),
        )
    }
    LaunchedEffect(Unit) { focusRequester.requestFocus() }
}

@Composable
private fun SessionTitleDisplay(
    title: String,
    canEdit: Boolean,
    onEdit: () -> Unit,
) {
    val colors = LocalNockerlColors.current
    val style = MaterialTheme.typography.headlineLarge.withFullLines()
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(Space.space1),
    ) {
        Text(
            text = title,
            modifier =
                Modifier
                    .weight(1f, fill = false)
                    .then(
                        if (canEdit) {
                            Modifier.clickable(role = Role.Button, onClickLabel = "Rename", onClick = onEdit)
                        } else {
                            Modifier
                        },
                    ),
            color = colors.onChrome,
            style = style,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
        if (canEdit) {
            NockerlIconButton(
                icon = PencilSign,
                contentDescription = "Rename",
                onClick = onEdit,
                modifier = Modifier.size(PENCIL_BUTTON),
                tint = colors.onChromeMuted,
                size = PENCIL_BUTTON,
                iconSize = PENCIL_SIZE.grownWith(14.sp),
            )
        }
    }
}

@Composable
private fun SessionStartButton(
    label: String,
    enabled: Boolean,
    onClick: () -> Unit,
) {
    val colors = LocalNockerlColors.current
    NockerlControlContainer(
        onClick = onClick,
        enabled = enabled,
        fill = if (enabled) colors.accentPrimary else Color.Transparent,
        shape = CircleShape,
        border = if (enabled) null else colors.chromeHairline,
        minWidth = Space.space12,
        minHeight = Space.space12,
        litHighlight = enabled,
        modifier = Modifier.size(Space.space12),
    ) {
        Icon(
            imageVector = ArrowRightSign,
            contentDescription = label,
            tint = if (enabled) colors.onAccent else colors.onChromeMuted,
            modifier = Modifier.size(Space.space5),
        )
    }
}

/** Places the fixed head above the scrollable body while reporting exact intrinsic height when unbounded. */
private object SessionPanelFrameLayout : MeasurePolicy {
    override fun MeasureScope.measure(
        measurables: List<Measurable>,
        constraints: Constraints,
    ): MeasureResult {
        val head = measurables[0].measure(constraints.copy(minHeight = 0, maxHeight = Constraints.Infinity))
        val bodyMaxH =
            if (constraints.hasBoundedHeight) {
                (constraints.maxHeight - head.height).coerceAtLeast(0)
            } else {
                UNBOUNDED_SCROLL_CAP
            }
        val body = measurables[1].measure(constraints.copy(minHeight = 0, maxHeight = bodyMaxH))
        val width = maxOf(head.width, body.width).coerceIn(constraints.minWidth, constraints.maxWidth)
        val height = (head.height + body.height).coerceIn(constraints.minHeight, constraints.maxHeight)
        return layout(width, height) {
            head.placeRelative(0, 0)
            body.placeRelative(0, head.height)
        }
    }
}

private val PENCIL_SIZE = 17.dp
private val PENCIL_BUTTON = 32.dp
private const val UNBOUNDED_SCROLL_CAP = 100_000
