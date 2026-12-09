Pod::Spec.new do |s|
  s.name           = 'TitanPedometer'
  s.version        = '1.0.0'
  s.summary        = "TITAN's own step counter (Core Motion on iPhone)"
  s.description    = "Reads the iPhone's step counts per local day with CMPedometer. No HealthKit, nothing leaves the phone."
  s.license        = 'UNLICENSED'
  s.author         = 'TITAN'
  s.homepage       = 'https://titan-app.fr'
  s.platforms      = {
    :ios => '16.4'
  }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.frameworks = 'CoreMotion'

  s.source_files = "**/*.{h,m,swift}"
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
