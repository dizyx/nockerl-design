import SwiftUI
import XCTest

@testable import NockerlDesign

/// NockerlInfoTip must not take a window's INITIAL keyboard focus, while staying
/// reachable by keyboard.
///
/// Scope of THIS file: the call-site contract only, which is what can be checked
/// without a window. Nockerl Voice has eight tips across five files and the fix
/// must not ask any of them to change. These assertions would all pass with the
/// focus fix deleted, and that is deliberate: they guard the API, not the
/// behaviour.
///
/// The behaviour itself is asserted in `InfoTipFocusWindowTests`, which builds a
/// real `NSWindow` and reads the first responder back.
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
