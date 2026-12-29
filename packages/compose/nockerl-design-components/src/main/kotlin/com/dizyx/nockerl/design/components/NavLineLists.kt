package com.dizyx.nockerl.design.components

import androidx.compose.foundation.background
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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Icon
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
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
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

/** The name of the app beside its logo, when the names are there. */
@Composable
internal fun NavLineHead(modifier: Modifier = Modifier) =
    Box(modifier, contentAlignment = Alignment.CenterStart) {
        Text(
            text = "Nockerl",
            color = LocalNockerlColors.current.onChrome,
            style = MaterialTheme.typography.headlineMedium,
            maxLines = 1,
            softWrap = false,
        )
    }

/**
 * What goes on in a project, at the end of its row. Each thing has a column of its own, so that one can go down it: how many
 * subagents run, how many of its sessions wait to be read, and the hand or the red sign.
 */
@Composable
internal fun NavGoesOn(
    stop: NockerlNavStop,
    grown: Float,
    modifier: Modifier = Modifier,
) = WithLargeSigns(grown) {
    val colors = LocalNockerlColors.current
    Row(modifier.clearAndSetSemantics {}, verticalAlignment = Alignment.CenterVertically) {
        SignAndNumber(34.dp, stop.subagents) {
            Icon(RobotSign, contentDescription = null, Modifier.size(16.dp), tint = colors.accentPrimary)
        }
        SignAndNumber(30.dp, stop.count) { Spacer(Modifier.size(8.dp).background(colors.accentPrimary, CircleShape)) }
        Box(Modifier.width(22.dp)) {
            when (stop.mark) {
                NockerlNavMark.ASKS -> Icon(HandSign, null, Modifier.size(18.dp), tint = colors.statusWarning)
                NockerlNavMark.FAILED -> Icon(AlertSign, null, Modifier.size(18.dp), tint = colors.statusError)
                null -> Unit
            }
        }
    }
}

/** A sign and a number. When there are none, only the room for them stays. */
@Composable
private fun SignAndNumber(
    wide: Dp,
    count: Int,
    sign: @Composable () -> Unit,
) = Row(
    modifier = Modifier.width(wide),
    horizontalArrangement = Arrangement.spacedBy(4.dp),
    verticalAlignment = Alignment.CenterVertically,
) {
    if (count == 0) return@Row
    sign()
    Text(
        text = nockerlBadgeCountText(count),
        color = LocalNockerlColors.current.accentPrimary,
        style = MaterialTheme.typography.bodyMedium,
        maxLines = 1,
        softWrap = false,
    )
}

