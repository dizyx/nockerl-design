// GENERATED, TEMPORARY: compiles the Swift tabs of the docs against the public API.
import Charts
import NockerlDesign
import SwiftUI

// components/accordion.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_accordion_1: View {
    @State private var open: Set<String> = ["drafts"]
    func deleteDrafts() {}
    @ViewBuilder var body: some View {
        NockerlAccordion(
            items: [
                NockerlAccordionItem(
                    id: "drafts",
                    title: "Drafts",
                    headerAccessory: {   // always visible, and using it never opens the section
                        NockerlIconButton(systemName: "trash", label: "Delete drafts", tint: .destructive) { deleteDrafts() }
                    }
                ) {
                    Text("Three unsaved drafts.").nockerlType(.bodySmall)
                },
                NockerlAccordionItem(id: "archive", title: "Archive") {
                    Text("Nothing here yet.").nockerlType(.bodySmall)
                },
            ],
            mode: .single,
            expanded: $open                      // leave it out and the accordion keeps track itself
        )
    }
}

// components/agent-widget.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_agent_widget_1: View {

    @ViewBuilder var body: some View {
        NockerlAgentWidget(
            name: "Design Builder 2",
            status: .running,
            model: "large-2",
            elapsed: "2m 40s",
            detail: "Recording goldens for the spawn cards"
        )
    }
}

// components/app-shell.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_app_shell_1: View {
    func AppSidebar() -> some View { Text("AppSidebar") }
    func PageContent() -> some View { Text("PageContent") }
    @ViewBuilder var body: some View {
        // There is no app shell on Swift. Put the faceted
        // background behind a sidebar and your content.

        ZStack {
            NockerlFacetedBackground().ignoresSafeArea()

            HStack(spacing: 0) {
                AppSidebar()               // built from NockerlNavRow, as the sidebar page shows
                PageContent().frame(maxWidth: .infinity, maxHeight: .infinity)
            }
        }
    }
}

// components/avatar.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_avatar_1: View {
    @Environment(\.colorScheme) private var colorScheme
    @ViewBuilder var body: some View {
        let palette = NockerlPalette.resolve(colorScheme)

        NockerlAvatar(
            name: "Ada Lovelace",
            image: Image("avatar-ada"),                  // nil falls back to the initials, "AL"
            size: .md,
            presence: palette.dotActive,
            presenceRing: palette.cardSurface1,          // match the surface behind the avatar
            accessibilityName: "Ada Lovelace, active"    // say the state in words, not only in color
        )

        NockerlAvatar(name: "Alex Rivera", size: .md)    // initials, "AR"
        NockerlAvatar(name: "")                          // no name, "?"
    }
}

// components/badge.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_badge_1: View {
    let unread = 3
    @ViewBuilder var body: some View {
        // On top of an icon.
        Image(systemName: "bell")
            .overlay(alignment: .topTrailing) {
                if unread > 0 {
                    NockerlBadge(count: unread, label: "\(unread) unread")
                } else {
                    NockerlBadge.dot(label: "Unseen activity")
                }
            }

        // A label that names a state.
        NockerlBadge("Research", tone: .warning)
        NockerlBadge("CI", tone: .success, variant: .solid)

        // The language of a piece of code. It has no color, because a
        // language is not a status.
        NockerlBadge.language("Swift")
    }
}

// components/banner.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_banner_1: View {
    func retry() {}
    @State private var showsBanner = true
    @ViewBuilder var body: some View {
        NockerlBanner(
            message: "Falling back to the cloud provider for this turn.",
            intent: .warning,
            title: "Local model unreachable",
            actionLabel: "Retry",
            onAction: { retry() },
            onDismiss: { showsBanner = false }      // leave it out and there is no ✕
        )

        NockerlBanner(message: "A new session was created on api-server.", intent: .info)
        NockerlBanner(message: "Build failed: the container exited 1.", intent: .danger)
        NockerlBanner(message: "Read-only: this workspace is locked.", intent: .notice, showIcon: false)

        // The round status icon on its own.
        NockerlStatusDisc(intent: .success)
    }
}

// components/brand-mark.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_brand_mark_1: View {

    @ViewBuilder var body: some View {
        // The mark with the wordmark beside it. The product word is
        // optional, and the only cyan part.
        NockerlLockup(product: "Voice")

        // The mark on its own. It follows the theme unless you force a
        // tone.
        NockerlLogo(size: 20)
        NockerlLogo(size: 20, tone: .onDark)                 // on a surface that is always dark

        // The mark of one product.
        NockerlProductMark(.voice, size: 32)

        // For a macOS menu bar item. The system tints it.
        Image(nsImage: NockerlLogo.statusItemImage())
    }
}

