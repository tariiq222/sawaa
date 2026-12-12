import ExpoModulesCore
import UIKit

public final class SawaaTabsModule: Module {
  public func definition() -> ModuleDefinition {
    Name("SawaaTabs")
    View(SawaaTabsView.self) {
      Events("onTabSelect")
      Prop("tabs") { (view, tabs: [[String: String]]) in
        view.tabs = tabs
      }
      Prop("selectedKey") { (view, key: String?) in
        view.selectedKey = key
      }
      Prop("rtl") { (view, rtl: Bool) in
        view.bar.semanticContentAttribute = rtl ? .forceRightToLeft : .forceLeftToRight
      }
      Prop("dark") { (view, dark: Bool) in
        view.overrideUserInterfaceStyle = dark ? .dark : .light
      }
      OnViewDidUpdateProps { (view: SawaaTabsView) in
        view.syncSelection()
      }
    }
  }
}

/// UIKit owns the glass, interaction and selection animation. React owns the destination.
final class SawaaTabsView: ExpoView, UITabBarDelegate {
  let bar = UITabBar()
  let onTabSelect = EventDispatcher()
  var selectedKey: String?
  var tabs: [[String: String]] = [] {
    didSet {
      guard oldValue != tabs else { return }
      let configuration = UIImage.SymbolConfiguration(pointSize: 19, weight: .regular, scale: .medium)
      bar.items = tabs.enumerated().map { index, tab in
        let symbol = tab["symbol"] ?? "circle"
        let icon = UIImage(systemName: symbol, withConfiguration: configuration)
        let item = UITabBarItem(title: tab["title"], image: icon, selectedImage: icon)
        item.tag = index
        item.accessibilityLabel = tab["accessibilityLabel"] ?? tab["title"]
        item.accessibilityIdentifier = tab["testID"]
        return item
      }
    }
  }

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    bar.delegate = self
    bar.tintColor = .label
    let appearance = UITabBarAppearance()
    appearance.configureWithDefaultBackground()
    appearance.backgroundEffect = UIBlurEffect(style: .systemMaterial)
    appearance.backgroundColor = UIColor.secondarySystemGroupedBackground.withAlphaComponent(0.65)
    bar.standardAppearance = appearance
    addSubview(bar)
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    // UIKit reserves extra space below the floating controls. Compressing that frame
    // to the visible strip height makes the title and symbol overlap.
    let size = bar.sizeThatFits(bounds.size)
    bar.frame = CGRect(x: 0, y: 0, width: bounds.width, height: size.height)
  }

  func syncSelection() {
    let item = bar.items?.first { tabs[$0.tag]["key"] == selectedKey }
    if bar.selectedItem !== item { bar.selectedItem = item }
  }

  func tabBar(_ tabBar: UITabBar, didSelect item: UITabBarItem) {
    guard tabs.indices.contains(item.tag), let key = tabs[item.tag]["key"] else { return }
    onTabSelect(["key": key])
  }
}
