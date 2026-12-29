package com.dizyx.nockerl.design.components

import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.interaction.InteractionSource
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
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
import androidx.compose.foundation.layout.recalculateWindowInsets
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import com.dizyx.nockerl.design.tokens.FontSize
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlBorder
import com.dizyx.nockerl.design.tokens.NockerlBorderOpacity
import com.dizyx.nockerl.design.tokens.NockerlControlShape
import com.dizyx.nockerl.design.tokens.NockerlFloatingBorderWidth
import com.dizyx.nockerl.design.tokens.Space

/** Beside the logo, when the names are there: the organization, a new session, and the search for a project. */
@Composable
internal fun NavLineHead(
    model: NavLineModel,
    onNew: (() -> Unit)?,
    modifier: Modifier = Modifier,
) {
    val colors = LocalNockerlColors.current
    Row(modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Text(
            text = model.groupOfOpen().orEmpty(),
            modifier = Modifier.weight(1f),
            color = colors.onChrome,
            style = MaterialTheme.typography.bodyLarge,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
        if (onNew != null) HeadButton(PlusSign, "New session", onNew)
        if (model.groups.isNotEmpty()) HeadButton(SearchSign, "Find a project") { model.goAll(true, searches = true) }
    }
}

@Composable
private fun HeadButton(
    sign: ImageVector,
    says: String,
    onClick: () -> Unit,
) = NockerlIconButton(sign, says, onClick, tint = LocalNockerlColors.current.onChrome, size = 48.dp, iconSize = 22.dp)

/** All names below each other, on a small screen. The line goes down like a blind, and they stand above it. */
@Composable
internal fun NavLineList(
    model: NavLineModel,
    grown: Float,
    onNew: (() -> Unit)?,
) {
    val room = model.room ?: return
    val on = model.on
    val open = remember { FocusRequester() }
    val byKeys = LocalInputModeManager.current.inputMode == InputMode.Keyboard
    LaunchedEffect(Unit) { if (byKeys) open.requestFocus() }
    Column(Modifier.fillMaxSize().behindLine(model).padding(top = room.screen.top.dp)) {
        Row(Modifier.height(LIST_HEAD.dp).padding(end = 8.dp), verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.padding(start = BESIDE_SIGN).size(NAV_SIGN), contentAlignment = Alignment.Center) {
                NockerlLogo(size = 17.dp, contentDescription = null)
            }
            NavLineHead(model, onNew, Modifier.padding(start = BEFORE_NAME))
        }
        LazyColumn(Modifier.weight(1f)) {
            val row =
                @Composable { sign: NavSign ->
                    val focus = if (sign.id == model.shown) Modifier.focusRequester(open) else Modifier
                    NavLineRow(sign, model, grown, focus)
                }
            items(listOf(on.head) + on.sessions, key = { it.id }) { row(it) }
            if (on.others.isNotEmpty()) item { Spacer(Modifier.height(BETWEEN_ROWS.dp)) }
            items(on.others, key = { it.id }) { row(it) }
            if (model.groups.isNotEmpty()) item { row(NAV_DOTS) }
        }
        Row(
            modifier = Modifier.fillMaxWidth().height((LIST_PLACES * grown).dp).padding(horizontal = BESIDE_SIGN),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            for (place in on.places) key(place.id) { PlaceInRow(place, model, grown) }
        }
    }
}

