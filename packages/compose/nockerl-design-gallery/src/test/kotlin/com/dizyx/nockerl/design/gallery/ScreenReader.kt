package com.dizyx.nockerl.design.gallery

import android.accessibilityservice.AccessibilityServiceInfo
import android.view.accessibility.AccessibilityManager
import androidx.compose.ui.platform.ViewRootForTest
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onRoot
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf

/** Compose only works out what a screen reader needs while one is running. Call this before showing anything. */
internal fun turnScreenReaderOn() {
    val manager = RuntimeEnvironment.getApplication().getSystemService(AccessibilityManager::class.java)
    shadowOf(manager).apply {
        setEnabled(true)
        setTouchExplorationEnabled(true)
        setEnabledAccessibilityServiceList(listOf(AccessibilityServiceInfo()))
    }
}

/** What a screen reader comes by when somebody goes through the screen, one after the other. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.readingOrder(): List<String> {
    val root = onRoot().fetchSemanticsNode()
    // Something without a place is not on the screen, so nobody comes by it.
    val nodes = root.withEverythingInIt().filter { it.layoutInfo.isPlaced }.associateBy { it.id }
    val screen = (root.root as ViewRootForTest).view.accessibilityNodeProvider
    val next =
        nodes.keys.associateWith { id ->
            screen.createAccessibilityNodeInfo(id)?.let { node ->
                screen.addExtraDataToAccessibilityNodeInfo(id, node, IS_READ_BEFORE, null)
                node.extras.getInt(IS_READ_BEFORE, -1).takeIf { it in nodes }
            }
        }
    val all = nodes.values.map { it.words() }.filter { it.isNotEmpty() }
    // When there is only one stop, there is none after it.
    val first = next.keys.firstOrNull { next[it] != null && it !in next.values } ?: return all
    return generateSequence(first) { next[it] }.map { nodes.getValue(it).words() }.filter { it.isNotEmpty() }.toList()
}

/** What Android tells a screen reader about something: what kind of control it is, and how it is doing. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.heardAbout(tag: String): String {
    val node = onNodeWithTag(tag).fetchSemanticsNode()
    val said = (node.root as ViewRootForTest).view.accessibilityNodeProvider.createAccessibilityNodeInfo(node.id)!!
    val kind = node.config.getOrNull(SemanticsProperties.Role) ?: said.className.toString().substringAfterLast('.')
    return listOfNotNull(kind, said.stateDescription).joinToString()
}

private fun SemanticsNode.withEverythingInIt(): List<SemanticsNode> =
    listOf(this) + children.flatMap { it.withEverythingInIt() }

private fun SemanticsNode.words(): String {
    val names = config.getOrNull(SemanticsProperties.ContentDescription).orEmpty()
    val texts = config.getOrNull(SemanticsProperties.Text).orEmpty()
    return (names + texts).joinToString()
}

/** Labels exposed inside an editable field's real Android accessibility subtree. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.fieldAccessibilityLabels(): List<String> {
    val field =
        onNode(
            SemanticsMatcher.keyIsDefined(SemanticsProperties.EditableText),
            useUnmergedTree = true,
        ).fetchSemanticsNode()
    val provider = (field.root as ViewRootForTest).view.accessibilityNodeProvider
    val out = mutableListOf<String>()

    fun walk(node: SemanticsNode) {
        for (child in node.children) {
            val info = provider.createAccessibilityNodeInfo(child.id)
            if (info?.isClickable == true) continue
            if (info != null && info.isImportantForAccessibility) {
                val label =
                    info.text?.toString()?.takeIf { it.isNotEmpty() }
                        ?: info.contentDescription?.toString()?.takeIf { it.isNotEmpty() }
                if (label != null) out += label
            }
            walk(child)
        }
    }
    walk(field)
    return out
}

/** Under this name, Compose tells its own tests which one is read next. */
private const val IS_READ_BEFORE = "android.view.accessibility.extra.EXTRA_DATA_TEST_TRAVERSALBEFORE_VAL"