// components/button.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_button_1: View {
    func createSession() {}
    func openFiles() {}
    func archiveAll() {}
    func dismiss() {}
    func confirmDelete() {}
    @ViewBuilder var body: some View {
        // SwiftUI: the published NockerlDesign SwiftPM package.
        // `NockerlButton` is a self-contained View; the label is
        // auto-uppercased. The full five-step ladder ships, tertiary
        // included.

        NockerlButton("Create session", variant: .primary) { createSession() }
        NockerlButton("Files", variant: .secondary) { openFiles() }
        NockerlButton("Archive all", variant: .tertiary) { archiveAll() }
        NockerlButton("Cancel", variant: .ghost) { dismiss() }
        NockerlButton("Delete", variant: .destructive) { confirmDelete() }
    }
}

// components/callout.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_callout_1: View {

    @ViewBuilder var body: some View {
        NockerlCallout(message: "Colors come from the theme, so they follow light and dark.")   // .note is the default
        NockerlCallout(message: "Press ⌘K to jump to any session.", tone: .tip, title: "Pro tip")
        NockerlCallout(message: "Cyan is the one editorial-emphasis tone.", tone: .important)
        NockerlCallout(message: "Pushing squashes your local commits into one.", tone: .warning)
        NockerlCallout(message: "Destructive actions cannot be undone.", tone: .caution)
        NockerlCallout(
            message: "Bounded autonomy: autonomy calibrated by task risk.",
            tone: .quote,
            cite: "The design laws"
        )
    }
}

// components/card.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_card_1: View {
    func openSession() {}
    enum Plan { case team, solo }
    @State private var plan = Plan.team
    @ViewBuilder var body: some View {
        NockerlCard {
            VStack(alignment: .leading) {
                Text("Nockerl design system")
                Text("A lifted card: neutral shadow below, catch-light on top.")
            }
            .padding(NockerlSpace.space4)
        }

        // With onTap the whole card is one button.
        NockerlCard(elevation: .level3, onTap: { openSession() }) {
            Text("nockerl-cli").padding(NockerlSpace.space4)
        }

        // A card you can pick. The selected one gets a thin cyan edge.
        NockerlCard(selected: plan == .team, onTap: { plan = .team }) {
            Text("Team").padding(NockerlSpace.space4)
        }
    }
}

// components/chart.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_chart_1: View {
    @Environment(\.colorScheme) private var colorScheme
    struct Cost: Identifiable { let id = 0; let date = Date(); let amount = 1.0 }
    let costs = [Cost()]
    @ViewBuilder var body: some View {
        // There is no chart of ours on Swift. Use Swift Charts in
        // our colors. It needs macOS 13 or iOS 16.


        let palette = NockerlPalette.resolve(colorScheme)

        Chart(costs) { day in
            BarMark(x: .value("Day", day.date, unit: .day), y: .value("Cost", day.amount))
                .foregroundStyle(
                    LinearGradient(
                        colors: [palette.accentPrimary, palette.accentPrimaryDark],
                        startPoint: .top,
                        endPoint: .bottom
                    )
                )
                .cornerRadius(NockerlRadius.track)
        }
        .chartYAxis {
            AxisMarks(position: .leading) {
                AxisGridLine().foregroundStyle(palette.cardHairline)
                AxisValueLabel().foregroundStyle(palette.onCardMuted)
            }
        }
        .frame(height: 210)
    }
}

// components/checkbox.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_checkbox_1: View {
    @State private var accepted = false
    let parentState = NockerlCheckedState.mixed
    func setAll(_ on: Bool) {}
    struct Option { let isSelected = true }
    let option = Option()
    @ViewBuilder var body: some View {
        NockerlCheckbox(
            state: accepted ? .on : .off,
            onChange: { accepted = $0 == .on },
            label: "Accept the terms of service"
        )

        // A parent box that stands for all, none or some of its children.
        // Clicking "some" selects all.
        NockerlCheckbox(
            state: parentState,
            onChange: { setAll($0 == .on) },
            label: "Grant repository access",
            description: "Repos, issues and pull requests"
        )

        // In a row that is already clickable, leave onChange out and let
        // the row handle it.
        NockerlCheckbox(state: option.isSelected ? .on : .off)
    }
}

// components/chip.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_chip_1: View {
    enum Filter { case sessions, agents }
    @State private var active = Filter.sessions
    func removeTag() {}
    func openTag() {}
    @ViewBuilder var body: some View {
        // A filter that is on or off.
        NockerlChip("Sessions", selected: active == .sessions) { active = .sessions }
        NockerlChip("Agents", selected: active == .agents) { active = .agents }

        // Something you can take away again. The ✕ is its own button.
        NockerlChip("design-system", action: { openTag() }, onRemove: { removeTag() })
    }
}

// components/code-block.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_code_block_1: View {
    let source = "let a = 1"
    let longLine = "x"
    @ViewBuilder var body: some View {
        NockerlCodeBlock(
            source,
            filename: "Backoff.swift",
            language: "swift",
            showLineNumbers: true
        )

        // Long lines scroll sideways. This wraps them instead.
        NockerlCodeBlock(longLine, wrap: true)
    }
}

