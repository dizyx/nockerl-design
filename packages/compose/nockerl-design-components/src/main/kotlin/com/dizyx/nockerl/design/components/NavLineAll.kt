package com.dizyx.nockerl.design.components

import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.paddingFromBaseline
import androidx.compose.foundation.layout.recalculateWindowInsets
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.FontSize
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlControlShape
import com.dizyx.nockerl.design.tokens.Space

/**
 * All projects of all organizations, and a search in them. They stand beside the signs, and on a small screen in their
 * place. One tap puts a project on the line. Above them is what has no room there, so that nothing is out of reach.
 */
@Composable
internal fun NavLineAll(
    model: NavLineModel,
    grown: Float,
    onEditGroup: ((String) -> Unit)?,
) {
    val room = model.room ?: return
    val isSide = room.shape == NavLineShape.SIDE
    val fallback = model.groupOfOpen() ?: model.groups.firstOrNull()?.id
    var chosen by rememberSaveable { mutableStateOf(fallback) }
    val active = chosen?.takeIf { id -> model.groups.any { it.id == id } } ?: fallback
    var words by rememberSaveable { mutableStateOf("") }
    val found = model.find(words, active)
    val field = remember { FocusRequester() }
    // With a real keyboard, somebody can just type.
    val byKeys = LocalInputModeManager.current.inputMode == InputMode.Keyboard
    LaunchedEffect(Unit) { if (byKeys) field.requestFocus() }
    Column(
        Modifier
            .fillMaxSize()
            .behindLine(model, from = if (isSide) NAV_ALL_FROM else 0.0)
            .recalculateWindowInsets()
            .imePadding()
            .padding(
                start = if (isSide) 0.dp else Space.space4,
                top = room.screen.top.dp + Space.space3,
                end = if (isSide) Space.space3 else Space.space4,
            ),
    ) {
        // The words look in all of them, so none is the open one then.
        Groups(model.groups, active.takeIf { words.isBlank() }, onEditGroup) {
            chosen = it
            words = ""
        }
        if (model.groups.isNotEmpty()) {
            val between = Modifier.padding(top = Space.space1, bottom = Space.space2)
            NockerlSearchField(
                value = words,
                onValueChange = { words = it },
                modifier = between.fillMaxWidth().focusRequester(field),
                placeholder = "Find a project",
                onSearch = { found.firstOrNull()?.let(model::choose) },
            )
        }
        LazyColumn(Modifier.weight(1f), contentPadding = PaddingValues(bottom = Space.space4)) {
            for ((kind, rows) in found.groupBy { it.kind }) {
                if (kind != found.first().kind) item(kind) { Spacer(Modifier.height(BETWEEN_ROWS.dp)) }
                items(rows, key = { it.sign.id }) { FoundRow(it, grown) { model.choose(it) } }
            }
        }
    }
}

/** The organizations beside each other. The chosen one is larger, and has a pencil behind it when somebody can change it. */
@Composable
private fun Groups(
    groups: List<NavGroup>,
    chosen: String?,
    onEditGroup: ((String) -> Unit)?,
    onChoose: (String) -> Unit,
) {
    val colors = LocalNockerlColors.current
    val scroll = rememberScrollState()
    Row(
        modifier = Modifier.horizontalScroll(scroll).selectableGroup().padding(horizontal = Space.space3),
        horizontalArrangement = Arrangement.spacedBy(Space.space5),
    ) {
        for (group in groups) {
            val isChosen = group.id == chosen
            Row(
                horizontalArrangement = Arrangement.spacedBy(Space.space2),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = group.name,
                    // All of them stand on one line, also when none of them is large.
                    modifier =
                        Modifier
                            .selectable(isChosen, role = Role.Tab) { onChoose(group.id) }
                            .paddingFromBaseline(top = 36.sp, bottom = 12.sp),
                    color = if (isChosen) colors.accentPrimary else colors.onChromeMuted,
                    style =
                        MaterialTheme.typography.headlineMedium.copy(
                            fontSize = if (isChosen) FontSize.size32 else FontSize.size20,
                            lineHeight = 1.25.em,
                            fontWeight = if (isChosen) FontWeight.ExtraLight else FontWeight.Light,
                        ),
                    maxLines = 1,
                )
                if (isChosen && onEditGroup != null) {
                    NockerlIconButton(
                        icon = PencilSign,
                        contentDescription = "Edit ${group.name}",
                        onClick = { onEditGroup(group.id) },
                        modifier = Modifier.size(24.dp),
                        tint = colors.onChromeMuted,
                        size = 24.dp,
                        iconSize = 18.dp,
                    )
                }
            }
        }
    }
}

/**
 * A project in the list of all: its sign, its name, and why somebody should go there. Whoever is on the line already is gray
 * here and has a check, because the line itself says what goes on there.
 */
@Composable
private fun FoundRow(
    found: NavFound,
    grown: Float,
    onChoose: () -> Unit,
) {
    val colors = LocalNockerlColors.current
    val source = remember { MutableInteractionSource() }
    val stop = found.sign.stop
    val isOn = found.kind == NavFoundKind.ON
    val says = listOfNotNull(found.sign.said(), "on the line".takeIf { isOn }).joinToString()
    Row(
        modifier =
            Modifier
                .fillMaxWidth()
                .heightIn(min = (NAV_PITCH * grown).dp)
                .clip(NockerlControlShape)
                .menuGround(source, source.isMarked())
                .alpha(if (stop.enabled) 1f else DISABLED_ALPHA)
                .semantics { contentDescription = says }
                .clickable(source, indication = null, stop.enabled, role = Role.Button, onClick = onChoose)
                .padding(horizontal = Space.space3),
        horizontalArrangement = Arrangement.spacedBy(Space.space3),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        WithLargeSigns(grown) { NavSmallSign(found.sign, isOn) }
        Text(
            text = stop.name,
            modifier = Modifier.weight(1f).clearAndSetSemantics {},
            color = if (isOn) colors.onChromeMuted else colors.onChrome,
            style = MaterialTheme.typography.bodyLarge,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
        found.where?.let { NavSmallWords(it) }
        val mark = stop.mark
        WithLargeSigns(grown) {
            when {
                isOn -> Icon(CheckSign, contentDescription = null, Modifier.size(18.dp), tint = colors.accentPrimary)
                mark != null -> NavWhyThere(mark)
                stop.count > 0 -> NavToRead(stop.count, Modifier.clearAndSetSemantics {})
            }
        }
    }
}
