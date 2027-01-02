### Every platform

- **A row of `NockerlWidgetRows` can open in place in a large card,** showing more numbers and one optional button below its name while a graph above the list shrinks down to 80 to make room before the card scrolls. Give a row `details` (`NockerlWidgetRowDetail`) and `action` (`NockerlWidgetRowAction`, with `NockerlWidgetRowActionState` when controlled), and optionally control which row is open with `open`, `defaultOpen` and `onOpenChange` on `NockerlWidgetRows`.
- **A graph placed directly above a list in a large `NockerlWidget`** now stays fixed above the list at the same height as in a data-driven card (112 to 184 for a peak chart, 92 for a mark line) instead of scrolling away with the rows.
- **The lower fade of a large widget's list** now counts only what lies behind the card's bottom padding, so the last row stays clear when all rows fit.
