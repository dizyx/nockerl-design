package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.airbnb.android.showkase.annotation.ShowkaseComposable
import com.dizyx.nockerl.design.components.NockerlSelect
import com.dizyx.nockerl.design.components.NockerlSelectChosen

/** A model that a session can run on. */
internal class SampleModel(
    val name: String,
    val about: String? = null,
    val sign: ImageVector? = null,
    val whenChosen: NockerlSelectChosen? = null,
    val enabled: Boolean = true,
)

private val Upwards = drawing("M14 9 9 4 4 9M20 20h-7a4 4 0 0 1-4-4V4")
private val Cloud = drawing("M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z")
private val Chip =
    drawing(
        "M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" +
            "M9 8h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" +
            "M12 20v2M12 2v2M17 20v2M17 2v2M7 20v2M7 2v2M2 12h2M2 17h2M2 7h2M20 12h2M20 17h2M20 7h2",
    )

internal val SampleModels =
    listOf(
        SampleModel("As the project", "Large 2.1", Upwards, NockerlSelectChosen("Large 2.1", "from the project")),
        SampleModel("Large 2.1", "The best one, and the slowest", Cloud),
        SampleModel("Medium 4.6", "Half as long to wait", Cloud),
        SampleModel("coder-small", "On the cluster at home", Chip),
    )

private val Following =
    SampleModel(
        name = "As the project",
        whenChosen = NockerlSelectChosen("Large 2.1 with a long memory", "from the project of the house"),
    )

/** A choice of a model, with everything that an option can say. */
@Composable
internal fun SampleModelSelect(
    models: List<SampleModel>,
    chosen: SampleModel?,
    modifier: Modifier = Modifier,
    placeholder: String = "Select…",
    helperText: String? = null,
    errorText: String? = null,
    isLoading: Boolean = false,
    onRetry: (() -> Unit)? = null,
    onSelect: (SampleModel) -> Unit = {},
) = NockerlSelect(
    label = "Model",
    options = models,
    selected = chosen,
    onSelect = onSelect,
    optionLabel = { it.name },
    modifier = modifier.fillMaxWidth(),
    placeholder = placeholder,
    optionIcon = { it.sign },
    optionSecondary = { it.about },
    optionWhenChosen = { it.whenChosen },
    optionEnabled = { it.enabled },
    helperText = helperText,
    errorText = errorText,
    isLoading = isLoading,
    onRetry = onRetry,
)

/** The options are on their way, they did not come, and one that says something else in the closed field. */
@ShowkaseComposable(name = "Select · Loading, failed and following", group = "Actions & overlays")
@Preview
@Composable
fun GallerySelectsThatSayMore() {
    GalleryGroupFullWidth {
        Column(modifier = Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(20.dp)) {
            SampleModelSelect(emptyList(), null, placeholder = "Loading the models", isLoading = true)
            SampleModelSelect(emptyList(), SampleModels[0], isLoading = true)
            SampleModelSelect(
                emptyList(),
                null,
                placeholder = "No models",
                errorText = "The cluster does not answer.",
                onRetry = {},
            )
            SampleModelSelect(
                emptyList(),
                null,
                placeholder = "No models",
                errorText = "The cluster does not answer. The last time that it did was yesterday, in the evening.",
                onRetry = {},
            )
            SampleModelSelect(SampleModels, SampleModels[0], helperText = "For every new session.")
            SampleModelSelect(SampleModels, Following)
        }
    }
}
