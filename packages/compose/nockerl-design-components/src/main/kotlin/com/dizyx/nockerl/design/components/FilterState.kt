package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Composable
import androidx.compose.runtime.Stable
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.Saver
import androidx.compose.runtime.saveable.listSaver
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import com.dizyx.nockerl.design.components.FilterWhat.GROUP
import com.dizyx.nockerl.design.components.FilterWhat.KIND
import com.dizyx.nockerl.design.components.FilterWhat.PROJECT
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.collectLatest

/** What stands in the filter of a page, and what somebody does with it. */
@Stable
internal class FilterState(
    isOpen: Boolean,
    tab: String?,
    words: String? = null,
) {
    // What the app says.
    var value by mutableStateOf(NockerlFilterValue())
    var kinds by mutableStateOf(emptyList<NockerlFilterKind>())
    var groups by mutableStateOf(emptyList<NockerlFilterGroup>())
    var projects by mutableStateOf(emptyList<FilterProject>())
    var last by mutableStateOf(emptyList<String>())
    var expanded by mutableStateOf<Boolean?>(null)
    var onChange: (NockerlFilterValue) -> Unit = {}
    var onTry: ((NockerlFilterValue?) -> Unit)? = null
    var onExpandedChange: (Boolean) -> Unit = {}

    /** Whether it is open, as long as the app does not decide that. */
    private var own by mutableStateOf(isOpen)
    val isOpen: Boolean get() = expanded ?: own

    /** The group whose projects stand below its name, on a phone. */
    private var opened by mutableStateOf(tab)
    val tab: String? get() = opened?.takeIf { id -> groups.any { it.id == id } }

    /** What somebody has typed. Without it, nobody searches. */
    var words by mutableStateOf(words)
        private set
    val isSearching: Boolean get() = words != null

    /** What a finger rests on, and what the page shows because of that. */
    var rests by mutableStateOf<FilterPick?>(null)
    var tried by mutableStateOf<NockerlFilterValue?>(null)
        private set

    /** What is chosen, or what a finger rests on right now. */
    val marked: NockerlFilterValue by derivedStateOf { rests?.let { value.with(it) } ?: value }

    /** What the page shows. */
    val seen: NockerlFilterValue get() = tried ?: value

    /** What the page should show as soon as somebody rests on it for a moment. */
    private val wants: NockerlFilterValue? get() = marked.takeUnless { rests == null || it.isSame(value) }

    /** Who is meant with the words. */
    val found: List<FilterProject> by derivedStateOf { projects.find(this.words.orEmpty()) }

    /** The projects that stand there on a phone. */
    val tiles: List<FilterProject> by derivedStateOf {
        val now = this.tab
        val used = projects.lastOnes(last)
        when {
            !this.words.isNullOrBlank() -> found.take(MOST_FOUND)
            now != null -> projects.filter { it.group == now }
            // Without groups, nobody would find the others.
            groups.isEmpty() -> projects
            else -> used + projects.filter { one -> one !in used && groups.none { it.id == one.group } }
        }
    }

    /** Each group with its projects, and the ones without a group at the end. */
    val columns: List<Pair<NockerlFilterGroup?, List<FilterProject>>> by derivedStateOf {
        val homeless = projects.filter { one -> groups.none { it.id == one.group } }
        groups.map { group -> group to projects.filter { it.group == group.id } } +
            if (homeless.isEmpty()) emptyList() else listOf(null to homeless)
    }

    /** Everything that somebody can choose, in the order in which it stands there. */
    fun picks(isPhone: Boolean): List<FilterPick> {
        val ofGroups = groups.map { FilterPick(GROUP, it.id) }
        val names = if (isPhone) listOf(FilterPick(GROUP)) + ofGroups else ofGroups
        val its = if (isPhone) tiles else columns.flatMap { it.second }
        val ofKinds = if (kinds.isEmpty()) kinds else listOf(null) + kinds
        return (if (isPhone && isSearching) emptyList() else names) + its.map { FilterPick(PROJECT, it.id) } +
            ofKinds.map { FilterPick(KIND, it?.id) }
    }

    fun open(isOpen: Boolean) {
        if (isOpen == this.isOpen) return
        val chosen = value.projects.firstOrNull()
        if (!isOpen) {
            rests = null
            words = null
        } else if (chosen != null && tiles.none { it.id in value.projects }) {
            // What is chosen has to be there.
            opened = projects.firstOrNull { it.id == chosen }?.group
        }
        own = isOpen
        onExpandedChange(isOpen)
    }

    fun search(words: String?) {
        this.words = words
    }

    /** Somebody takes it. [adds] is for one more project. */
    fun choose(
        pick: FilterPick,
        adds: Boolean = false,
    ) {
        val next = value.after(pick, adds)
        if (pick.what == GROUP) {
            opened = pick.id
            words = null
        }
        if (!next.isSame(value)) onChange(next)
        endTry()
    }

    /** Enter takes the first one that fits to the words. */
    fun chooseFound() {
        val first = found.firstOrNull() ?: return
        opened = first.group
        words = null
        if (first.id !in value.projects) choose(FilterPick(PROJECT, first.id))
    }

    fun clear() {
        opened = null
        words = null
        endTry()
        onChange(NockerlFilterValue())
    }

    private fun endTry() {
        rests = null
        if (tried == null) return
        tried = null
        onTry?.invoke(null)
    }

    /** What somebody rests on is on the page a moment later. */
    suspend fun tries() =
        snapshotFlow { wants to tried }.collectLatest { (wants, tried) ->
            val onTry = onTry ?: return@collectLatest
            if (if (wants == null) tried == null else tried?.isSame(wants) == true) return@collectLatest
            if (wants != null) delay(TRIES_AFTER)
            this.tried = wants
            onTry(wants)
        }

    /** Whoever is chosen comes before a kind. */
    fun chosenPicks(): List<FilterPick> {
        val ofKind = FilterPick(KIND, value.kind)
        val ofWhose = value.projects.firstOrNull()?.let { FilterPick(PROJECT, it) }
        val isOnlyKind = value.kind != null && value.group == null && value.projects.isEmpty()
        return if (isOnlyKind) listOf(ofKind) else listOf(ofWhose ?: FilterPick(GROUP, value.group), ofKind)
    }

    companion object {
        /** So long somebody rests on something before it is on the page. */
        private const val TRIES_AFTER = 120L

        /** So many of the ones that were found stand there. */
        private const val MOST_FOUND = 12

        val Saver: Saver<FilterState, Any> =
            listSaver(
                save = { listOf(it.own, it.opened, it.words) },
                restore = { (isOpen, tab, words) -> FilterState(isOpen as Boolean, tab as String?, words as String?) },
            )
    }
}

/** It stays open, and somebody keeps his words, when he turns his phone. */
@Composable
internal fun rememberFilterState(
    isOpen: Boolean,
    tab: String?,
): FilterState = rememberSaveable(saver = FilterState.Saver) { FilterState(isOpen, tab) }