// components/combobox.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_combobox_1: View {
    @State private var query = ""
    @State private var selection: Project?
    struct Project: Identifiable { let id = 0; let name = "x" }
    let projects = [Project()]
    @ViewBuilder var body: some View {
        // There is no NockerlCombobox on Swift. A search field over
        // a filtered list does the same job.


        let matches = projects.filter { query.isEmpty || $0.name.localizedCaseInsensitiveContains(query) }

        NockerlSearchField(text: $query, placeholder: "Search projects")

        if matches.isEmpty {
            Text("No matches").nockerlType(.bodySmall)
        } else {
            ForEach(matches) { project in
                Button(project.name) { selection = project }.buttonStyle(.plain)
            }
        }
    }
}

// components/date-picker.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_date_picker_1: View {
    @State private var due = Date()
    @State private var from = Date()
    @State private var to = Date()
    @ViewBuilder var body: some View {
        NockerlDatePicker("Due date", selection: $due, min: Date())

        // Two linked pickers. The end cannot come before the start.
        NockerlDateRangePicker(startLabel: "From", endLabel: "To", start: $from, end: $to)
    }
}

// components/dialog.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_dialog_1: View {
    @State private var confirmsClear = false
    @State private var asksForName = false
    @State private var name = ""
    func deleteAll() {}
    func rename(to name: String) {}
    @ViewBuilder var body: some View {
        // There is no NockerlDialog on Swift. Use SwiftUI's own
        // dialogs, which look right on each device.

        NockerlButton("Clear all", variant: .destructive) { confirmsClear = true }
            .confirmationDialog(
                "Delete all transcriptions? This can't be undone.",
                isPresented: $confirmsClear,
                titleVisibility: .visible
            ) {
                Button("Delete all", role: .destructive) { deleteAll() }
                Button("Cancel", role: .cancel) {}
            }

        // For a message, or a question with one answer, use .alert.
        NockerlButton("Rename", variant: .secondary) { asksForName = true }
            .alert("Rename session", isPresented: $asksForName) {
                TextField("Name", text: $name)
                Button("Rename") { rename(to: name) }
                Button("Cancel", role: .cancel) {}
            } message: {
                Text("Enter a new name for this session.")
            }
    }
}

// components/divider.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_divider_1: View {
    @Environment(\.colorScheme) private var colorScheme
    @ViewBuilder var body: some View {
        // There is no NockerlDivider on Swift. Draw a thin
        // rectangle in our colors.


        let palette = NockerlPalette.resolve(colorScheme)

        Rectangle().fill(palette.divider).frame(height: NockerlSpace.spacePx)

        // Indented, to line up with the text of a row.
        Rectangle().fill(palette.divider).frame(height: NockerlSpace.spacePx).padding(.horizontal, 20)

        // Between two things on one line.
        Rectangle().fill(palette.divider).frame(width: NockerlSpace.spacePx, height: 22)

        // The cyan line of the brand.
        Rectangle().fill(palette.accentPrimary).frame(height: 1.5)
    }
}

// components/empty-state.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_empty_state_1: View {
    func reload() {}
    @ViewBuilder var body: some View {
        NockerlEmptyState(
            systemImage: "magnifyingglass",
            title: "No matches",
            description: "Try a different search."
        )

        NockerlEmptyState(
            systemImage: "exclamationmark.triangle",
            title: "Couldn't load files",
            description: "Check your connection and try again.",
            tone: .error
        ) {
            NockerlButton("Retry", variant: .tertiary) { reload() }
        }

        // The recessed icon on its own.
        NockerlInsetIcon(systemName: "magnifyingglass", size: .sm)
    }
}

// components/fab.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_fab_1: View {
    func SessionFeed() -> some View { Text("SessionFeed") }
    func createSession() {}
    @ViewBuilder var body: some View {
        // There is no NockerlFab on Swift. The closest thing we
        // ship is a filled icon button, which you pin to the corner
        // yourself.

        ZStack(alignment: .bottomTrailing) {
            SessionFeed()
            NockerlIconButton(systemName: "square.and.pencil", label: "New session", style: .filledCircle) {
                createSession()
            }
            .padding(NockerlSpace.space4)
        }
    }
}

// components/faceted-background.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_faceted_background_1: View {
    func DashboardContent() -> some View { Text("DashboardContent") }
    @ViewBuilder var body: some View {
        ZStack {
            NockerlFacetedBackground()     // stops by itself when Reduce Motion is on
            DashboardContent()
        }
    }
}

// components/field-validation.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_field_validation_1: View {
    @Environment(\.colorScheme) private var colorScheme
    @State private var email = ""
    let emailError: String? = nil
    @ViewBuilder var body: some View {
        VStack(alignment: .leading, spacing: NockerlSpace.space1) {
            Text("Notify email").nockerlType(.labelMedium)

            TextField("you@example.com", text: $email)
                .textFieldStyle(.plain)
                .nockerlFieldWell()

            // The message is a view of your own. Color is never enough,
            // so it has an icon and words too.
            if let emailError {
                Label(emailError, systemImage: "exclamationmark.triangle.fill")
                    .nockerlType(.bodySmall)
                    .foregroundStyle(NockerlPalette.resolve(colorScheme).statusError)
            } else {
                NockerlHint("We send run summaries here.")
            }
        }
    }
}

