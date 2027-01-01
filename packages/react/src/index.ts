// @dizyx/nockerl-react - public barrel (the semver surface).
//
// MAINTAINED BY HAND. It used to be generated, and the header said so long after the
// generator was deleted, which is worse than no comment: it tells you edits here will be
// overwritten, so you go looking for a script that does not exist. Adding a component
// means adding its line below. Per-component `compose` consts and default exports are
// deliberately NOT re-exported: `compose` is the contract the composition gate reads,
// and the named exports are the stable API.
//
// Every relative specifier ends in .js, including the ones that resolve to .ts sources.
// That is what Node's ESM resolver requires, and the package tsconfig uses NodeNext so
// the compiler rejects a missing extension rather than emitting something only Bun and
// bundlers can load.

export { ALERT_INTENT, type AlertIntent, type IntentColors } from './alertIntents.js';
export { NOCKERL_CALENDAR_STYLES, NockerlCalendar, MONTHS, WEEKDAYS, addDays, addMonths, buildGrid, fromDay, key, monIndex, sameDay, toDay, type NockerlCalendarMode, type NockerlCalendarProps, type Day } from './behaviors/Calendar.js';
export { NOCKERL_LISTBOX_OPTION_STYLES, NockerlListboxOption, listboxRun, type NockerlListboxOptionProps, type ListboxOptionRun, type NockerlListboxOptionStatus } from './behaviors/ListboxOption.js';
export { NOCKERL_LIST_ITEM_STYLES, NockerlListItem, type NockerlListItemProps, type NockerlListItemStatus } from './behaviors/ListItem.js';
export { NOCKERL_MENU_STYLES, NockerlMenu, type NockerlMenuProps, type MenuTriggerApi, type OpenState } from './behaviors/Menu.js';
export type { ItemKind, MenuItem } from './behaviors/MenuList.js';
export { NOCKERL_NAV_ITEM_STYLES, NockerlNavItem, type NavItemCount, type NockerlNavItemLayout, type NockerlNavItemProps, type NockerlNavItemStatus } from './behaviors/NavItem.js';
export { NOCKERL_OVERLAY_STYLES, NockerlOverlay, type NockerlOverlayPlacement, type NockerlOverlayProps, type NockerlOverlayRenderApi } from './behaviors/Overlay.js';
export { NOCKERL_POPOVER_STYLES, NockerlPopover, type NockerlPopoverHandle, type NockerlPopoverProps, type Side } from './behaviors/Popover.js';
export { NOCKERL_TASK_ROW_STYLES, NockerlTaskRow, type NockerlTaskRowProps } from './behaviors/TaskRow.js';
export { NOCKERL_TOOLTIP_STYLES, NockerlTooltip, type TooltipConfig, type NockerlTooltipProps, type NockerlTooltipRenderArgs, type NockerlTooltipTriggerProps } from './behaviors/Tooltip.js';
export { NOCKERL_WIDGET_ROWS_STYLES, NockerlWidgetRows, type NockerlWidgetRow, type NockerlWidgetRowsProps } from './behaviors/WidgetRows.js';
export { NOCKERL_WIDGET_TABLE_STYLES, NockerlWidgetTable, type NockerlWidgetColumn, type NockerlWidgetTableProps, type NockerlWidgetTableRow, type NockerlWidgetValue } from './behaviors/WidgetTable.js';
export type { NockerlWidgetBody, NockerlWidgetLargeBody, NockerlWidgetState } from './widget.js';
export { assertComposeChildren, isContainer, tierOf, type ComposeContract, type ComposeTier, type ContainerContract, type LeafContract, type SlotAccepts, type SlotSpec } from './compose-contract.js';
export { NOCKERL_APPROVAL_CONTENT_STYLES, NockerlApprovalActions, NockerlApprovalContent, type NockerlApprovalActionsProps, type NockerlApprovalContentProps } from './composites/ApprovalContent.js';
export { NOCKERL_ATTACHMENT_POPOVER_STYLES, NockerlAttachmentPopover, type NockerlAttachment, type NockerlAttachmentPopoverProps } from './composites/AttachmentPopover.js';
export { NOCKERL_BANNER_STYLES, NockerlBanner, type NockerlBannerIntent, type NockerlBannerProps } from './composites/Banner.js';
export { NOCKERL_BOTTOM_SHEET_STYLES, NockerlBottomSheet, type NockerlBottomSheetProps, type SheetDetent } from './composites/BottomSheet.js';
export { NOCKERL_CALLOUT_STYLES, NockerlCallout, type NockerlCalloutProps, type NockerlCalloutTone } from './composites/Callout.js';
export { NOCKERL_CHAT_INPUT_STYLES, NockerlChatInput, type NockerlChatAction, type NockerlChatInputProps } from './composites/ChatInput.js';
export type { NockerlChatAside } from './behaviors/ChatAside.js';
export type { NockerlQuestion } from './behaviors/LineQuestion.js';
export type { NockerlNotice } from './behaviors/LineNotice.js';
export type { NockerlRunning } from './behaviors/MessageLine.js';
export type { NockerlRunningJob } from './behaviors/RunningJob.js';
export { NOCKERL_CHANGES_STYLES, NockerlChanges, type NockerlChangedFile, type NockerlChangesProps } from './composites/Changes.js';
export { NOCKERL_CLUSTER_GRID_STYLES, NockerlClusterGrid, type NockerlClusterGridProps } from './composites/ClusterGrid.js';
export { NOCKERL_CODE_BLOCK_STYLES, NockerlCodeBlock, type NockerlCodeBlockProps, type NockerlCodeKind, type NockerlCodePiece } from './composites/CodeBlock.js';
export { NOCKERL_DEV_STATUS_BAR_STYLES, NockerlDevStatusBar, NockerlDevStatusSegment, type NockerlDevStatusBarProps, type NockerlDevStatusSegmentProps } from './composites/DevStatusBar.js';
export { NOCKERL_DIALOG_STYLES, NockerlDialog, type NockerlDialogProps } from './composites/Dialog.js';
export { NOCKERL_EMPTY_STATE_STYLES, NockerlEmptyState, type NockerlEmptyStateProps, type NockerlEmptyStateTone } from './composites/EmptyState.js';
export { NOCKERL_FILE_EXPLORER_STYLES, NockerlFileExplorer, type NockerlFileExplorerProps } from './composites/FileExplorer.js';
export { NOCKERL_DRAWER_STYLES, NockerlDrawer, NockerlNavSurface, type NockerlDrawerProps, type NockerlNavSurfaceProps, type DrawerEdge, type DrawerMode, type NavSurfaceMode, type NavSurfaceSide } from './composites/Drawer.js';
export { NOCKERL_JOB_ROW_STYLES, NockerlJobRow, type NockerlJobRowProps, type NockerlJobState } from './composites/JobRow.js';
export type { NockerlMessageSender } from './behaviors/MessageSender.js';
export type { NockerlMessageWaits } from './behaviors/MessageWaits.js';
export { NOCKERL_MESSAGE_STYLES, NockerlMessage, type NockerlMessageAction, type NockerlMessageFrom, type NockerlMessagePosition, type NockerlMessageProps, type NockerlMessageStatus } from './composites/Message.js';
export { NOCKERL_NODE_CELL_STYLES, NockerlNodeCell, type NockerlNodeCellProps, type NockerlNodeMetric } from './composites/NodeCell.js';
export { NOCKERL_PAGE_HEAD_STYLES, NockerlPageHead, type NockerlPageHeadProps } from './composites/PageHead.js';
export type { NockerlPageWord } from './behaviors/PaneHead.js';
export { NOCKERL_PANE_STYLES, NockerlPane, type NockerlPaneProps } from './composites/Pane.js';
export { NOCKERL_PAGINATION_STYLES, NockerlPagination, pageTokens, type NockerlPaginationProps, type NockerlPaginationVariant } from './composites/Pagination.js';
export { NOCKERL_DIFF_STYLES, NockerlDiff, type NockerlDiffKind, type NockerlDiffLine, type NockerlDiffProps } from './composites/Diff.js';
export { NOCKERL_KEY_VALUE_STYLES, NockerlKeyValue, type NockerlKeyValueItem, type NockerlKeyValueProps } from './composites/KeyValue.js';
export type { NockerlFile, NockerlFileChange, NockerlFileContent } from './file.js';
export { nockerlFileName, type NockerlFileName } from './fileName.js';
export { NOCKERL_FILE_VIEWER_STYLES, NockerlFileViewer, type NockerlFileViewerProps } from './composites/FileViewer.js';
export { NOCKERL_FILTER_PILL_STYLES, NockerlFilterPill, type NockerlFilterPillProps } from './composites/FilterPill.js';
export { NOCKERL_NAV_LINE_STYLES, NockerlNavLine, type NockerlNavLineProps } from './composites/NavLine.js';
export type { NockerlFilterGroup, NockerlFilterKind, NockerlFilterProject, NockerlFilterValue } from './filter.js';
export { nockerlLetters, type NockerlNavGroup, type NockerlNavMark, type NockerlNavStop } from './navLine.js';
export type { NockerlPhoto } from './photo.js';
export { NockerlPhotos, type NockerlPhotosProps } from './composites/Photos.js';
export { NockerlPhotoViewer, type NockerlPhotoViewerProps } from './composites/PhotoViewer.js';
export { NOCKERL_PROJECT_PAGE_STYLES, NockerlProjectPage, type NockerlProjectPageProps } from './composites/ProjectPage.js';
export { NOCKERL_PROSE_STYLES, NockerlProse, NockerlProseTable, type NockerlProseDensity, type NockerlProseProps, type NockerlProseTableProps } from './composites/Prose.js';
export { NOCKERL_OPENING_FIELDS_STYLES, NockerlOpeningFields, type NockerlOpeningField, type NockerlOpeningFieldsProps } from './composites/OpeningFields.js';
export { NOCKERL_NUMBER_TILES_STYLES, NockerlNumberTiles, type NockerlNumber, type NockerlNumberTilesProps } from './composites/NumberTiles.js';
export { NOCKERL_RADIO_GROUP_STYLES, NockerlRadioGroup, type NockerlRadioGroupProps, type RadioSize } from './composites/RadioGroup.js';
export type { RadioOption } from './radioOption.js';
export { NOCKERL_RECORDING_HUD_STYLES, NockerlRecordingHud, type NockerlRecordingHudPhase, type NockerlRecordingHudProps } from './composites/RecordingHud.js';
export { NOCKERL_SELECT_STYLES, NockerlSelect, type NockerlSelectProps, type NockerlSelectOption, type NockerlSelectSize, type NockerlSelectStatus } from './composites/Select.js';
export { NOCKERL_SESSION_CHIP_STYLES, NockerlContextChip, NockerlSessionChip, contextLineColor, type NockerlContextChipProps, type NockerlSessionChipDot, type NockerlSessionChipProps } from './composites/SessionChip.js';
export { NOCKERL_SESSION_CHIPS_BAR_STYLES, NockerlSessionChipsBar, type NockerlSessionChipsBarProps } from './composites/SessionChipsBar.js';
export type { NockerlRunsOn, NockerlSession, NockerlSessionState, NockerlTool } from './sessions.js';
export { NOCKERL_STEPPER_STYLES, NockerlStepper, type Step, type StepStatus, type NockerlStepperOrientation, type NockerlStepperProps } from './composites/Stepper.js';
export { NOCKERL_SYSTEM_LINE_STYLES, NockerlSystemLine, type NockerlSystemLineProps } from './composites/SystemLine.js';
export { NOCKERL_TABLE_STYLES, NockerlTable, type NockerlTableProps, type NockerlTableColumn, type NockerlTableSort, type NockerlTableAlign, type NockerlTableSortDir, type NockerlTableDensity } from './composites/Table.js';
export { NOCKERL_TABS_STYLES, NockerlTabs, type TabItemDef, type NockerlTabsProps, type NockerlTabsSize, type NockerlTabsVariant } from './composites/Tabs.js';
export { NOCKERL_INBOX_STYLES, NockerlInbox, type NockerlInboxProps } from './composites/Inbox.js';
export type { NockerlInboxAction, NockerlInboxChoice, NockerlInboxEntry, NockerlInboxFilter, NockerlInboxFlag, NockerlInboxKind, NockerlInboxOne, NockerlInboxShow, NockerlInboxState } from './inbox.js';
export { NOCKERL_TASK_LIST_STYLES, NockerlTaskList, type NockerlTaskListProps } from './composites/TaskList.js';
export { NOCKERL_TASK_PROJECTS_STYLES, NockerlTaskProjects, type NockerlTaskProject, type NockerlTaskProjectsProps } from './composites/TaskProjects.js';
export type { NockerlTask, NockerlTaskCounts, NockerlTaskState, NockerlTaskSteps } from './tasks.js';
export type { NockerlHoldPlace } from './useHold.js';
export { NOCKERL_TEXT_AREA_STYLES, NockerlTextArea, type NockerlFieldRecording, type NockerlTextAreaProps } from './composites/TextArea.js';
export { NOCKERL_TOAST_STYLES, NockerlToast, type NockerlToastProps, type NockerlToastIntent, type NockerlToastOptions, type NockerlToastPlace } from './composites/Toast.js';
export { NOCKERL_TOAST_HOST_STYLES, NockerlToastHost, type NockerlToastHostProps } from './composites/ToastHost.js';
export { nockerlToast } from './composites/toasts.js';
export { NOCKERL_WIDGET_STYLES, NockerlWidget, type NockerlWidgetProps } from './composites/Widget.js';
export { NOCKERL_WIDGET_GRID_STYLES, NockerlWidgetGrid, type NockerlWidgetGridProps } from './composites/WidgetGrid.js';
export type { NockerlWidgetGridItem, NockerlWidgetShape } from './widgetGrid.js';
export { NOCKERL_WINDOW_STYLES, NockerlWindow, type NockerlWindowProps, type NockerlWindowSize } from './composites/Window.js';
export { NOCKERL_TODO_WIDGET_STYLES, NockerlTodoWidget, type NockerlTodoItem, type NockerlTodoState, type NockerlTodoWidgetProps } from './composites/TodoWidget.js';
export { NOCKERL_SUBAGENT_CALL_STYLES, NockerlSubagentCall, type NockerlSubagentCallProps } from './composites/SubagentCall.js';
export { NOCKERL_SUBAGENT_CARD_STYLES, NockerlSubagentCard, type NockerlSubagentCardProps, type NockerlSubagentStatus } from './composites/SubagentCard.js';
export { NOCKERL_SUBAGENT_GROUP_STYLES, NockerlSubagentGroup, type NockerlSubagentGroupProps } from './composites/SubagentGroup.js';
export { NOCKERL_SUBAGENT_STEP_STYLES, NockerlSubagentStep, type NockerlSubagentStepKind, type NockerlSubagentStepProps, type NockerlSubagentStepStatus } from './composites/SubagentStep.js';
export { NOCKERL_SUBAGENT_TOOL_STYLES, NockerlSubagentTool, type NockerlSubagentToolProps } from './composites/SubagentTool.js';
export { NOCKERL_THINKING_STYLES, NockerlThinking, type NockerlThinkingProps } from './composites/Thinking.js';
export { NOCKERL_TOOL_CARD_STYLES, NockerlToolCard, type NockerlToolCardProps, type NockerlToolFamily, type NockerlToolSecondLine, type NockerlToolStatus } from './composites/ToolCard.js';
export { NOCKERL_TREE_STYLES, NockerlTree, type NockerlTreeProps, type NockerlTreeNode, type NockerlTreeFileType, type NockerlTreeSelectable } from './composites/Tree.js';
export { NOCKERL_AVATAR_STYLES, NockerlAvatar, NockerlAvatarStack, type NockerlAvatarProps, type NockerlAvatarShape, type NockerlAvatarSize, type NockerlAvatarStackProps, type Presence } from './primitives/Avatar.js';
export { NOCKERL_BADGE_STYLES, NockerlBadge, type NockerlBadgeProps, type NockerlBadgeSize, type NockerlBadgeTone, type NockerlBadgeVariant } from './primitives/Badge.js';
export { NockerlLanguageBadge, type NockerlLanguageBadgeProps } from './primitives/LanguageBadge.js';
export { nockerlLanguageLabel } from './languageLabel.js';
export { NOCKERL_BAR_CHART_STYLES, NockerlBarChart, type NockerlBarChartProps, type ChartBar } from './primitives/BarChart.js';
export { NOCKERL_BAR_LIST_STYLES, NockerlBarList, type NockerlBarListProps, type NockerlBarRow } from './primitives/BarList.js';
export { NOCKERL_BUTTON_STYLES, NockerlButton, type NockerlButtonProps, type NockerlButtonSize, type NockerlButtonVariant } from './primitives/Button.js';
export { NOCKERL_CHECKBOX_STYLES, NockerlCheckbox, type NockerlCheckboxProps, type NockerlCheckboxSize, type CheckedState } from './primitives/Checkbox.js';
export { NOCKERL_CHIP_STYLES, NockerlChip, type NockerlChipProps } from './primitives/Chip.js';
export { NOCKERL_CIRCULAR_PROGRESS_STYLES, NockerlCircularProgress, type NockerlCircularProgressProps } from './primitives/CircularProgress.js';
export { NOCKERL_COPY_BUTTON_STYLES, NockerlCopyButton, type NockerlCopyButtonProps } from './primitives/CopyButton.js';
export { NOCKERL_DEFINITION_TRIGGER_STYLES, NockerlDefinitionTrigger, type NockerlDefinitionTriggerProps } from './primitives/DefinitionTrigger.js';
export { NOCKERL_DIVIDER_STYLES, NockerlDivider, type NockerlDividerOrientation, type NockerlDividerProps, type NockerlDividerTone } from './primitives/Divider.js';
export { NOCKERL_FACETED_BACKGROUND_STYLES, NockerlFacetedBackground, type NockerlFacetedBackgroundProps } from './primitives/FacetedBackground.js';
export { NOCKERL_TEXT_FIELD_STYLES, NockerlTextField, type FieldState, type FieldStatus, type NockerlTextFieldProps } from './primitives/Field.js';
export { GAUGE_BAND_FILL, GAUGE_BAND_WORD, GAUGE_HIGH, GAUGE_LOW, NOCKERL_GAUGE_STYLES, NockerlGauge, gaugeBand, type GaugeBand, type NockerlGaugeProps, type NockerlGaugeShape } from './primitives/Gauge.js';
export { ICONS, ICON_SIZE, NockerlIcon, type IconName, type NockerlIconProps, type IconSizeToken } from './primitives/Icon.js';
export { NOCKERL_ICON_BUTTON_STYLES, NockerlIconButton, type NockerlIconButtonProps, type NockerlIconButtonStyle } from './primitives/IconButton.js';
export { NOCKERL_JUMP_TO_LATEST_STYLES, NockerlJumpToLatest, type NockerlJumpToLatestProps } from './primitives/JumpToLatest.js';
export { NOCKERL_KBD_STYLES, NockerlKbd, type NockerlKbdProps } from './primitives/Kbd.js';
export { NOCKERL_LINE_CHART_STYLES, NockerlLineChart, type ChartSeries, type NockerlLineChartProps } from './primitives/LineChart.js';
export { NOCKERL_FILE_LINK_STYLES, NockerlFileLink, type NockerlFileLinkProps } from './primitives/FileLink.js';
export { NOCKERL_LINK_STYLES, NockerlLink, type NockerlLinkProps, type NockerlLinkVariant } from './primitives/Link.js';
export { NOCKERL_LOCKUP_STYLES, NockerlLockup, type NockerlLockupProps } from './primitives/Lockup.js';
export { NOCKERL_LOGO_STYLES, NockerlLogo, type NockerlLogoProps, type NockerlLogoTone } from './primitives/Logo.js';
export { NOCKERL_MARK_LINE_STYLES, NockerlMarkLine, type NockerlMark, type NockerlMarkLineProps } from './primitives/MarkLine.js';
export { NOCKERL_PAGE_DOTS_STYLES, NockerlPageDots, type NockerlPageDotsProps } from './primitives/PageDots.js';
export { NOCKERL_PEAK_CHART_STYLES, NockerlPeakChart, type NockerlPeak, type NockerlPeakChartProps } from './primitives/PeakChart.js';
export { NockerlProductMark, type NockerlProduct, type NockerlProductMarkProps } from './primitives/ProductMark.js';
export { NOCKERL_PROGRESS_TRACK_STYLES, NockerlProgressSegments, NockerlProgressTrack, TONE_FILL, TONE_HI, type NockerlProgressSegmentsProps, type ProgressSize, type ProgressTone, type NockerlProgressTrackProps } from './primitives/ProgressTrack.js';
export { NOCKERL_SEGMENTED_CONTROL_STYLES, SEGMENT_ICONS, NockerlSegmentedControl, type Segment, type SegmentSize, type NockerlSegmentedControlProps } from './primitives/SegmentedControl.js';
export { NOCKERL_SKELETON_STYLES, NockerlSkeleton, NockerlSkeletonGroup, type NockerlSkeletonGroupProps, type NockerlSkeletonMotion, type NockerlSkeletonProps, type NockerlSkeletonShape } from './primitives/Skeleton.js';
export { NockerlRangeSlider, NOCKERL_SLIDER_STYLES, NockerlSlider, fmt, type NockerlRangeSliderProps, type NockerlSliderProps, type NockerlSliderSize } from './primitives/Slider.js';
export { NOCKERL_SPARKLINE_STYLES, NockerlSparkline, sparkPath, type NockerlSparklineProps } from './primitives/Sparkline.js';
export { NOCKERL_SPINNER_STYLES, NockerlSpinner, type NockerlSpinnerProps, type NockerlSpinnerSize, type NockerlSpinnerTone } from './primitives/Spinner.js';
export { NOCKERL_STATUS_DISC_STYLES, NockerlStatusDisc, type NockerlStatusDiscProps } from './primitives/StatusDisc.js';
export { NOCKERL_STATUS_DOT_STYLES, NockerlStatusDot, type NockerlStatusDotProps, type StatusKind, type StatusSize } from './primitives/StatusDot.js';
export { NockerlSurface, type NockerlSurfaceLevel, type NockerlSurfaceProps, type NockerlSurfaceVariant } from './primitives/Surface.js';
export { NOCKERL_SWITCH_STYLES, NockerlSwitch, type NockerlSwitchProps, type NockerlSwitchSize } from './primitives/Switch.js';
export { NOCKERL_TASK_RANGE_STYLES, NockerlTaskRange, type NockerlTaskRangeProps } from './primitives/TaskRange.js';
export { NOCKERL_TASK_SIGN_STYLES, NockerlTaskSign, type NockerlTaskSignProps, type NockerlTaskSignSize } from './primitives/TaskSign.js';
export { NOCKERL_WELL_STYLES, NockerlWell, type NockerlWellLayout, type NockerlWellProps } from './primitives/Well.js';
