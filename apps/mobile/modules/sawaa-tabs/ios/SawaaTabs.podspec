Pod::Spec.new do |s|
  s.name = 'SawaaTabs'
  s.version = '1.0.0'
  s.summary = 'UIKit tab selection for Sawaa'
  s.author = 'Sawaa'
  s.homepage = 'https://sawaa.sa'
  s.license = { :type => 'MIT' }
  s.platforms = { :ios => '15.1' }
  s.source = { :git => '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks = 'UIKit'
  s.swift_version = '5.9'
  s.source_files = '**/*.swift'
end