// components/floating-pills.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_floating_pills_1: View {
    let levels: [CGFloat] = [0.1]
    @ViewBuilder var body: some View {
        // There is no row of floating pills on Swift. The one pill
        // that floats is the recording HUD.

        NockerlRecordingHUD(phase: .recording, elapsedLabel: "0:07", levels: levels)
    }
}

// components/form-layout.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_form_layout_1: View {
    @State private var name = ""
    @State private var email = ""
    @State private var digest = false
    let canSave = true
    func cancel() {}
    func save() {}
    @ViewBuilder var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: NockerlSpace.space4) {
                NockerlFormSection("Profile") {
                    TextField("Full name", text: $name).textFieldStyle(.plain).nockerlFieldWell()
                    TextField("Work email", text: $email).textFieldStyle(.plain).nockerlFieldWell()
                }

                NockerlFormSection(
                    "Preferences",
                    headerAccessory: AnyView(NockerlInfoTip(text: "These apply to every project."))
                ) {
                    NockerlToggle("Weekly digest", isOn: $digest)
                }

                HStack {
                    Spacer()
                    NockerlButton("Cancel", variant: .ghost) { cancel() }
                    NockerlButton("Save") { save() }.disabled(!canSave)
                }
            }
            .padding(NockerlSpace.space6)
            .frame(maxWidth: 640, alignment: .leading)
        }
    }
}

// components/icon-button.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_icon_button_1: View {
    func openMenu() {}
    func deleteItem() {}
    func send() {}
    func createSession() {}
    @ViewBuilder var body: some View {
        NockerlIconButton(systemName: "ellipsis", label: "More options") { openMenu() }
        NockerlIconButton(systemName: "trash", label: "Delete", tint: .destructive) { deleteItem() }

        // The send and stop button, the only filled circle in the system.
        NockerlIconButton(systemName: "paperplane.fill", label: "Send message", style: .filledCircle) { send() }

        // Any image works, not only an SF Symbol.
        NockerlIconButton(Image("custom-glyph"), label: "Add session") { createSession() }
    }
}

// components/kbd.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_kbd_1: View {
    @Environment(\.colorScheme) private var colorScheme
    func openPalette() {}
    @ViewBuilder var body: some View {
        // There is no keycap on Swift. A shortcut is muted text in
        // a monospaced font.


        Text("⌘K")
            .font(.nockerlMono(size: NockerlFontSize.size12))
            .foregroundStyle(NockerlPalette.resolve(colorScheme).onCardMuted)

        // The shortcut itself belongs on the button. It draws nothing.
        Button("Search commands") { openPalette() }
            .keyboardShortcut("k", modifiers: .command)
    }
}

// components/key-value.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_key_value_1: View {
    @Environment(\.colorScheme) private var colorScheme
    @ViewBuilder var body: some View {
        // There is no key-value row on Swift. It is a stack with a
        // label and a value.


        HStack {
            Text("Session")
                .foregroundStyle(NockerlPalette.resolve(colorScheme).onCardMuted)
            Spacer()
            Text("nockerl-cli")
                .monospacedDigit()          // keeps ids and numbers lined up
        }
        .nockerlType(.bodySmall)
        .padding(.horizontal, NockerlSpace.space4)
        .padding(.vertical, NockerlSpace.space3)
    }
}

// components/link.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_link_1: View {
    @Environment(\.colorScheme) private var colorScheme
    @ViewBuilder var body: some View {
        // There is no NockerlLink on Swift. This is SwiftUI's own
        // link in our cyan.


        Link("Open the docs site", destination: URL(string: "https://design.nockerl.ai")!)
            .tint(NockerlPalette.resolve(colorScheme).accentPrimary)

        // A link inside a sentence is written in markdown.
        Text("Read the [docs](https://design.nockerl.ai) first.")
            .tint(NockerlPalette.resolve(colorScheme).accentPrimary)
    }
}

// components/list-item.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_list_item_1: View {
    struct Record { let title = "x" }
    let record = Record()
    func open(_ r: Record) {}
    func delete(_ r: Record) {}
    @ViewBuilder var body: some View {
        // There is no list row component on Swift. Build the row
        // from a plain button and our tokens.

        HStack(spacing: NockerlSpace.space2) {
            Button { open(record) } label: {
                HStack(spacing: NockerlSpace.space2) {
                    NockerlStatusDot(status: .success)
                    Text(record.title)
                        .nockerlType(.bodyMedium)
                        .lineLimit(1)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
                .contentShape(Rectangle())                   // the whole row reacts, not only the text
            }
            .buttonStyle(.plain)

            // A control in the row is its own button, beside the row's
            // button and not inside it.
            NockerlIconButton(systemName: "trash", label: "Delete", tint: .destructive) { delete(record) }
        }
        .padding(.horizontal, NockerlSpace.space4)
        .padding(.vertical, NockerlSpace.space3)
    }
}

