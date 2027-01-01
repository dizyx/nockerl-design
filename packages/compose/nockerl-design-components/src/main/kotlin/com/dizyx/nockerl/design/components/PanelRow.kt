package com.dizyx.nockerl.design.components

import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.GraphicsContext
import androidx.compose.ui.graphics.drawscope.ContentDrawScope
import androidx.compose.ui.graphics.layer.GraphicsLayer
import androidx.compose.ui.graphics.layer.drawLayer
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.node.CompositionLocalConsumerModifierNode
import androidx.compose.ui.node.DrawModifierNode
import androidx.compose.ui.node.GlobalPositionAwareModifierNode
import androidx.compose.ui.node.ModifierNodeElement
import androidx.compose.ui.node.TraversableNode
import androidx.compose.ui.node.currentValueOf
import androidx.compose.ui.node.findNearestAncestor
import androidx.compose.ui.platform.InspectorInfo
import androidx.compose.ui.platform.LocalGraphicsContext
import androidx.compose.ui.unit.Dp

/**
 * Marks a row inside a [NockerlSessionPanel] that can become a session when the panel closes.
 *
 * The modifier adds no look of its own. When a new [NockerlSession] arrives with [NockerlSession.from] matching [id]
 * in the same update in which the panel closes, this row flies straight into that session's chip in the pill.
 *
 * @param id identifies the row inside the panel. Match this value in [NockerlSession.from].
 */
fun Modifier.nockerlPanelRow(id: String): Modifier = this then PanelRowElement(id)

/** Ambient registry provided by [NockerlSessionChipsBar] to its panel content. */
internal val LocalForkFlightRegistry = staticCompositionLocalOf<ForkFlightRegistry?> { null }

/** Visual style of a [NockerlTextArea] well captured for smooth ground/border/corner morphing during fork flight. */
internal data class WellVisualStyle(
    val bg: Color,
    val borderColor: Color,
    val borderWidth: Dp,
    val cornerRadius: Dp,
    val hasFocusRing: Boolean,
)

/** Contract between [PanelRowNode] / [NockerlSessionPanel] and [ForkFlightController]. */
internal interface ForkFlightRegistry {
    fun registerRow(
        id: String,
        node: PanelRowNode,
    )

    fun unregisterRow(
        id: String,
        node: PanelRowNode,
    )

    fun updateBodyCoords(coords: LayoutCoordinates?)
}

internal object PanelRowTraverseKey

private data class PanelRowElement(
    val id: String,
) : ModifierNodeElement<PanelRowNode>() {
    override fun create(): PanelRowNode = PanelRowNode(id)

    override fun update(node: PanelRowNode) {
        node.updateId(id)
    }

    override fun InspectorInfo.inspectableProperties() {
        name = "nockerlPanelRow"
        properties["id"] = id
    }
}

/**
 * Modifier node for [Modifier.nockerlPanelRow]. Tracks coordinates and records a snapshot [GraphicsLayer] while
 * inside a [NockerlSessionChipsBar] panel; delegates to a single descendant [PanelRowWellNode] when wrapping a
 * [NockerlTextArea] so the flying box morphs its ground and border without doubling the well chrome.
 */