/** A sign with its name, and how long ago something has happened there. */
@Composable
private fun NavLineRow(
    sign: NavSign,
    model: NavLineModel,
    grown: Float,
    modifier: Modifier,
) {
    val colors = LocalNockerlColors.current
    val source = remember { MutableInteractionSource() }
    val isOpen = model.isOpen(sign.id)
    val time = sign.stop.time
    val tap =
        when {
            sign.kind == NavSignKind.DOTS ->
                Modifier.clickable(source, indication = null, role = Role.Button) { model.goAll(true) }
            sign.leads ->
                Modifier.selectable(
                    isOpen,
                    source,
                    indication = null,
                    sign.stop.enabled,
                    Role.Tab,
                ) { model.goTo(sign.id) }
            else -> Modifier
        }
    Row(
        modifier =
            Modifier
                .fillMaxWidth()
                .heightIn(min = (NAV_PITCH * grown).dp)
                .semantics { contentDescription = listOfNotNull(sign.said(), time?.let(::spokenTime)).joinToString() }
                .then(modifier)
                .then(tap)
                .padding(start = BESIDE_SIGN, end = Space.space4),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        PictureInRow(sign, isOpen, grown, source)
        Text(
            text = sign.stop.name,
            modifier = Modifier.weight(1f).padding(horizontal = BEFORE_NAME).clearAndSetSemantics {},
            color =
                when {
                    isOpen -> colors.accentPrimary
                    sign.isQuiet -> colors.onChromeMuted
                    else -> colors.onChrome
                },
            style = MaterialTheme.typography.bodyLarge,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
        if (time != null) SmallWords(time)
    }
}

/** A place has only its icon here, because there are few of them, and everybody knows them. */
@Composable
private fun PlaceInRow(
    place: NavSign,
    model: NavLineModel,
    grown: Float,
) {
    val source = remember { MutableInteractionSource() }
    val isOpen = model.isOpen(place.id)
    Box(
        Modifier
            .semantics { contentDescription = place.said() }
            .selectable(isOpen, source, indication = null, place.stop.enabled, Role.Tab) { model.goTo(place.id) },
    ) { PictureInRow(place, isOpen, grown, source) }
}

@Composable
private fun PictureInRow(
    sign: NavSign,
    isOpen: Boolean,
    grown: Float,
    source: InteractionSource,
) = WithLargeSigns(grown) {
    val works = sign.stop.works && !isOpen && sign.kind != NavSignKind.HEAD
    NavSignPicture(sign, isOpen, isOpen, onSolid = true, source, ring = if (works) ({ 1f }) else null)
}

@Composable
private fun SmallWords(words: String) =
    Text(
        text = words,
        modifier = Modifier.clearAndSetSemantics {},
        color = LocalNockerlColors.current.onChromeMuted,
        style = MaterialTheme.typography.labelMedium,
        maxLines = 1,
    )

/**
 * All projects of all organizations, and a search in them. They stand beside the signs, and on a small screen in their
 * place. Above them is what has no room on the line, so that nothing is out of reach.
 */
@Composable
internal fun NavLineAll(
    model: NavLineModel,
    grown: Float,
) {
    val room = model.room ?: return
    val isSide = room.shape == NavLineShape.SIDE
    var chosen by rememberSaveable { mutableStateOf(model.groupOfOpen() ?: model.groups.firstOrNull()?.name) }
    var words by rememberSaveable { mutableStateOf("") }
    val found = model.find(words, chosen)
    val field = remember { FocusRequester() }
    // With a real keyboard, somebody can just type.
    val byKeys = LocalInputModeManager.current.inputMode == InputMode.Keyboard
    LaunchedEffect(model.searches) { if (model.searches || byKeys) field.requestFocus() }
    Column(
        Modifier
            .fillMaxSize()
            .behindLine(model, from = if (isSide) NAV_ALL_FROM else 0.0)
            .recalculateWindowInsets()
            .imePadding()
            .padding(
                start = if (isSide) 0.dp else Space.space4,
                top = room.screen.top.dp + Space.space3,
                end = Space.space4,
            ),
    ) {
        Groups(model.groups.map { it.name }, chosen) { chosen = it }
        if (model.groups.isNotEmpty()) {
            NockerlSearchField(
                value = words,
                onValueChange = { words = it },
                modifier =
                    Modifier
                        .fillMaxWidth()
                        .padding(
                            top = Space.space2,
                            bottom = Space.space3,
                        ).focusRequester(field),
                placeholder = "Find a project",
                onSearch = { found.firstOrNull()?.let { model.goTo(it.sign.id) } },
            )
        }
        LazyColumn(Modifier.weight(1f), contentPadding = PaddingValues(bottom = Space.space4)) {
            val (hidden, projects) = found.partition { it.isHidden }
            items(hidden, key = { it.sign.id }) { FoundRow(it, model, grown) }
            if (hidden.isNotEmpty()) item { Spacer(Modifier.height(BETWEEN_ROWS.dp)) }
            items(projects, key = { it.sign.id }) { FoundRow(it, model, grown) }
        }
    }
}

/** The organizations beside each other. The chosen one is larger. */
@Composable
private fun Groups(
    names: List<String>,
    chosen: String?,
    onChoose: (String) -> Unit,
) {
    val colors = LocalNockerlColors.current
    Row(
        modifier =
            Modifier
                .horizontalScroll(
                    rememberScrollState(),
                ).selectableGroup()
                .padding(horizontal = Space.space3),
        horizontalArrangement = Arrangement.spacedBy(Space.space5),
    ) {
        for (name in names) {
            val isChosen = name == chosen
            Text(
                text = name,
                modifier = Modifier.alignByBaseline().selectable(isChosen, role = Role.Tab) { onChoose(name) },
                color = if (isChosen) colors.accentPrimary else colors.onChromeMuted,
                style =
                    MaterialTheme.typography.headlineMedium.copy(
                        fontSize = if (isChosen) FontSize.size32 else FontSize.size24,
                        lineHeight = if (isChosen) 1.5.em else 2.em,
                    ),
                maxLines = 1,
            )
        }
    }
}

/** A project in the list of all: its name, and at the end its sign, as it stands on the line. */
@Composable
private fun FoundRow(
    found: NavFound,
    model: NavLineModel,
    grown: Float,
) {
    val colors = LocalNockerlColors.current
    val source = remember { MutableInteractionSource() }
    val sign = found.sign
    val isOpen = model.isOpen(sign.id) || sign.id == model.on.head.id
    val edge = colors.accentPrimary.copy(alpha = NockerlBorderOpacity.selection)
    // A session says by itself whose it is.
    val said = listOfNotNull(sign.said(), found.where.takeIf { sign.project == null }).joinToString()
    Row(
        modifier =
            Modifier
                .fillMaxWidth()
                .heightIn(min = (NAV_PITCH * grown).dp)
                .then(
                    if (isOpen) Modifier.border(NockerlBorder.widthSelection, edge, NockerlControlShape) else Modifier,
                ).semantics { contentDescription = said }
                .selectable(isOpen, source, indication = null, sign.stop.enabled, Role.Tab) { model.goTo(sign.id) }
                .padding(start = Space.space3),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            text = sign.stop.name,
            modifier = Modifier.weight(1f).clearAndSetSemantics {},
            color = if (isOpen) colors.accentPrimary else colors.onChrome,
            style = MaterialTheme.typography.bodyLarge,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
        found.where?.let { SmallWords(it) }
        PictureInRow(sign, isOpen, grown, source)
    }
}

/**
 * Nothing of a list is seen beyond the line, while that is on its way.
 *
 * @param from where the list begins, so far from the side of the screen.
 */
internal fun Modifier.behindLine(
    model: NavLineModel,
    from: Double = 0.0,
): Modifier =
    drawWithContent {
        model.frame
        val room = model.room ?: return@drawWithContent
        val end = (model.now(room).base - from).dp.toPx() - NockerlFloatingBorderWidth.toPx() / 2
        when {
            room.shape == NavLineShape.TOP -> clipRect(bottom = end) { this@drawWithContent.drawContent() }
            layoutDirection == LayoutDirection.Rtl ->
                clipRect(
                    left = size.width - end,
                ) { this@drawWithContent.drawContent() }
            else -> clipRect(right = end) { this@drawWithContent.drawContent() }
        }
    }

/** So far from the side a sign begins, so that its middle is where the line would be. And so far from it its name begins. */
private val BESIDE_SIGN = 20.dp
private val BEFORE_NAME = 16.dp