// components/list.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_list_1: View {
    @Environment(\.colorScheme) private var colorScheme
    struct Record: Identifiable { let id = 1; let title = "x" }
    let records = [Record()]
    @ViewBuilder var body: some View {
        // There is no list component on Swift. Put the rows in one
        // card, under a group header.


        NockerlGroupHeader("History") {
            NockerlBadge("\(records.count)", tone: .accent)
        }

        NockerlCard {
            LazyVStack(spacing: 0) {
                ForEach(records) { record in
                    Text(record.title)
                        .nockerlType(.bodyMedium)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding(NockerlSpace.space3)

                    if record.id != records.last?.id {
                        Rectangle()
                            .fill(NockerlPalette.resolve(colorScheme).divider)
                            .frame(height: NockerlSpace.spacePx)
                    }
                }
            }
        }
    }
}

// components/markdown-content.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_markdown_content_1: View {
    @Environment(\.colorScheme) private var colorScheme
    let source = "**x**"
    @ViewBuilder var body: some View {
        // There is no markdown view on Swift. SwiftUI reads simple
        // markdown by itself: bold, italics, code and links, but no
        // headings or lists.


        let text = (try? AttributedString(
            markdown: source,
            options: .init(interpretedSyntax: .inlineOnlyPreservingWhitespace)
        )) ?? AttributedString(source)

        Text(text)
            .nockerlType(.bodyMedium)
            .tint(NockerlPalette.resolve(colorScheme).accentPrimary)
            .textSelection(.enabled)
    }
}

// components/multi-select.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_multi_select_1: View {
    @State private var selected: Set<String> = ["bug"]
    let labels = ["bug", "docs"]
    @ViewBuilder var body: some View {
        // There is no multi-select on Swift. Put it together from
        // our chips and checkboxes.


        // What is chosen. NockerlFlowLayout wraps onto the next line. It
        // needs macOS 13 or iOS 16.
        NockerlFlowLayout {
            ForEach(selected.sorted(), id: \.self) { label in
                NockerlChip(label, action: {}, onRemove: { selected.remove(label) })
            }
        }

        // What can be chosen.
        ForEach(labels, id: \.self) { label in
            NockerlCheckbox(
                state: selected.contains(label) ? .on : .off,
                onChange: { next in
                    if next == .on { selected.insert(label) } else { selected.remove(label) }
                },
                label: label
            )
        }
    }
}

// components/panel.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_panel_1: View {
    func SessionSettings() -> some View { Text("SessionSettings") }
    @ViewBuilder var body: some View {
        // There is no NockerlPanel on Swift. A panel is our surface
        // with a header and a body.

        VStack(alignment: .leading, spacing: NockerlSpace.space3) {
            Text("Session settings").nockerlType(.titleSmall)
            SessionSettings()
        }
        .padding(NockerlSpace.space3)
        .frame(maxWidth: .infinity, alignment: .leading)
        .nockerlSurface(variant: .panel, level: .level1)
    }
}

// components/popover.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_popover_1: View {
    @State private var open = false
    @ViewBuilder var body: some View {
        // There is no popover of ours on Swift. This is the
        // system's, with our type and spacing inside.


        NockerlIconButton(systemName: "person.crop.circle", label: "Profile") { open.toggle() }
            .popover(isPresented: $open, arrowEdge: .bottom) {
                VStack(alignment: .leading, spacing: NockerlSpace.space2) {
                    Text("Ada Lovelace").nockerlType(.titleSmall)
                    NockerlButton("View full profile", variant: .ghost) { open = false }
                }
                .padding(NockerlSpace.space4)
            }
    }
}

// components/progress-bar.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_progress_bar_1: View {
    let fraction = 0.4
    @ViewBuilder var body: some View {
        NockerlProgressBar(value: fraction, label: "Exporting session", size: .thick)

        // Leave the value out while the length is unknown.
        NockerlProgressBar(label: "Connecting to the gateway")

        // Finished or failed. Say it in words as well.
        NockerlProgressBar(value: 1, label: "Snapshot uploaded", tone: .success)
        NockerlProgressBar(value: 0.8, label: "Build artifacts", tone: .error)

        // A ring with the percentage in the middle.
        NockerlProgressRing(value: fraction, label: "Export")
    }
}

// components/radio-group.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_radio_group_1: View {
    enum Engine { case cloud, local }
    @State private var engine = Engine.cloud
    @ViewBuilder var body: some View {
        // One radio per option. The group is yours: write the choice in
        // onSelect.
        NockerlRadio(
            selected: engine == .cloud,
            onSelect: { engine = .cloud },
            label: "Cloud",
            description: "Runs on the hosted engine"
        )
        NockerlRadio(
            selected: engine == .local,
            onSelect: { engine = .local },
            label: "Local",
            description: "Runs on this Mac"
        )
    }
}

