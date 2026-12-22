import SwiftUI
import XCTest

@testable import NockerlDesign

/// #2973: NockerlInfoTip must not take a window's INITIAL keyboard focus, while
/// staying reachable by keyboard.
///
/// What these tests can and cannot do: CI here is the compiler, with no renderer
/// and no window, so initial focus itself is NOT observable from this target.
/// These assertions pin the part that is checkable without a window, which is the
/// call-site contract: Nockerl Voice has eight tips across five files, and the fix
/// must not ask any of them to change. The behaviour itself (window opens with the
/// tip unfocused and no ring, including when the primary action is disabled; Tab
/// still reaches it; Space opens and Escape closes) is verified against a real
/// window on macOS, which is where a focus ring exists at all.
final class InfoTipFocusTests: XCTestCase {

    /// Every call shape Voice uses still compiles unchanged.
    func testCallSiteAPIIsUnchanged() {
        _ = NockerlInfoTip(text: "Body only.")
        _ = NockerlInfoTip(title: "Heading", text: "Body.")
        _ = NockerlInfoTip(text: "Body.", accessibilityName: "Why we need this")
        _ = NockerlInfoTip(title: "Heading", text: "Body.", accessibilityName: "Why we need this")
    }

    /// The accessibility name stays an explicit parameter with the documented
    /// default, so VoiceOver keeps announcing the trigger by name.
    func testAccessibilityNameRemainsAParameterWithItsDefault() {
        // Omitting it must stay legal: the default is "More information".
        _ = NockerlInfoTip(text: "Body.")
        // Supplying it must stay legal and take precedence at the call site.
        _ = NockerlInfoTip(text: "Body.", accessibilityName: "Custom name")
    }

    /// The panel stays public so hosts and previews can compose the same content.
    func testPanelRemainsPubliclyComposable() {
        _ = NockerlInfoTipPanel(text: "Body only.")
        _ = NockerlInfoTipPanel(title: "Heading", text: "Body.")
    }

    /// The tip still renders as a view: the focus policy is applied as a modifier,
    /// so a mistake there is a type error rather than a silent no-op.
    func testTipStillProducesABody() {
        let tip = NockerlInfoTip(title: "Heading", text: "Body.")
        XCTAssertNotNil(tip.body)
    }
}