/** All names below each other, on a small screen. The line goes down like a blind, and they stand above it. */
@Composable
internal fun NavLineList(
    model: NavLineModel,
    grown: Float,
) {
    val room = model.room ?: return
    val on = model.on
    val open = remember { FocusRequester() }
    val byKeys = LocalInputModeManager.current.inputMode == InputMode.Keyboard
    LaunchedEffect(Unit) { if (byKeys) open.requestFocus() }
    Column(Modifier.fillMaxSize().behindLine(model).padding(top = room.screen.top.dp)) {
        Row(Modifier.height(LIST_HEAD.dp), verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.padding(start = BESIDE_SIGN).size(NAV_SIGN), contentAlignment = Alignment.Center) {
                NockerlLogo(size = 28.dp, contentDescription = null)
            }
            NavLineHead(Modifier.padding(start = BEFORE_NAME))
        }
        LazyColumn(Modifier.weight(1f)) {
            items(on.projects, key = { it.id }) { sign ->
                val focus = if (sign.id == model.shown) Modifier.focusRequester(open) else Modifier
                NavLineRow(sign, model, grown, focus)
            }
            if (model.groups.isNotEmpty()) item { NavLineRow(NAV_PLUS, model, grown, Modifier) }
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

/** A project: its sign, its name with its organization, and what goes on there. Or the plus. */
@Composable
private fun NavLineRow(
    sign: NavSign,
    model: NavLineModel,
    grown: Float,
    modifier: Modifier,
) {
    val source = remember { MutableInteractionSource() }
    val isOpen = model.isOpen(sign.id)
    val tap =
        if (sign.kind == NavSignKind.PLUS) {
            Modifier.clickable(source, indication = null, role = Role.Button) { model.goAll(true) }
        } else {
            Modifier.selectable(isOpen, source, indication = null, sign.stop.enabled, Role.Tab) { model.goTo(sign.id) }
        }
    Row(
        modifier =
            Modifier
                .fillMaxWidth()
                .heightIn(min = (NAV_PITCH * grown).dp)
                .semantics { contentDescription = sign.said() }
                .then(modifier)
                .then(tap)
                .padding(start = BESIDE_SIGN, end = Space.space3),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        PictureInRow(sign, isOpen, grown, source)
        NameInRow(sign, isOpen, Modifier.weight(1f).padding(horizontal = BEFORE_NAME))
        NavGoesOn(sign.stop, grown)
    }
}

/** A name, and small below it the organization that it belongs to. */
@Composable
private fun NameInRow(
    sign: NavSign,
    isOpen: Boolean,
    modifier: Modifier,
) = Column(modifier.clearAndSetSemantics {}) {
    val colors = LocalNockerlColors.current
    val ink =
        when {
            isOpen -> colors.accentPrimary
            sign.isQuiet -> colors.onChromeMuted
            else -> colors.onChrome
        }
    val name = MaterialTheme.typography.bodyLarge.copy(lineHeight = 1.25.em)
    Text(sign.stop.name, color = ink, style = name, maxLines = 1, overflow = TextOverflow.Ellipsis)
    sign.group?.let { SmallWords(it) }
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
    ) { PictureInRow(place, isOpen, grown, source, mark = { 1f }) }
}

@Composable
private fun PictureInRow(
    sign: NavSign,
    isOpen: Boolean,
    grown: Float,
    source: InteractionSource,
    mark: (() -> Float)? = null,
) = WithLargeSigns(grown) {
    val ring = { 1f }.takeIf { sign.stop.works }
    NavSignPicture(sign, isOpen, isLit = isOpen, onSolid = true, source, ring = ring, mark = mark)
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
                end = Space.space4,
            ),
    ) {
        Groups(model.groups.map { it.name }, chosen) { chosen = it }
        if (model.groups.isNotEmpty()) {
            val between = Modifier.padding(top = Space.space2, bottom = Space.space3)
            NockerlSearchField(
                value = words,
                onValueChange = { words = it },
                modifier = between.fillMaxWidth().focusRequester(field),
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
    val scroll = rememberScrollState()
    Row(
        modifier = Modifier.horizontalScroll(scroll).selectableGroup().padding(horizontal = Space.space3),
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
                        fontSize = if (isChosen) FontSize.size32 else FontSize.size20,
                        lineHeight = if (isChosen) 1.5.em else 2.4.em,
                        fontWeight = if (isChosen) FontWeight.ExtraLight else FontWeight.Light,
                    ),
                maxLines = 1,
            )
        }
    }
}

/** A project in the list of all: its sign, its name, and what goes on there. */
@Composable
private fun FoundRow(
    found: NavFound,
    model: NavLineModel,
    grown: Float,
) {
    val colors = LocalNockerlColors.current
    val source = remember { MutableInteractionSource() }
    val sign = found.sign
    val isOpen = model.isOpen(sign.id)
    val ink = colors.accentPrimary.copy(alpha = NockerlBorderOpacity.selection)
    val edge = if (isOpen) Modifier.border(NockerlBorder.widthSelection, ink, NockerlControlShape) else Modifier
    Row(
        modifier =
            Modifier
                .fillMaxWidth()
                .heightIn(min = (NAV_PITCH * grown).dp)
                .then(edge)
                .semantics { contentDescription = sign.said() }
                .selectable(isOpen, source, indication = null, sign.stop.enabled, Role.Tab) { model.goTo(sign.id) },
        verticalAlignment = Alignment.CenterVertically,
    ) {
        PictureInRow(sign, isOpen, grown, source)
        Text(
            text = sign.stop.name,
            modifier = Modifier.weight(1f).padding(horizontal = Space.space1).clearAndSetSemantics {},
            color = if (isOpen) colors.accentPrimary else colors.onChrome,
            style = MaterialTheme.typography.bodyLarge,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
        found.where?.let { SmallWords(it) }
        NavGoesOn(sign.stop, grown)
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
        val (isTop, isMirrored) = (room.shape == NavLineShape.TOP) to (layoutDirection == LayoutDirection.Rtl)
        clipRect(
            left = if (!isTop && isMirrored) size.width - end else 0f,
            right = if (!isTop && !isMirrored) end else size.width,
            bottom = if (isTop) end else size.height,
        ) { this@drawWithContent.drawContent() }
    }

/** So far from the side a sign begins, so that its middle is where the line would be. And so far from it its name begins. */
private val BESIDE_SIGN = 20.dp
private val BEFORE_NAME = 16.dp