// components/recording-hud.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_recording_hud_1: View {
    let levels: [CGFloat] = [0.1]
    func cancelRecording() {}
    @ViewBuilder var body: some View {
        NockerlRecordingHUD(
            phase: .recording,
            elapsedLabel: "0:07",
            levels: levels,             // one value from 0 to 1 for each bar
            showsCancel: true,
            onCancel: { cancelRecording() }
        )

        NockerlRecordingHUD(phase: .transcribing)
        NockerlRecordingHUD(phase: .result(pasted: true))
        NockerlRecordingHUD(phase: .error, errorMessage: "Mic unavailable")

        // With the mark of one product instead of the Nockerl one.
        NockerlRecordingHUD(phase: .recording, elapsedLabel: "0:07", levels: levels, mark: NockerlProductMark(.voice))
    }
}

// components/search-field.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_search_field_1: View {
    @State private var query = ""
    let isSearching = false
    func runSearch(_ q: String) {}
    @ViewBuilder var body: some View {
        NockerlSearchField(
            text: $query,
            placeholder: "Search transcriptions",
            loading: isSearching,            // shows a spinner instead of the ✕
            onSubmit: { query in runSearch(query) }
        )
    }
}

// components/segmented-control.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_segmented_control_1: View {
    @State private var view = TaskView.list
    enum TaskView: CaseIterable { case list, grid; var label: String { "x" } }
    @ViewBuilder var body: some View {
        NockerlSegmented(
            options: TaskView.allCases,
            selected: view,
            label: { $0.label },
            onSelect: { view = $0 }
        )
    }
}

// components/select.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_select_1: View {
    @State private var microphone = "default"
    @ViewBuilder var body: some View {
        NockerlSelect(
            options: [
                NockerlSelectOption(value: "default", label: "System default", secondary: "Built-in microphone"),
                NockerlSelectOption(value: "usb", label: "USB interface", status: .success),
                NockerlSelectOption(value: "headset", label: "Headset", secondary: "Not connected", disabled: true),
            ],
            selection: $microphone,
            placeholder: "Choose a microphone"
        )
    }
}

// components/sidebar.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_sidebar_1: View {
    struct Destination: Identifiable, Equatable { let id = 0; let title = "x"; let symbol = "house" }
    let destinations = [Destination()]
    @State private var current = Destination()
    @ViewBuilder var body: some View {
        // The row ships. The panel around it does not yet, so this is a
        // plain stack.
        VStack(alignment: .leading, spacing: NockerlSpace.space05) {
            NockerlLockup(product: "Voice")
                .padding(NockerlSpace.space4)

            ForEach(destinations) { destination in
                NockerlNavRow(destination.title, selected: destination == current) {
                    current = destination
                } icon: {
                    Image(systemName: destination.symbol)
                }
            }

            Spacer()
        }
        .padding(.horizontal, NockerlSpace.space2)
        .frame(width: NockerlSize.containerXs)
    }
}

// components/slider.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_slider_1: View {
    @State private var temperature = 1.0
    @State private var quality = 1.0
    @ViewBuilder var body: some View {
        NockerlSlider("Temperature", value: $temperature, in: 0.1...2.0, step: 0.05)

        // With a caption at each end.
        NockerlSlider(
            "Render quality",
            value: $quality,
            in: 0...6,
            step: 1,
            minimumLabel: "Fast",
            maximumLabel: "Best"
        )
    }
}

// components/spawn-cards.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_spawn_cards_1: View {

    @ViewBuilder var body: some View {
        NockerlSpawnBlockCard(
            title: "Research sweep",
            status: .running,
            subtitle: "3 agents · large-2",
            elapsed: "1m 12s"
        ) {
            NockerlSpawnChildCard(
                name: "docs-reader",
                status: .success,
                model: "small",
                elapsed: "24s"
            )
        }
    }
}

// components/spinner.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_spinner_1: View {
    @Environment(\.colorScheme) private var colorScheme
    @ViewBuilder var body: some View {
        // There is no spinner of ours on Swift. Use the system's,
        // in our cyan.


        HStack(spacing: NockerlSpace.space2) {
            ProgressView()
                .controlSize(.small)
                .tint(NockerlPalette.resolve(colorScheme).accentPrimary)
            Text("Transcribing…").nockerlType(.bodySmall)
        }
    }
}

// components/stat-card.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_stat_card_1: View {

    @ViewBuilder var body: some View {
        NockerlStatCard(label: "Transcriptions", value: "1,204") {
            Image(systemName: "waveform")
        }

        NockerlStatCard(
            label: "Tokens",
            value: "1.2M",
            delta: NockerlStatDelta(value: "12%", trend: .up)
        ) {
            Image(systemName: "bolt")
        }

        // More is not always better. For a cost, up is the bad direction,
        // and only the color changes.
        NockerlStatCard(
            label: "Cost · 7d",
            value: "$184",
            delta: NockerlStatDelta(value: "14%", trend: .up, goodWhenDown: true)
        )
    }
}

