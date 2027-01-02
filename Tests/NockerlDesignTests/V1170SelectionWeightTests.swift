// v1.17.0: the cyan selection-weight rules + the HUD nav-cursor stance.
// CI is the compiler (no renderer): lock the SEMANTIC relationships, not just the literals,
// so a future token edit that collapses the vocabulary fails the build rather than quietly
// bringing back the differences this release removed.

import SwiftUI
import XCTest

@testable import NockerlDesign

final class V1170SelectionWeightTests: XCTestCase {
    // MARK: - The border-weight vocabulary

    /// The three weights carry their values.
    func testBorderWeightLadderValues() {
        XCTAssertEqual(NockerlBorder.widthFloating, 1.5)
        XCTAssertEqual(NockerlBorder.widthSelection, 1)
        XCTAssertEqual(NockerlBorder.widthIndicator, 1)
        XCTAssertEqual(NockerlBorderOpacity.selection, 0.45)
    }

    /// The rule, expressed as a relationship rather than a literal: a SELECTION border must
    /// stay strictly THINNER than a FLOATING one. If these ever collapse, "thick cyan = a layer
    /// hovering above content" stops meaning anything and the floating edge is dead.
    func testSelectionIsStrictlyThinnerThanFloating() {
        XCTAssertLessThan(NockerlBorder.widthSelection, NockerlBorder.widthFloating)
    }

    /// The indicator takes the SELECTION weight (1pt) since v1.17.0: selection/focus
    /// reads via cyan INK + the sliding indicator, NEVER via WEIGHT (letters are thin), and thick
    /// cyan is reserved for FLOATING only. A marker bar must not carry the floating weight.
    /// (If a 1pt underline reads as an accidental hairline in practice, the fallback is a one-line
    /// bump to border.width.indicator = 1.5.)
    func testIndicatorMatchesSelectionWeight() {
        XCTAssertEqual(NockerlBorder.widthIndicator, NockerlBorder.widthSelection)
    }

    /// Selection borders are SOFTENED; floating borders and indicator bars are SOLID.
    func testSelectionOpacityIsASofteningNotSolid() {
        XCTAssertGreaterThan(NockerlBorderOpacity.selection, 0)
        XCTAssertLessThan(NockerlBorderOpacity.selection, 1)
    }

    /// The floating named constant is an ALIAS onto the token, not a hand-authored twin. This
    /// is exactly what the `border.width` token set exists to prevent.
    func testFloatingBorderConstantIsBoundToTheToken() {
        XCTAssertEqual(NockerlFloatingBorder.width, NockerlBorder.widthFloating)
    }

    // MARK: - The HUD nav-cursor stance

    /// INK-ONLY: the cursor never changes weight. Only the SELECTED row carries the step.
    /// This is the fully-interpolatable stance: nothing about it hard-cuts.
    func testInkOnlyStanceLeavesCursorWeightAtRest() {
        let stance = NockerlHudStyleDrawer.CursorStance.inkOnly
        XCTAssertEqual(stance.weight(isSelected: false, isHighlighted: false), .light)
        XCTAssertEqual(stance.weight(isSelected: false, isHighlighted: true), .light)
        XCTAssertEqual(stance.weight(isSelected: true, isHighlighted: false), .nockerlLabel)
    }

    /// INK + WEIGHT: the cursor takes ONE step so it is locatable while arrowing.
    func testInkAndWeightStanceStepsTheCursor() {
        let stance = NockerlHudStyleDrawer.CursorStance.inkAndWeight
        XCTAssertEqual(stance.weight(isSelected: false, isHighlighted: false), .light)
        XCTAssertEqual(stance.weight(isSelected: false, isHighlighted: true), .nockerlLabel)
        XCTAssertEqual(stance.weight(isSelected: true, isHighlighted: false), .nockerlLabel)
    }

    /// Small words are 400 at most, and 500 begins at a size of 16. So the cursor is allowed ONE step, from light
    /// to the weight of every small word.
    func testNoStanceExceedsTheWeightCap() {
        let cases: [NockerlHudStyleDrawer.CursorStance] = [.inkOnly, .inkAndWeight]
        for stance in cases {
            for isSelected in [true, false] {
                for isHighlighted in [true, false] {
                    let weight = stance.weight(isSelected: isSelected, isHighlighted: isHighlighted)
                    XCTAssertTrue(
                        weight == .light || weight == .nockerlLabel,
                        "cursor stance produced a weight outside the light/label pair"
                    )
                }
            }
        }
    }

    /// The shipped stance is the recommended one.
    /// Asserted as equality, not membership: `CursorStance` has exactly two cases, so
    /// `shipped == .inkOnly || shipped == .inkAndWeight` is unfalsifiable and would let the
    /// stance flip silently. Pinning the exact value is what makes flipping it a conscious,
    /// reviewed edit. To change the stance, change this line on purpose.
    func testShippedStanceIsTheRecommendedOne() {
        XCTAssertEqual(NockerlHudStyleDrawer.cursorStance, .inkAndWeight)
    }

    /// CURSOR ON THE SELECTED ROW: the state the drawer OPENS in (`highlighted` is seeded to
    /// the selected index). Both the ink and weight terms are `(isSelected || isHighlighted)`,
    /// so the cursor contributes nothing once the row is already selected: it is invisible,
    /// and the row is indistinguishable from "selected, cursor elsewhere".
    ///
    /// This test PINS that collapse rather than endorsing it. It is an open question. If the
    /// cursor should stay locatable on the selected row,
    /// this is the assertion that fails and tells you where to fix it.
    func testCursorCollapsesIntoSelectionOnTheSameRow() {
        for stance in [NockerlHudStyleDrawer.CursorStance.inkOnly, .inkAndWeight] {
            XCTAssertEqual(
                stance.weight(isSelected: true, isHighlighted: true),
                stance.weight(isSelected: true, isHighlighted: false),
                "cursor+selected differs from selected. The known collapse changed; re-confirm that selection reads by outline"
            )
        }
    }
}
