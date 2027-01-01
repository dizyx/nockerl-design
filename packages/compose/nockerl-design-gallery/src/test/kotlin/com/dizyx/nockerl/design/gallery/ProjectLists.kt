package com.dizyx.nockerl.design.gallery

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.performClick
import com.dizyx.nockerl.design.components.NockerlTaskProject
import com.dizyx.nockerl.design.components.NockerlTaskProjects

/** "pond >a? -b +c" is a project with the name "Pond" and these [tasks]. */
internal fun project(short: String): NockerlTaskProject {
    val id = short.substringBefore(' ')
    return NockerlTaskProject(id, id.replaceFirstChar { it.uppercase() }, tasks(short.substringAfter(' ', "")))
}

/**
 * The tasks of all projects as an app has them: it says what there is, and writes down what it has been asked for. One dp is one
 * pixel.
 */
@OptIn(ExperimentalTestApi::class)
internal class ProjectsApp(
    vararg first: String,
) {
    var projects by mutableStateOf(first.map(::project))
    var canAll by mutableStateOf(false)
    var firstOpen by mutableStateOf<String?>(null)
    var firstUnfolded = emptyList<String>()
    val asked = mutableListOf<String>()

    /** The project that is open, each time that it is another one. */
    val heard = mutableListOf<String?>()

    /** Which tasks show the ones below them, each time that this has changed. */
    val unfolded = mutableListOf<List<String>>()

    /** The app has these from now on. */
    fun has(vararg short: String) {
        projects = short.map(::project)
    }

    @Composable
    fun Projects(modifier: Modifier = Modifier) {
        val all = { id: String -> asked.add("all $id").let {} }
        NockerlTaskProjects(
            label = "What there is to do",
            projects = projects,
            modifier = modifier,
            onOpen = { task, project -> asked += "open $task in $project" },
            onHold = { task, project -> asked += "hold $task in $project" },
            onAll = all.takeIf { canAll },
            firstOpen = firstOpen,
            onOpenChange = { heard += it },
            firstUnfolded = firstUnfolded,
            onUnfoldedChange = { unfolded += it },
        )
    }

    /** Around the card, 20 are free at each side. */
    fun shown(
        wide: Int = 443,
        high: Int = 900,
        density: Float = 1f,
        fontScale: Float = 1f,
        system: AnimationScale = AnimationScale(1f),
        then: ComposeUiTest.() -> Unit,
    ) = onGround(wide, high, density, fontScale, system, then) { Projects() }
}

/** The head of a project: "Pond, 2 open, 1 waits for you". Without a name, it is the one of any project. */
internal fun projectHead(name: String = ""): SemanticsMatcher =
    SemanticsMatcher("the head of $name") { node ->
        val its = HEAD.find(node.said)?.groupValues?.get(1)
        SemanticsProperties.StateDescription in node.config && its != null && its.startsWith(name)
    }

private val HEAD = Regex("""^(.*), \d+ open""")

/** What a screen reader says about each project, from above to below. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.projectsSaid(): List<String> =
    onAllNodes(projectHead())
        .fetchSemanticsNodes()
        .filter { it.layoutInfo.isPlaced }
        .sortedBy { it.positionInRoot.y }
        .map { "${it.said}, ${it.config[SemanticsProperties.StateDescription]}" }

/** The projects from above to below, and the open one with a star: "Pond* Kitchen". */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.projectOrder(): String =
    projectsSaid().joinToString(" ") { it.substringBefore(",") + if (it.endsWith("Expanded")) "*" else "" }

@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.topOfProject(name: String): Float = onNode(projectHead(name)).fetchSemanticsNode().place.top

@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.tapProject(name: String) {
    onNode(projectHead(name)).performClick()
    waitForIdle()
}

/** What a screen reader says about it. */
internal fun SemanticsNodeInteraction.said(): String = fetchSemanticsNode().said

/** The words below a project that show more of its tasks. */
internal fun moreOf(name: String): SemanticsMatcher = hasContentDescription(": $name", substring = true)