internal class PanelRowNode(
    id: String,
) : Modifier.Node(),
    CompositionLocalConsumerModifierNode,
    DrawModifierNode,
    GlobalPositionAwareModifierNode,
    TraversableNode {
    override val traverseKey: Any = PanelRowTraverseKey

    var id: String = id
        private set

    var registry: ForkFlightRegistry? = null
        private set

    private var graphicsContext: GraphicsContext? = null

    var coords: LayoutCoordinates? = null
        private set

    var layer: GraphicsLayer? = null
    var hasRecorded: Boolean = false
    var layerPromoted: Boolean = false

    private val wells = mutableListOf<PanelRowWellNode>()

    /** The single descendant [NockerlTextArea] well, if exactly one is inside this row. */
    val singleWell: PanelRowWellNode? get() = if (wells.size == 1) wells[0] else null

    /** True when the recorded [layer] holds only inner content (without well background/border). */
    val isContentOnlyLayer: Boolean get() = singleWell != null

    /** Active coordinates for capture (the inner well for a [NockerlTextArea], else the marked row itself). */
    val targetCoords: LayoutCoordinates? get() = singleWell?.wellCoords ?: coords

    /** Visual style for morphing, or null when using default row ground/border. */
    val wellStyle: WellVisualStyle? get() = singleWell?.style

    fun updateId(newId: String) {
        if (id == newId) return
        val reg = registry
        if (isAttached && reg != null) {
            reg.unregisterRow(id, this)
            id = newId
            reg.registerRow(id, this)
        } else {
            id = newId
        }
    }

    fun attachWell(well: PanelRowWellNode) {
        if (well !in wells) {
            wells += well
            hasRecorded = false
        }
    }

    fun detachWell(well: PanelRowWellNode) {
        if (wells.remove(well)) hasRecorded = false
    }

    fun acquireLayer(): GraphicsLayer {
        layer?.let { return it }
        val ctx = graphicsContext ?: currentValueOf(LocalGraphicsContext).also { graphicsContext = it }
        val created = ctx.createGraphicsLayer()
        layer = created
        layerPromoted = false
        return created
    }

    fun releaseOwnedLayer() {
        val owned = layer
        layer = null
        hasRecorded = false
        if (owned != null && !layerPromoted) {
            graphicsContext?.releaseGraphicsLayer(owned)
        }
        layerPromoted = false
    }

    override fun onAttach() {
        graphicsContext = currentValueOf(LocalGraphicsContext)
        val reg = currentValueOf(LocalForkFlightRegistry)
        registry = reg
        reg?.registerRow(id, this)
    }

    override fun onDetach() {
        val reg = registry
        registry = null
        coords = null
        reg?.unregisterRow(id, this)
        releaseOwnedLayer()
        graphicsContext = null
    }

    override fun onGloballyPositioned(coordinates: LayoutCoordinates) {
        coords = coordinates
    }

    override fun ContentDrawScope.draw() {
        if (registry == null || singleWell != null) {
            drawContent()
            return
        }
        val target = acquireLayer()
        target.alpha = 1f
        target.record { this@draw.drawContent() }
        hasRecorded = true
        drawLayer(target)
    }
}

/** Attaches a [NockerlTextArea]'s content layout to an enclosing [Modifier.nockerlPanelRow], if one exists. */
internal fun Modifier.panelRowWell(style: WellVisualStyle): Modifier = this then PanelRowWellElement(style)

private data class PanelRowWellElement(
    val style: WellVisualStyle,
) : ModifierNodeElement<PanelRowWellNode>() {
    override fun create(): PanelRowWellNode = PanelRowWellNode(style)

    override fun update(node: PanelRowWellNode) {
        node.style = style
    }

    override fun InspectorInfo.inspectableProperties() {
        name = "panelRowWell"
    }
}

internal class PanelRowWellNode(
    var style: WellVisualStyle,
) : Modifier.Node(),
    DrawModifierNode,
    GlobalPositionAwareModifierNode,
    TraversableNode {
    override val traverseKey: Any = Any()

    private var ancestor: PanelRowNode? = null

    var wellCoords: LayoutCoordinates? = null
        private set

    override fun onAttach() {
        val parent = findNearestAncestor(PanelRowTraverseKey) as? PanelRowNode
        ancestor = parent
        parent?.attachWell(this)
    }

    override fun onDetach() {
        ancestor?.detachWell(this)
        ancestor = null
        wellCoords = null
    }

    override fun onGloballyPositioned(coordinates: LayoutCoordinates) {
        wellCoords = coordinates
    }

    override fun ContentDrawScope.draw() {
        val parent = ancestor
        if (parent == null || parent.registry == null || parent.singleWell !== this@PanelRowWellNode) {
            drawContent()
            return
        }
        val target = parent.acquireLayer()
        target.alpha = 1f
        target.record { this@draw.drawContent() }
        parent.hasRecorded = true
        drawLayer(target)
    }
}