// components/status-dot.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_status_dot_1: View {
    @Environment(\.colorScheme) private var colorScheme
    @ViewBuilder var body: some View {
        // The status decides the color and the default accessible name.
        NockerlStatusDot(status: .success)
        NockerlStatusDot(status: .warning, label: "Idle")          // with visible text beside it
        NockerlStatusDot(status: .neutral, label: "Offline", size: .quiet)

        // Something is happening right now.
        NockerlStatusDot(status: .info, label: "Streaming", pulse: true)

        // A color of your own from the tokens. It has no name, so you
        // have to give it one.
        NockerlStatusDot(color: NockerlPalette.resolve(colorScheme).dotUnread, label: "Unread")
    }
}

// components/stepper.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_stepper_1: View {
    @State private var step = 0
    @ViewBuilder var body: some View {
        NockerlStepper(
            steps: [
                NockerlStep("Workspace"),
                NockerlStep("Provider"),
                NockerlStep("Model"),
                NockerlStep("Review"),
            ],
            current: step,
            onStepClick: { step = $0 }     // only finished steps can be clicked
        )

        // Vertical, with a line under each step. The current step has
        // failed.
        NockerlStepper(
            steps: [
                NockerlStep("Credentials", description: "Access confirmed"),
                NockerlStep("Push to remote", description: "The server refused the connection"),
                NockerlStep("Verify the build"),
            ],
            current: 1,
            orientation: .vertical,
            errorAt: 1
        )
    }
}

// components/switch.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_switch_1: View {
    @State private var launchAtLogin = false
    @State private var notify = false
    @ViewBuilder var body: some View {
        NockerlToggle("Launch at login", isOn: $launchAtLogin)

        // Without a visible label, for a row that already has the text.
        NockerlToggle(isOn: $launchAtLogin, accessibilityLabel: "Launch at login")

        // Or as a style, on a toggle you already have.
        Toggle("Notifications", isOn: $notify)
            .toggleStyle(.nockerl)
    }
}

// components/tabs.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_tabs_1: View {
    @State private var section = "overview"
    func SectionBody(_ v: String) -> some View { Text(v) }
    @ViewBuilder var body: some View {
        NockerlTabs(
            tabs: [
                NockerlTabItem(value: "overview", label: "Overview", icon: AnyView(Image(systemName: "square.grid.2x2"))),
                NockerlTabItem(value: "activity", label: "Activity", statusDot: .success),
                NockerlTabItem(value: "files", label: "Files", count: 12),
            ],
            selection: $section,
            label: "Project sections"
        ) { value in
            SectionBody(value)             // the content of the active tab, inside the component's panel
        }
    }
}

// components/text-area.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_text_area_1: View {
    @State private var prompt = ""
    let limit = 10
    @ViewBuilder var body: some View {
        // There is no text area of ours on Swift. It is SwiftUI's
        // own field in our recessed well. Growing with the text needs
        // macOS 13 or iOS 16.

        VStack(alignment: .leading, spacing: NockerlSpace.space1) {
            TextField("Describe what the agent should do", text: $prompt, axis: .vertical)
                .textFieldStyle(.plain)
                .lineLimit(3...12)           // grows between these, then scrolls
                .nockerlFieldWell()

            NockerlHint("\(prompt.count) / \(limit)")
        }
    }
}

// components/text-field.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_text_field_1: View {
    @State private var server = ""
    @State private var key = ""
    @ViewBuilder var body: some View {
        // There is no NockerlTextField on Swift. The field is
        // SwiftUI's own, in our recessed well.

        VStack(alignment: .leading, spacing: NockerlSpace.space1) {
            Text("Server").nockerlType(.labelMedium)
            TextField("https://your-server:port", text: $server)
                .textFieldStyle(.plain)
                .nockerlFieldWell()
            NockerlHint("Leave it empty to use the hosted one.")
        }

        SecureField("API key", text: $key)
            .textFieldStyle(.plain)
            .nockerlFieldWell()
    }
}

// components/time-picker.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_time_picker_1: View {
    @State private var reminder = Date()
    @ViewBuilder var body: some View {
        // On Swift, picking a time is a mode of the date picker.


        NockerlDatePicker(
            "Reminder time",
            selection: $reminder,
            displayedComponents: [.hourAndMinute],
            minuteStep: 5
        )
    }
}

