package com.dizyx.nockerl.design.components

import androidx.compose.ui.input.key.Key
import org.junit.Assert.assertEquals
import org.junit.Test

/** Which rows of a tree somebody can see, and where each key goes. Nothing here is drawn. */
class TreeKeysTest {
    private val files =
        listOf(
            NockerlTreeNode(
                id = "packages",
                name = "packages",
                children =
                    listOf(
                        NockerlTreeNode(
                            id = "packages/garden",
                            name = "garden",
                            children = listOf(NockerlTreeNode("packages/garden/bed.ts", "bed.ts")),
                        ),
                        NockerlTreeNode("packages/garden.ts", "garden.ts"),
                    ),
            ),
            NockerlTreeNode("notes", "notes", children = emptyList()),
            NockerlTreeNode(
                "slow",
                "slow",
                children = listOf(NockerlTreeNode("slow/later.ts", "later.ts")),
                isLoading = true,
            ),
            NockerlTreeNode("README.md", "README.md"),
        )

    private fun ids(rows: List<TreeRow>): List<String?> = rows.map { it.node?.id }

    @Test
    fun `what is in a folder is there only while it is open`() {
        assertEquals(listOf("packages", "notes", "slow", "README.md"), ids(visibleRows(files, emptySet())))
        assertEquals(
            listOf("packages", "packages/garden", "packages/garden.ts", "notes", "slow", "README.md"),
            ids(visibleRows(files, setOf("packages"))),
        )
        // Folders in folders.
        assertEquals(
            listOf(
                "packages",
                "packages/garden",
                "packages/garden/bed.ts",
                "packages/garden.ts",
                "notes",
                "slow",
                "README.md",
            ),
            ids(visibleRows(files, setOf("packages", "packages/garden"))),
        )
    }

    @Test
    fun `each row says how deep it stands and which folder it is in`() {
        val rows = visibleRows(files, setOf("packages", "packages/garden"))
        val seen = rows.filter { it.node != null }.map { Triple(it.node!!.id, it.depth, it.parentId) }
        assertEquals(
            listOf(
                Triple("packages", 0, null),
                Triple("packages/garden", 1, "packages"),
                Triple("packages/garden/bed.ts", 2, "packages/garden"),
                Triple("packages/garden.ts", 1, "packages"),
                Triple("notes", 0, null),
                Triple("slow", 0, null),
                Triple("README.md", 0, null),
            ),
            seen,
        )
    }

    @Test
    fun `an open folder that loads has a row that says so, and so has an empty one`() {
        val rows = visibleRows(files, setOf("notes", "slow"))
        assertEquals(listOf("packages", "notes", null, "slow", null, "README.md"), ids(rows))
        val said = rows.filter { it.note != null }.map { Triple(it.note, it.depth, it.parentId) }
        assertEquals(listOf(Triple(TreeNote.EMPTY, 1, "notes"), Triple(TreeNote.LOADING, 1, "slow")), said)
    }

    private fun at(
        key: Key,
        id: String,
        expanded: Set<String> = setOf("packages"),
        isMirrored: Boolean = false,
    ): TreeMove? = moveOf(key, id, visibleRows(files, expanded), expanded, isMirrored)

    @Test
    fun `up and down go through the rows that one can see`() {
        assertEquals(TreeMove.Goes("packages/garden"), at(Key.DirectionDown, "packages"))
        assertEquals(TreeMove.Goes("packages/garden"), at(Key.DirectionUp, "packages/garden.ts"))
        // It stops at both ends, and a row that only says something is in none of them.
        assertEquals(null, at(Key.DirectionUp, "packages"))
        assertEquals(null, at(Key.DirectionDown, "README.md"))
        assertEquals(TreeMove.Goes("slow"), at(Key.DirectionDown, "notes", setOf("packages", "notes")))
    }

    @Test
    fun `Home and End go to the first row and to the last, and Enter and the space bar do what a tap does`() {
        assertEquals(TreeMove.Goes("packages"), at(Key.MoveHome, "README.md"))
        assertEquals(TreeMove.Goes("README.md"), at(Key.MoveEnd, "packages"))
        assertEquals(TreeMove.Presses, at(Key.Enter, "packages/garden.ts"))
        assertEquals(TreeMove.Presses, at(Key.Spacebar, "packages"))
    }

    @Test
    fun `the arrow to the end opens a folder, and on an open one it goes into it`() {
        assertEquals(TreeMove.Toggles("packages"), at(Key.DirectionRight, "packages", emptySet()))
        assertEquals(TreeMove.Goes("packages/garden"), at(Key.DirectionRight, "packages"))
        // A file has nothing in it, and a folder that has nothing in it has no row to go to.
        assertEquals(null, at(Key.DirectionRight, "packages/garden.ts"))
        assertEquals(null, at(Key.DirectionRight, "notes", setOf("notes")))
        // While it loads, the only row that it has says so, and nobody can go to it: down goes on to the next row.
        val slow = setOf("slow")
        assertEquals(TreeMove.Goes("README.md"), at(Key.DirectionDown, "slow", slow))
        assertEquals(null, at(Key.DirectionRight, "slow", slow))
    }

    @Test
    fun `the other arrow closes an open folder, and otherwise goes to the folder that it is in`() {
        assertEquals(TreeMove.Toggles("packages"), at(Key.DirectionLeft, "packages"))
        assertEquals(TreeMove.Goes("packages"), at(Key.DirectionLeft, "packages/garden.ts"))
        // A folder that is closed goes out of itself, too.
        assertEquals(TreeMove.Goes("packages"), at(Key.DirectionLeft, "packages/garden"))
        // At the top there is nothing to go out to.
        assertEquals(null, at(Key.DirectionLeft, "README.md"))
    }

    @Test
    fun `from right to left the two arrows that go sideways are swapped`() {
        assertEquals(TreeMove.Toggles("packages"), at(Key.DirectionLeft, "packages", emptySet(), isMirrored = true))
        assertEquals(TreeMove.Goes("packages/garden"), at(Key.DirectionLeft, "packages", isMirrored = true))
        assertEquals(TreeMove.Goes("packages"), at(Key.DirectionRight, "packages/garden.ts", isMirrored = true))
        assertEquals(null, at(Key.DirectionRight, "README.md", isMirrored = true))
        // Up and down stay where they are.
        assertEquals(TreeMove.Goes("packages/garden"), at(Key.DirectionDown, "packages", isMirrored = true))
    }

    @Test
    fun `nobody can open or close a row that is not enabled, but the keyboard comes to it`() {
        val shut =
            listOf(
                NockerlTreeNode(
                    id = "garden",
                    name = "garden",
                    children = listOf(NockerlTreeNode("bed.ts", "bed.ts")),
                    enabled = false,
                ),
            )
        assertEquals(null, moveOf(Key.DirectionRight, "garden", visibleRows(shut, emptySet()), emptySet()))
        assertEquals(null, moveOf(Key.DirectionLeft, "garden", visibleRows(shut, setOf("garden")), setOf("garden")))
        assertEquals(
            TreeMove.Goes("garden"),
            moveOf(Key.DirectionUp, "bed.ts", visibleRows(shut, setOf("garden")), setOf("garden")),
        )
    }

    @Test
    fun `a key that means nothing here does nothing, and so does anything on a row that is not there`() {
        assertEquals(null, at(Key.Tab, "packages"))
        assertEquals(null, at(Key.DirectionDown, "no such row"))
    }
}