// components/toast.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_toast_1: View {
    func PageContent() -> some View { Text("PageContent") }
    @State private var showsToast = true
    func resend() {}
    @ViewBuilder var body: some View {
        // NockerlToast is the card. Showing it, timing it and taking it
        // away is up to you.
        ZStack(alignment: .bottomTrailing) {
            PageContent()

            if showsToast {
                NockerlToast(
                    message: "The gateway returned a 502.",
                    intent: .danger,
                    title: "Message failed to send",
                    actionLabel: "Retry",
                    onAction: { resend() },
                    onDismiss: { showsToast = false }
                )
                .padding(NockerlSpace.space4)
                .task {
                    guard let seconds = NockerlToastDuration.long.seconds else { return }
                    try? await Task.sleep(nanoseconds: UInt64(seconds * 1_000_000_000))
                    showsToast = false
                }
            }
        }
    }
}

// components/tooltip.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_tooltip_1: View {
    func copyLink() {}
    @ViewBuilder var body: some View {
        // A short hint for a button with only an icon. This is the
        // system's own tooltip, so only macOS shows it.
        NockerlIconButton(systemName: "doc.on.doc", label: "Copy link") { copyLink() }
            .help("Copy link")

        // For more than a few words, use an info tip: a small "i" that
        // opens an explanation.
        NockerlInfoTip(
            title: "Weekly digest",
            text: "A summary of every session, sent on Monday morning."
        )
    }
}

// components/top-bar.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_top_bar_1: View {

    @ViewBuilder var body: some View {
        // There is no top bar on Swift. A Mac app of ours has no
        // title bar: the brand sits at the top of the sidebar.

        NockerlLockup(product: "Voice", size: 22)
            .padding(NockerlSpace.space4)
    }
}

// components/transcript-panel.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_transcript_panel_1: View {
    let askedAt: Int64 = 1
    let startedAt: Int64 = 2
    let failedAt: Int64 = 3
    func retry() {}
    @ViewBuilder var body: some View {
        NockerlAgentTranscriptPanel(
            items: [
                NockerlTranscriptItem(id: "m1", epochMillis: askedAt) { Text("Can you check the docs?") },
                NockerlTranscriptItem(id: "m2", epochMillis: startedAt) {
                    NockerlSpawnChildCard(name: "docs-reader", status: .success)
                },
                NockerlTranscriptItem(id: "m3", epochMillis: failedAt) {
                    NockerlFailedTurn(detail: "The gateway returned a 502.", onRetry: { retry() })
                },
            ]
        )
        .frame(height: 480)                // it scrolls, so give it a height
    }
}

// components/tree.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_tree_1: View {
    @State private var selected: String?
    @ViewBuilder var body: some View {
        let roots = [
            NockerlTreeNode(id: "src", name: "src", children: [
                NockerlTreeNode(id: "src/Tree.swift", name: "Tree.swift"),
            ]),
            NockerlTreeNode(id: "Package.swift", name: "Package.swift"),   // no children, so it is a file
        ]

        NockerlTree(nodes: roots, selected: selected, label: "Project files") { node in
            if node.kind == .file { selected = node.id }   // called for folders too
        }
    }
}

// components/wizard.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_wizard_1: View {
    @State private var step = 0
    func ModelPicker() -> some View { Text("ModelPicker") }
    func Summary() -> some View { Text("Summary") }
    @State private var name = ""
    func createSession() {}
    @ViewBuilder var body: some View {
        // A proposal. There is no wizard on Swift yet, but the
        // stepper at its top ships.


        let steps = [NockerlStep("Basics"), NockerlStep("Model"), NockerlStep("Review")]

        VStack(alignment: .leading, spacing: NockerlSpace.space4) {
            NockerlStepper(steps: steps, current: step, onStepClick: { step = $0 })

            switch step {
            case 0: TextField("Session name", text: $name).textFieldStyle(.plain).nockerlFieldWell()
            case 1: ModelPicker()
            default: Summary()
            }

            HStack {
                Spacer()
                if step > 0 { NockerlButton("Back", variant: .ghost) { step -= 1 } }
                NockerlButton(step == steps.count - 1 ? "Create session" : "Next") {
                    if step == steps.count - 1 { createSession() } else { step += 1 }
                }
                .disabled(step == 0 && name.isEmpty)
            }
        }
    }
}

// foundations/typography.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_typography_1: View {

    @ViewBuilder var body: some View {
        Text("Nockerl").nockerlType(.headlineMedium)   // Outfit ExtraLight 24
        Text("nockerl-cli").nockerlType(.mono)         // Space Mono 12
        Text("Body").font(.nockerl(.bodyMedium))       // only the font
    }
}

// getting-started/installation.mdx
@available(macOS 14.0, iOS 17.0, *)
private enum Doc_installation_2 {
    static func save() {}

    struct SaveBar: View {
      var body: some View {
        NockerlButton("Save", variant: .primary) { save() }
      }
    }

}

// getting-started/installation.mdx
@available(macOS 14.0, iOS 17.0, *)
private struct Doc_installation_3: View {
    @Environment(\.colorScheme) private var colorScheme
    @ViewBuilder var body: some View {
        RoundedRectangle(cornerRadius: NockerlRadius.card)            // 16
            .fill(NockerlPalette.resolve(colorScheme).cardSurface1)   // follows light and dark
    }
}
